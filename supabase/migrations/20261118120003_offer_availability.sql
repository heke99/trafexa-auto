begin;
-- Same review projection for signed-in, guest and dealer views. Never expose
-- another deal's identity, expiry, contact information or signature state.
create or replace function private.offer_review_json(r private.offer_reviews,p_snapshot boolean default false) returns jsonb language sql set search_path='' as $$
 select jsonb_build_object('id',r.id,'companyId',r.company_id,'dealId',r.deal_id,'offerId',r.offer_id,'offerVersion',r.offer_version,'recipientEmail',r.recipient_email,'status',case when r.status<>'pending' then r.status when c.status<>'active' or d.status not in ('draft','reserved') then 'unavailable' when o.version<>(select max(version) from public.offers where company_id=r.company_id and deal_id=r.deal_id) then 'superseded' when (o.snapshot->>'valid_until')::date<(clock_timestamp() at time zone 'Europe/Stockholm')::date then 'expired' else 'pending' end,'version',r.version,'createdAt',r.created_at,'decidedAt',r.decided_at,'responderName',r.responder_name,'reason',r.reason)
 || jsonb_build_object('availability',jsonb_build_object(
   'stock',s.status,
   'expiresAt',res.expires_at,
   'protected',res.id is not null and private.deal_has_protected_agreement(d.company_id,d.id)))
 || case when p_snapshot then jsonb_build_object('snapshot',private.offer_review_snapshot(o.snapshot)) else '{}'::jsonb end
 from public.offers o join public.deals d on d.company_id=r.company_id and d.id=r.deal_id join public.companies c on c.id=r.company_id
 join public.stock_items s on s.company_id=d.company_id and s.id=d.stock_item_id
 left join public.reservations res on res.company_id=d.company_id and res.deal_id=d.id
    and res.stock_item_id=s.id and res.status='active' and s.status='reserved' and d.status='reserved'
 where o.company_id=r.company_id and o.id=r.offer_id;
$$;

-- Both acceptance paths already serialize with expiry on the deal lock.
-- This transition happens once, including retries with the same receipt.
-- Associate the automatic follow-up with the dealer who opened the deal.
create function private.follow_up_unreserved_acceptance() returns trigger
language plpgsql security invoker set search_path='' as $$
declare
  today date := (new.decided_at at time zone 'Europe/Stockholm')::date;
begin
  insert into private.customer_contacts(
    company_id,customer_id,kind,contact_on,summary,follow_up_on,follow_up_status,created_by
  )
  select d.company_id,d.customer_id,'note',today,
    'Automatisk uppföljning. Offert v' || new.offer_version || ' för ' || v.registration_number ||
    ' accepterades utan reservation. Kontrollera tillgängligheten och kontakta kunden.',
    today,'pending',d.created_by
  from public.deals d
  join public.stock_items s on s.company_id=d.company_id and s.id=d.stock_item_id
  join public.vehicles v on v.company_id=s.company_id and v.id=s.vehicle_id
  where d.company_id=new.company_id and d.id=new.deal_id
    and not exists(
      select from public.reservations res
      where res.company_id=d.company_id and res.deal_id=d.id and res.stock_item_id=s.id
        and res.status='active' and s.status='reserved' and d.status='reserved'
    );
  return new;
end $$;
revoke all on function private.follow_up_unreserved_acceptance() from public,anon,authenticated,service_role;
create trigger follow_up_unreserved_acceptance after update of status on private.offer_reviews
for each row when (old.status='pending' and new.status='accepted')
execute function private.follow_up_unreserved_acceptance();
commit;

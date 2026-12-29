begin;
create index if not exists uploaded_pdf_deal_page_idx
  on private.uploaded_pdf_sources(company_id,deal_id,created_at desc,id desc);

-- The cursor is an immutable source, never its mutable signing status.
-- Keep the previous two-argument API intact for existing clients.
create function public.list_uploaded_pdf_signings_page(
  p_company_id uuid, p_deal_id uuid, p_pending_only boolean, p_before_id uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  recipient record;
  cutoff timestamptz;
  documents jsonb;
  more boolean;
begin
  actor := private.uploaded_pdf_actor(p_company_id);
  select c.name,c.email into recipient
  from public.deals d join public.customers c on c.company_id=d.company_id and c.id=d.customer_id
  where d.company_id=p_company_id and d.id=p_deal_id;
  if not found then raise exception 'Deal denied' using errcode='42501'; end if;
  if p_pending_only is null then raise exception 'Missing filter' using errcode='22023'; end if;
  if p_before_id is not null then
    select created_at into cutoff from private.uploaded_pdf_sources
      where company_id=p_company_id and deal_id=p_deal_id and id=p_before_id;
    if not found then raise exception 'Unknown document cursor' using errcode='22023'; end if;
  end if;
  with visible as materialized (
    select s.created_at,s.id,private.uploaded_pdf_json(s) as item
    from private.uploaded_pdf_sources s
    where s.company_id=p_company_id and s.deal_id=p_deal_id
      and (cutoff is null or (s.created_at,s.id)<(cutoff,p_before_id))
      and (not p_pending_only or (
        s.expires_at>clock_timestamp() and private.uploaded_pdf_current(s)
        and exists(select from private.uploaded_pdf_signatures where source_id=s.id and party='company')
        and not exists(select from private.uploaded_pdf_signatures where source_id=s.id and party='customer')
      ))
    order by s.created_at desc,s.id desc limit 21
  ), numbered as (
    select item,row_number() over(order by created_at desc,id desc) as n
    from visible where not p_pending_only or item->>'status'='pending'
  )
  select coalesce(jsonb_agg(item order by n) filter(where n<=20),'[]'::jsonb),count(*)>20
  into documents,more from numbered;
  return jsonb_build_object('actorId',actor,'companyId',p_company_id,'dealId',p_deal_id,
    'recipientName',recipient.name,'recipientEmail',coalesce(lower(btrim(recipient.email)),''),
    'documents',documents,'hasMore',more,'beforeId',p_before_id,'pendingOnly',p_pending_only);
end $$;
revoke all on function public.list_uploaded_pdf_signings_page(uuid,uuid,boolean,uuid) from public,anon,service_role;
grant execute on function public.list_uploaded_pdf_signings_page(uuid,uuid,boolean,uuid) to authenticated;
commit;

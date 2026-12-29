-- Kör som behörig granskare på en avskild kopia efter migreringarna.
-- Alla resultat är antal kandidater för manuell kontroll. Inga kundfält skrivs ut.
begin transaction read only;
set local statement_timeout = '30s';

with applications as (
  select created_at, lag(created_at) over (
    partition by lower(btrim(email)),lower(btrim(company)),organisation_number,seeking,message
    order by created_at,id) as previous_at
  from private.demo_requests
), finance as (
  select created_at,lag(created_at) over (
    partition by company_id,created_by,deal_id,product,requested_amount_ore,deposit_ore,term_months,note
    order by created_at,id) as previous_at
  from public.finance_applications where status <> 'withdrawn'
), customers as (
  select company_id from public.customers
  where nullif(btrim(email),'') is not null or nullif(btrim(phone),'') is not null
  group by company_id,kind,lower(btrim(name)),lower(btrim(email)),regexp_replace(phone,'[[:space:]-]','','g')
  having count(*)>1
), replies as (
  select created_at,lag(created_at) over (
    partition by inquiry_id,company_id,message order by created_at,id) as previous_at
  from private.dealer_network_messages
), imported as (
  select b.company_id, b.created_at, entry->>'registration_number' as registration,
         (entry->>'asking_price_ore')::bigint as price, (entry->>'purchase_price_ore')::bigint as cost
  from private.stock_import_batches b cross join lateral jsonb_array_elements(b.normalized_payload) entry
), links as (
  select 'team' as kind from private.company_team_invitations where status='pending' and expires_at>now()
  union all select 'konto' from private.application_account_invitations where consumed_at is null and expires_at>now()
  union all select 'portal' from private.customer_portal_invitations where consumed_at is null and expires_at>now()
  union all select 'gast' from private.guest_document_invitations where revoked_at is null and expires_at>now()
  union all select 'pdf' from private.uploaded_pdf_sources s
    where s.expires_at>now() and exists(select 1 from private.uploaded_pdf_emails e where e.source_id=s.id and e.kind='invitation')
      and not exists(select 1 from private.uploaded_pdf_cancellations c where c.source_id=s.id)
      and not exists(select 1 from private.uploaded_pdf_signatures a where a.source_id=s.id and a.party='customer')
), pending as (
  select exists(select 1 from private.advertising_removal_receipts a
    where (a.company_id,a.stock_id,a.channel,a.revision)=(t.company_id,t.stock_id,t.channel,t.revision) and a.action='requested') as requested
  from private.sold_advertising_channels t
  where not exists(select 1 from private.advertising_removal_receipts a
    where (a.company_id,a.stock_id,a.channel,a.revision)=(t.company_id,t.stock_id,t.channel,t.revision) and a.action='verified')
)
select 'webbansokan_24h' as kontroll,count(*) as antal from applications where created_at-previous_at<=interval '24 hours'
union all select 'finansarende_24h',count(*) from finance where created_at-previous_at<=interval '24 hours'
union all select 'kundgrupper',count(*) from customers
union all select 'natverkssvar_10min',count(*) from replies where created_at-previous_at<=interval '10 minutes'
union all select 'importerade_rader_med_kvitto',count(*) from imported
union all select 'import_under_inkop',count(*) from imported where price<cost
union all select 'import_andrat_lagerpris',count(*) from imported i
  where exists(select 1 from public.vehicles v join public.stock_items s on (s.company_id,s.vehicle_id)=(v.company_id,v.id)
    where v.company_id=i.company_id and upper(regexp_replace(v.registration_number,'[[:space:]]','','g'))=i.registration
    and s.asking_price_ore<>i.price)
union all select 'fordon_over_2000000_km',count(*) from public.vehicles where mileage_km>2000000
union all select 'oppen_'||k.kind,count(l.kind) from (values('team'),('konto'),('portal'),('gast'),('pdf')) k(kind)
  left join links l using(kind) group by k.kind
union all select 'annons_saknar_begaran',count(*) from pending where not requested
union all select 'annons_vantar_kvitto',count(*) from pending where requested
union all select 'annons_okant_kanalsvar',count(*) from private.advertising_jobs where status='outcome_unknown'
order by kontroll;

rollback;

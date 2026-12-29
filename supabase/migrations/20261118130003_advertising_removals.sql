begin;
-- Internal accounting only. No provider request or provider acknowledgement is implied.
create table private.advertising_removal_receipts (
 company_id uuid not null,
 stock_id uuid not null,
 channel text not null check(channel in ('blocket','wayke')),
 revision text not null,
 action text not null check(action in ('requested','verified')),
 reference text not null check(length(btrim(reference)) between 1 and 160 and reference !~ '[[:cntrl:]]'),
 actor_id uuid not null references auth.users(id),
 recorded_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,stock_id) references public.stock_items(company_id,id),
 primary key(company_id,stock_id,channel,revision,action)
);
alter table private.advertising_removal_receipts enable row level security;
revoke all on private.advertising_removal_receipts from public,anon,authenticated,service_role;

-- Derived from stock status for both sale paths, including historical sales.
-- A late channel outcome produces a new revision to be checked again.
create view private.sold_advertising_channels with (security_invoker=true) as
 select s.company_id,s.id stock_id,v.registration_number,j.channel,
        (array_agg(j.id order by j.created_at desc,j.id))[1] job_id,
        encode(sha256(convert_to(string_agg(j.id::text||':'||j.version::text,',' order by j.id),'UTF8')),'hex') revision
 from private.advertising_jobs j
 join public.stock_items s on s.company_id=j.company_id and s.id=j.stock_id
 join public.vehicles v on v.company_id=s.company_id and v.id=s.vehicle_id
 where s.status='sold' and j.status<>'rejected'
 group by s.company_id,s.id,v.registration_number,j.channel;
revoke all on private.sold_advertising_channels from public,anon,authenticated,service_role;

create function private.advertising_removals(p_company_id uuid,p_after_id uuid,p_job_id uuid,p_action text,p_revision text,p_reference text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; task private.sold_advertising_channels%rowtype; items jsonb; prior text;
begin
 select user_id into actor from private.company_team_identity(p_job_id is not null);
 perform private.advertising_context(p_company_id,null,actor,
   case when p_job_id is null then array['owner','admin','sales','viewer','finance'] else array['owner','admin','sales'] end,p_job_id is not null);
 if p_job_id is not null then
  if p_action is null or p_action not in ('requested','verified') or p_reference is null
     or length(btrim(p_reference)) not between 1 and 160 or p_reference ~ '[[:cntrl:]]'
     then raise exception 'Missing manual removal receipt' using errcode='22023';end if;
  select * into task from private.sold_advertising_channels where company_id=p_company_id and job_id=p_job_id;
  if not found or task.revision is distinct from p_revision then raise exception 'Review channel again' using errcode='40001';end if;
  if p_action='verified' and not exists(select 1 from private.advertising_removal_receipts
    where company_id=p_company_id and stock_id=task.stock_id and channel=task.channel and revision=p_revision and action='requested')
    then raise exception 'Missing removal request' using errcode='40001';end if;
  insert into private.advertising_removal_receipts(company_id,stock_id,channel,revision,action,reference,actor_id)
   values(p_company_id,task.stock_id,task.channel,p_revision,p_action,btrim(p_reference),actor) on conflict do nothing;
  select reference into prior from private.advertising_removal_receipts
   where company_id=p_company_id and stock_id=task.stock_id and channel=task.channel and revision=p_revision and action=p_action;
  if prior is distinct from btrim(p_reference) then raise exception 'Receipt already recorded' using errcode='40001';end if;
 end if;
 select coalesce(jsonb_agg(x.entry order by x.job_id),'[]') into items from (
   select t.job_id,jsonb_build_object('id',t.job_id,'companyId',t.company_id,'registration',t.registration_number,
      'channel',t.channel,'revision',t.revision,'status',coalesce(r.action,'sold'),'recordedAt',r.recorded_at,'reference',r.reference) entry
   from private.sold_advertising_channels t
   left join lateral (select * from private.advertising_removal_receipts a where a.company_id=t.company_id
      and a.stock_id=t.stock_id and a.channel=t.channel and a.revision=t.revision
      order by (a.action='verified') desc limit 1) r on true
   where t.company_id=p_company_id and (p_after_id is null or t.job_id>p_after_id)
   order by t.job_id limit 51
 ) x;
 return jsonb_build_object('items',items-50,'hasMore',jsonb_array_length(items)>50,'actorId',actor,'companyId',p_company_id);
end$$;
create function public.advertising_removals(p_company_id uuid,p_after_id uuid default null,p_job_id uuid default null,
 p_action text default null,p_revision text default null,p_reference text default null)
returns jsonb language sql security invoker set search_path='' as $$
 select private.advertising_removals(p_company_id,p_after_id,p_job_id,p_action,p_revision,p_reference)
$$;
revoke all on function private.advertising_removals(uuid,uuid,uuid,text,text,text),public.advertising_removals(uuid,uuid,uuid,text,text,text) from public,anon,service_role;
grant execute on function private.advertising_removals(uuid,uuid,uuid,text,text,text),public.advertising_removals(uuid,uuid,uuid,text,text,text) to authenticated;

create or replace function public.list_company_advertising(p_company_id uuid,p_page_key uuid default null,p_jobs_page_key uuid default null,p_limit integer default 50)
returns jsonb language sql security invoker set search_path='' as $$
 select private.advertising_read('list',p_company_id,null,null,p_page_key,p_jobs_page_key,p_limit)
        ||jsonb_build_object('removals',public.advertising_removals(p_company_id))
$$;
commit;

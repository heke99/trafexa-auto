begin;
-- One queue entry per existing intake, including older receipts. Handling is
-- separate from partner/application status, with an append-only event history.
create table private.finance_case_events (
 case_id uuid not null references public.finance_applications(id),
 version integer not null check(version>0),
 actor uuid not null references auth.users(id),
 owner_label text not null check(length(btrim(owner_label)) between 1 and 80),
 taken_at timestamptz not null default now(),
 due_at timestamptz not null,
 next_step text not null check(length(btrim(next_step)) between 1 and 500),
 closed_at timestamptz,
 primary key(case_id,version)
);
alter table private.finance_case_events enable row level security;
revoke all on private.finance_case_events from public,anon,authenticated,service_role;
create index finance_intake_queue on public.finance_applications(created_at,id) where status='intake';

create function private.finance_case_state(p_case uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('owner',owner_label,'dueAt',due_at,'nextStep',next_step,'closedAt',closed_at,'takenAt',taken_at)
 from private.finance_case_events where case_id=p_case order by version desc limit 1
$$;
revoke all on function private.finance_case_state(uuid) from public,anon,authenticated,service_role;

create function private.finance_queue(p_actor uuid,p_command jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid; target uuid:=(p_command->>'id')::uuid; op text:=p_command->>'operation';
 previous private.finance_case_events%rowtype;
 deadline timestamptz; label text; feedback text;
 cursor_time timestamptz; items jsonb; total bigint;
begin
 select i.user_id into uid from private.company_team_identity(true) i;
 perform 1 from private.platform_admins a where a.user_id=uid and a.status='active' for share;
 if not found or uid is distinct from p_actor then raise exception 'Platform access denied' using errcode='42501';end if;

 if op in ('take','close') then
  perform 1 from public.finance_applications where id=target and status='intake' for update;
  if not found then raise exception 'Case not open' using errcode='40001';end if;
  select * into previous from private.finance_case_events where case_id=target order by version desc limit 1;
  if (p_command->>'version')::integer is distinct from coalesce(previous.version,0) or previous.closed_at is not null
    or (op='close' and previous.actor is distinct from uid) then
    raise exception 'Reload finance case' using errcode='40001';
  end if;
  label:=case when op='close' then previous.owner_label else btrim(p_command->>'owner') end;
  deadline:=case when op='close' then previous.due_at else (p_command->>'dueAt')::timestamptz end;
  feedback:=btrim(p_command->>'nextStep');
  if label is null or feedback is null or deadline is null or not isfinite(deadline) or (op='take' and deadline<=statement_timestamp()) then
    raise exception 'Invalid case details' using errcode='22023';
  end if;
  insert into private.finance_case_events(case_id,version,actor,owner_label,taken_at,due_at,next_step,closed_at)
  values(target,coalesce(previous.version,0)+1,uid,label,case when previous.actor=uid then previous.taken_at else now() end,
         deadline,feedback,case when op='close' then now() end);
  return jsonb_build_object('actor',uid,'id',target,'version',coalesce(previous.version,0)+1);
 elsif op is distinct from 'list' then
  raise exception 'Invalid operation' using errcode='22023';
 end if;
 if target is not null then
  select created_at into strict cursor_time from public.finance_applications where id=target and status='intake';
 end if;
 select count(*) into total from public.finance_applications f where f.status='intake'
  and not exists(select 1 from private.finance_case_events e where e.case_id=f.id and e.closed_at is not null);
 select coalesce(jsonb_agg(to_jsonb(r) order by r."createdAt",r.id),'[]') into items from (
  select f.id,c.name as company,f.product,f.requested_amount_ore::text as amount,
         f.created_at as "createdAt",f.note,f.deal_id as "dealId",f.term_months as term,f.deposit_ore::text as deposit,
         coalesce(e.version,0) as version,coalesce(e.actor=uid,false) as mine,private.finance_case_state(f.id) as handling
   from public.finance_applications f join public.companies c on c.id=f.company_id
   left join lateral (select actor,version,closed_at from private.finance_case_events where case_id=f.id order by version desc limit 1) e on true
   where f.status='intake' and e.closed_at is null and (target is null or (f.created_at,f.id)>(cursor_time,target))
   order by f.created_at,f.id limit 21
 )r;
 return jsonb_build_object('actor',uid,'items',items-20,'more',jsonb_array_length(items)>20,'total',total::text);
end $$;
revoke all on function private.finance_queue(uuid,jsonb) from public,anon,service_role;
grant execute on function private.finance_queue(uuid,jsonb) to authenticated;
create function public.finance_queue(p_actor uuid,p_command jsonb) returns jsonb language sql security invoker set search_path=''
as $$select private.finance_queue(p_actor,p_command)$$;
revoke all on function public.finance_queue(uuid,jsonb) from public,anon,service_role;
grant execute on function public.finance_queue(uuid,jsonb) to authenticated;

create or replace function private.get_platform_overview() returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid; generated timestamptz:=statement_timestamp(); today date:=(statement_timestamp() at time zone 'Europe/Stockholm')::date;
begin
 select i.user_id into actor from private.company_team_identity(true) i;
 perform 1 from private.platform_admins a where a.user_id=actor and a.status='active' for share;
 if not found then raise exception 'Platform access denied' using errcode='42501';end if;
 return jsonb_build_object('actorUserId',actor,'generatedAt',generated,
'companies',(select jsonb_build_object('total',(count(*) filter(where true))::text,'active',(count(*) filter(where status='active'))::text,'suspended',(count(*) filter(where status='suspended'))::text) from public.companies),
'users',(select jsonb_build_object('total',(count(*) filter(where true))::text,'verified',(count(*) filter(where email_confirmed_at is not null))::text,'activeMemberships',(select count(*)::text from public.memberships where status='active')) from auth.users),
'applications',(select jsonb_build_object('total',(count(*) filter(where true))::text,'new',(count(*) filter(where status='new'))::text,'inReview',(count(*) filter(where status='in_review'))::text,'contacted',(count(*) filter(where status='contacted'))::text,'closed',(count(*) filter(where status='closed'))::text,'legacyIncomplete',(count(*) filter(where legacy))::text) from private.demo_requests),
'inventory',(select jsonb_build_object('total',(count(*) filter(where true))::text,'available',(count(*) filter(where status='available'))::text,'reserved',(count(*) filter(where status='reserved'))::text,'sold',(count(*) filter(where status='sold'))::text,'archived',(count(*) filter(where status='archived'))::text) from public.stock_items),
'deals',(select jsonb_build_object('total',(count(*) filter(where true))::text,'draft',(count(*) filter(where status='draft'and not private.deal_is_archived(company_id,id)))::text,'reserved',(count(*) filter(where status='reserved'and not private.deal_is_archived(company_id,id)))::text,'cancelled',(count(*) filter(where status='cancelled'))::text,'completed',(count(*) filter(where status='completed'))::text) from public.deals),
'offers',(select jsonb_build_object('customerReviews',(count(*) filter(where true))::text,'accepted',(count(*) filter(where status='accepted'))::text,'declined',(count(*) filter(where status='declined'))::text,'versions',(select count(*)::text from public.offers)) from private.offer_reviews),
'advertising',(select jsonb_build_object('draft',(count(*) filter(where status='draft'))::text,'ready',(count(*) filter(where status='ready'))::text,'connectionsRequested',(select count(*)::text from private.advertising_connections where status='requested'),'connectionsVerified',(select count(*)::text from private.advertising_connections where status='verified')) from private.advertising_listings),
'financing',(select jsonb_build_object('intakeRequests',(count(*) filter(where status='intake' and not exists(select 1 from private.finance_case_events e where e.case_id=finance_applications.id and e.closed_at is not null)))::text) from public.finance_applications),
 'stockAskingPriceOre',(select coalesce(sum(asking_price_ore),0)::text from public.stock_items where status in ('available','reserved')),
 'daily',(select jsonb_agg(jsonb_build_object('date',d::text,
  'applications',(select count(*)::text from private.demo_requests where created_at>=d::timestamp at time zone 'Europe/Stockholm' and created_at<(d+1)::timestamp at time zone 'Europe/Stockholm'),
  'companies',(select count(*)::text from public.companies where created_at>=d::timestamp at time zone 'Europe/Stockholm' and created_at<(d+1)::timestamp at time zone 'Europe/Stockholm'),
  'deals',(select count(*)::text from public.deals where created_at>=d::timestamp at time zone 'Europe/Stockholm' and created_at<(d+1)::timestamp at time zone 'Europe/Stockholm')) order by d)
  from (select today-6+i as d from generate_series(0,6) i) days));
end $$;
commit;

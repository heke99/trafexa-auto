create table private.rental_alerts(
  request uuid primary key references private.rental_submissions(id) on delete cascade,
  queued timestamptz not null default now(), retry_at timestamptz not null default now(),
  attempts int not null default 0, lease uuid, provider_id text, accepted timestamptz
);
alter table private.rental_alerts enable row level security;
revoke all on private.rental_alerts from public,anon,authenticated;
create index rental_alert_pending on private.rental_alerts(retry_at) where accepted is null;
create function private.queue_rental_alert() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into private.rental_alerts(request) values(new.id);
  return new;
end $$;
revoke all on function private.queue_rental_alert() from public,anon,authenticated;
create trigger rental_submission_notice after insert on private.rental_submissions
for each row execute function private.queue_rental_alert();

create function private.rental_notice_batch(p_request uuid,p_lease uuid,p_provider text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if current_setting('role',true) is distinct from 'service_role' then raise insufficient_privilege; end if;
  if p_lease is not null then
    update private.rental_alerts set lease=null,provider_id=p_provider,
      accepted=case when p_provider is not null then now() end,
      retry_at=now()+make_interval(secs=>case when attempts=1 then 5 when attempts=2 then 60 else 600 end)
      where request=p_request and lease=p_lease and accepted is null;
    return to_jsonb(found);
  end if;
  with pickup as (
    select a.request from private.rental_alerts a where a.accepted is null and a.retry_at<=now()
      and a.queued>now()-interval '23 hours' and attempts<10
      order by (a.request=p_request) desc, a.retry_at limit 4 for update skip locked
  ), claims as (
    update private.rental_alerts a set attempts=attempts+1,lease=gen_random_uuid(),retry_at=now()+interval '60 seconds'
    from pickup p where p.request=a.request returning a.request,a.lease
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'lease',c.lease,'segment',r.payload->>'segment','purpose',r.payload->>'purpose')),'[]')
    into result from claims c join private.rental_submissions r on r.id=c.request;
  return result;
end $$;
create function public.rental_notice_batch(p_request uuid,p_lease uuid,p_provider text) returns jsonb
language sql security invoker set search_path='' as $$select private.rental_notice_batch(p_request,p_lease,p_provider)$$;
revoke all on function public.rental_notice_batch(uuid,uuid,text),private.rental_notice_batch(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.rental_notice_batch(uuid,uuid,text),private.rental_notice_batch(uuid,uuid,text) to service_role;

create function private.rental_inbox_counts() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(private.has_platform_admin(),false) then raise insufficient_privilege; end if;
  return (select jsonb_build_object('total',count(*),'fresh',count(*) filter(where r.status='Ny'),
    'pending',count(*) filter(where a.accepted is null),'late',count(*) filter(where a.accepted is null and a.queued<now()-interval '5 minutes'))
    from private.rental_submissions r left join private.rental_alerts a on a.request=r.id);
end $$;
create function public.rental_inbox_counts() returns jsonb language sql stable security invoker set search_path='' as $$select private.rental_inbox_counts()$$;
revoke all on function private.rental_inbox_counts(),public.rental_inbox_counts() from public,anon,authenticated;
grant execute on function private.rental_inbox_counts(),public.rental_inbox_counts() to authenticated;
notify pgrst,'reload schema';

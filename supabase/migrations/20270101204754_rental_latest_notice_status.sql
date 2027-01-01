create or replace function private.rental_inbox_counts() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(private.has_platform_admin(),false) then raise insufficient_privilege; end if;
  return (select jsonb_build_object('last',(select jsonb_build_object('provider',x.provider_id,'ref',upper(left(x.request::text,8))) from private.rental_alerts x order by x.queued desc limit 1),'total',count(*),'fresh',count(*) filter(where r.status='Ny'),
    'pending',count(*) filter(where a.accepted is null),'late',count(*) filter(where a.accepted is null and a.queued<now()-interval '5 minutes'))
    from private.rental_submissions r left join private.rental_alerts a on a.request=r.id);
end $$;

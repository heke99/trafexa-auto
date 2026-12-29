begin;
-- Share role filtering and the exact projection for both page and receipt.
create function private.finance_history_page(p_company uuid,p_before uuid,p_limit integer,p_case uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid;mr text;cursor_time timestamptz;rows jsonb;next_id uuid;begin
 select x.actor,x.actor_role into actor,mr from private.customer_contact_access(p_company,false) x;
 if p_case is not null and p_before is not null or p_limit is null or p_limit not between 1 and 50 then raise exception 'Invalid page size' using errcode='22023';end if;
 if p_before is not null then
  select created_at into cursor_time from public.finance_applications where id=p_before and company_id=p_company and (mr in ('owner','admin','finance') or mr='sales' and created_by=actor);
  if not found then raise exception 'History cursor changed' using errcode='40001';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]') into rows from (
  select id,company_id,product,requested_amount_ore::text,deposit_ore::text,term_months,status,note,deal_id,created_at,
   private.finance_case_state(id) as handling,
   case when deal_id is null then null
    when private.deal_is_removed(company_id,deal_id) then 'removed'
    when private.deal_is_archived(company_id,deal_id) then 'archived' else 'active' end as deal_view
  from public.finance_applications where company_id=p_company and (mr in ('owner','admin','finance') or mr='sales' and created_by=actor)
   and (p_case is null or id=p_case)
   and (p_before is null or (created_at,id)<(cursor_time,p_before)) order by created_at desc,id desc limit p_limit
 )r;
 if p_case is null and jsonb_array_length(rows)>0 then
  next_id:=(rows->-1->>'id')::uuid;
  if not exists(select 1 from public.finance_applications where company_id=p_company and (mr in ('owner','admin','finance') or mr='sales' and created_by=actor) and (created_at,id)<((select created_at from public.finance_applications where id=next_id),next_id)) then next_id:=null;end if;
 end if;
 return jsonb_build_object('companyId',p_company,'actorUserId',actor,'actorRole',mr,'applications',rows,'nextCursor',next_id,
  'totalCount',(select count(*)::text from public.finance_applications where company_id=p_company and (mr in ('owner','admin','finance') or mr='sales' and created_by=actor)));
end $$;
revoke all on function private.finance_history_page(uuid,uuid,integer,uuid) from public,anon,authenticated,service_role;

create or replace function private.list_finance_history(p_company uuid,p_before uuid default null,p_limit integer default 50)
returns jsonb language sql security definer set search_path='' as $$
 select private.finance_history_page(p_company,p_before,p_limit,null);
$$;

create function private.get_finance_history_case(p_company uuid,p_case uuid)
returns jsonb language sql strict security definer set search_path='' as $$
 select private.finance_history_page(p_company,null,1,p_case);
$$;
revoke all on function private.get_finance_history_case(uuid,uuid) from public,anon,service_role;
grant execute on function private.get_finance_history_case(uuid,uuid) to authenticated;
create function public.get_finance_history_case(p_company_id uuid,p_case_id uuid)
returns jsonb language sql strict security invoker set search_path='' as $$
 select private.get_finance_history_case(p_company_id,p_case_id);
$$;
revoke all on function public.get_finance_history_case(uuid,uuid) from public,anon,service_role;
grant execute on function public.get_finance_history_case(uuid,uuid) to authenticated;
commit;

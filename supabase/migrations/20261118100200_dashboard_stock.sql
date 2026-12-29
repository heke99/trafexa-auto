begin;
create function private.get_dashboard_inventory(p_company_id uuid)returns jsonb language plpgsql security definer set search_path=''as $$
declare a uuid;r text;items jsonb;begin
 select x.actor,x.actor_role into a,r from private.internal_inventory_scope(p_company_id,false)x;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'company_id',s.company_id,'status',s.status,'created_at',s.created_at,'acquired_on',s.acquired_on,
 'purchase_price_ore',case when r in('owner','admin','finance')then to_jsonb(s.purchase_price_ore)else 'null'::jsonb end,'asking_price_ore',s.asking_price_ore,'vat_scheme',s.vat_scheme,
 'vehicles',jsonb_build_object('id',v.id,'company_id',v.company_id,'registration_number',v.registration_number,'make',v.make,'model',v.model,'model_year',v.model_year,'mileage_km',v.mileage_km,'fuel',v.fuel,'gearbox',v.gearbox))order by s.created_at desc,s.id desc),'[]')into items
 from(select *from public.stock_items where company_id=p_company_id order by created_at desc,id desc limit 5)s join public.vehicles v on v.company_id=s.company_id and v.id=s.vehicle_id;
 return jsonb_build_object('companyId',p_company_id,'actorId',a,'role',r,'rows',items);
end$$;
revoke all on function private.get_dashboard_inventory(uuid)from public,anon,authenticated,service_role;
grant execute on function private.get_dashboard_inventory(uuid)to authenticated;
create function public.get_dashboard_inventory(p_company_id uuid)returns jsonb language sql security invoker set search_path=''as $$select private.get_dashboard_inventory(p_company_id)$$;
revoke all on function public.get_dashboard_inventory(uuid)from public,anon,authenticated,service_role;
grant execute on function public.get_dashboard_inventory(uuid)to authenticated;
commit;

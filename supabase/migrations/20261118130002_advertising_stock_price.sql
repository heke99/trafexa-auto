begin;
-- Resolve the selected car independently of the paged vehicle selector.
create function private.advertising_details_with_price(p_company_id uuid,p_stock_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare details jsonb;
begin
 details:=private.advertising_read('one',p_company_id,p_stock_id,null,null,null,50);
 return details||jsonb_build_object('stockPriceOre',(
  select asking_price_ore::text from public.stock_items where id=p_stock_id and company_id=p_company_id));
end$$;
revoke all on function private.advertising_details_with_price(uuid,uuid) from public,anon,service_role;
grant execute on function private.advertising_details_with_price(uuid,uuid) to authenticated;
create or replace function public.get_stock_advertising(p_company_id uuid,p_stock_id uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select private.advertising_details_with_price(p_company_id,p_stock_id)
$$;

-- Check the server-derived snapshot in the same transaction, including receipt replays.
-- A stale comparison rolls the entire draft write back. The input never sets a price.
drop function public.save_vehicle_advertisement(uuid,uuid,uuid,integer,text,text,uuid[],boolean,uuid);
create function public.save_vehicle_advertisement(
 p_company_id uuid,p_stock_id uuid,p_listing_id uuid,p_expected_version integer,p_title text,
 p_description text,p_photo_ids uuid[],p_include_registration_number boolean,p_request_id uuid,
 p_expected_price_ore text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare receipt jsonb;
begin
 receipt:=private.advertising_mutate('save',p_company_id,jsonb_build_object(
   'stockId',p_stock_id,'listingId',p_listing_id,'expectedVersion',p_expected_version,
   'title',p_title,'description',p_description,'photoIds',p_photo_ids,
   'includeRegistrationNumber',p_include_registration_number),p_request_id);
 if p_expected_price_ore is not null and (receipt#>>'{listing,snapshot,priceGrossOre}') is distinct from p_expected_price_ore then
   raise exception 'Advertising stock price changed' using errcode='40001';
 end if;
 return receipt;
end$$;
revoke all on function public.save_vehicle_advertisement(uuid,uuid,uuid,integer,text,text,uuid[],boolean,uuid,text) from public,anon,service_role;
grant execute on function public.save_vehicle_advertisement(uuid,uuid,uuid,integer,text,text,uuid[],boolean,uuid,text) to authenticated;
commit;

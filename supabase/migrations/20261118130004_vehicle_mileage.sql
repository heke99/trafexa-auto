begin;
-- Preserve historical readings and allow updates to unrelated columns.
-- Receipt replays do not insert vehicles and remain valid.
create function private.check_vehicle_mileage() returns trigger
 language plpgsql security invoker set search_path='' as $$
begin
 if new.mileage_km>2000000 and (tg_op='INSERT' or new.mileage_km is distinct from old.mileage_km) then
  raise exception 'Maximum mileage is 2000000 km' using errcode='22023';
 end if;
 return new;
end$$;
revoke all on function private.check_vehicle_mileage() from public,anon,authenticated,service_role;
create trigger check_vehicle_mileage before insert or update of mileage_km on public.vehicles
 for each row execute function private.check_vehicle_mileage();
commit;

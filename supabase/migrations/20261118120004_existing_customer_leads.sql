begin;
-- Same company lock, actor, receipt lifetime and capacity as create_customer_lead.
create function public.get_lead_receipt(company uuid,submission uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor_id uuid;
begin
 select actor into actor_id from private.customer_contact_access(company,true);
 return (select i.lead_id from private.lead_intakes i
    where i.company_id=company and i.user_id=actor_id and i.submission_id=submission
      and i.created_at>now()-interval '7 days');
end $$;
create function public.create_existing_customer_lead(company uuid,submission uuid,customer uuid,lead_subject text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 actor_id uuid;
 previous private.lead_intakes;
 subject_value text:=btrim(lead_subject);
 request_hash text;
 result uuid;
begin
 select actor into actor_id from private.customer_contact_access(company,true);
 if submission is null or customer is null or subject_value is null or length(subject_value) not between 1 and 2000
   or translate(subject_value,chr(9)||chr(10)||chr(13),'') ~ '[[:cntrl:]]' then
   raise exception 'Invalid lead details' using errcode='22023';
 end if;
 request_hash:=encode(sha256(convert_to(jsonb_build_array('existing',customer,subject_value)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('trafexa-lead-intake:'||company::text,0));
 delete from private.lead_intakes where company_id=company and created_at<=now()-interval '7 days';
 select * into previous from private.lead_intakes
 where company_id=company and user_id=actor_id and submission_id=submission;
 if found then
   if previous.payload_hash<>request_hash then raise exception 'Lead submission payload changed' using errcode='22023'; end if;
   return previous.lead_id;
 end if;
 if not exists(select from public.customers c where c.company_id=company and c.id=customer) then
   raise exception 'Customer unavailable' using errcode='42501';
 end if;
 if (select count(*) from private.lead_intakes where company_id=company)>=1000 then
   raise exception 'Lead intake limit reached' using errcode='P0001';
 end if;
 insert into public.leads(company_id,customer_id,subject,status)
 values(company,customer,subject_value,'new') returning id into result;
 insert into private.lead_intakes(company_id,user_id,submission_id,payload_hash,lead_id)
 values(company,actor_id,submission,request_hash,result);
 return result;
end $$;
revoke all on function public.get_lead_receipt(uuid,uuid),public.create_existing_customer_lead(uuid,uuid,uuid,text) from public,anon,service_role;
grant execute on function public.get_lead_receipt(uuid,uuid),public.create_existing_customer_lead(uuid,uuid,uuid,text) to authenticated;
commit;

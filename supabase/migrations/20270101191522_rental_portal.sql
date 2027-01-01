-- The public intake never selects a recipient. Only staff can pair a verified customer account.
create table private.rental_submissions (
  id uuid primary key,
  payload jsonb not null,
  created bigint not null,
  policy_version text not null default 'bil-2027-01-01',
  customer uuid references auth.users(id) on delete set null,
  status text not null default 'Ny' check(status in ('Ny','Kontaktad','Underlag behövs','Offert skickad','Avtal klart','Avslutad')),
  follow text not null default '', handler text not null default '', note text not null default '',
  version int not null default 0
);
create index rental_by_customer on private.rental_submissions(customer,created desc);
create index rental_by_time on private.rental_submissions(created desc);
create table private.rental_staff (
  account uuid primary key references auth.users(id) on delete cascade,
  level text not null check(level in ('pending','admin','customer')), updated bigint not null
);
create table private.rental_vehicles (
  id uuid primary key, request uuid not null references private.rental_submissions(id),
  registration text not null check(registration ~ '^[A-Z]{3}[0-9]{2}[A-Z0-9]$'),
  terms jsonb not null, state text not null default 'Planerad' check(state in ('Planerad','Utlämnad','Avbokad','Återlämnad')),
  version int not null default 0, updated bigint not null
);
create index rental_vehicle_request on private.rental_vehicles(request);
create unique index rental_live_plate on private.rental_vehicles(registration) where state in ('Planerad','Utlämnad');
create table private.rental_tickets (
  id uuid primary key default gen_random_uuid(), vehicle uuid not null references private.rental_vehicles(id),
  category text not null check(category in ('Service','Laddning','Skada','Avtal','Återlämning')),
  created bigint not null,finished bigint
);
create index rental_ticket_vehicle on private.rental_tickets(vehicle);
create unique index rental_open_ticket on private.rental_tickets(vehicle,category) where finished is null;
create table private.rental_events (
  id uuid primary key default gen_random_uuid(), actor uuid not null, label text not null, subject text not null, created bigint not null
);
create index rental_events_time on private.rental_events(created desc);
alter table private.rental_submissions enable row level security;
alter table private.rental_staff enable row level security;
alter table private.rental_vehicles enable row level security;
alter table private.rental_tickets enable row level security;
alter table private.rental_events enable row level security;
revoke all on private.rental_submissions, private.rental_staff, private.rental_vehicles, private.rental_tickets, private.rental_events from public, anon, authenticated;

create function private.submit_rental_request(p_payload jsonb) returns text
language plpgsql security definer set search_path='' as $fn$
declare
  req uuid; ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
  d jsonb:=p_payload->'details'; tel text:=regexp_replace(p_payload->>'phone','[^0-9]','','g');
  prev jsonb;
begin
  if current_setting('role',true) not in ('anon','authenticated') then raise insufficient_privilege; end if;
  if not coalesce((
    jsonb_typeof(p_payload)='object' and octet_length(p_payload::text)<=6000
    and (p_payload - array['id','name','phone','mail','company','city','role','segment','source','purpose','callTime','details'])='{}'
    and p_payload ?& array['id','name','phone','mail','company','city','role','segment','source','purpose','callTime','details']
    and not exists(select 1 from jsonb_each(p_payload-'details') where jsonb_typeof(value)<>'string')
    and p_payload->>'id' ~ '^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
    and length(btrim(p_payload->>'name')) between 2 and 70 and length(btrim(p_payload->>'city')) between 2 and 60
    and length(p_payload->>'company')<=90 and length(p_payload->>'mail')<=120
    and (p_payload->>'mail'='' or p_payload->>'mail' ~ '^[^[:space:]@?&#%]+@[^[:space:]@?&#%]+\.[^[:space:]@?&#%]+$')
    and tel ~ '^[0-9]{7,15}$' and p_payload->>'phone' ~ '^\+?[0-9 ()-]{7,23}$'
    and p_payload->>'source' in ('Direkt','SMS','Mejl','Telefon','Partner')
    and p_payload->>'callTime' in ('När som helst på vardagar','Förmiddag','Eftermiddag')
    and ((p_payload->>'segment'='taxi' and p_payload->>'role' in ('Eget åkeri','Anställd förare','Startar åkeri'))
      or (p_payload->>'segment'='foretag' and p_payload->>'role'='Företag'))
    and ((p_payload->>'purpose'='Uppringning' and d='null'::jsonb) or
      (p_payload->>'purpose'='Bilförslag' and jsonb_typeof(d)='object'
       and (d - array['vehicle','charging','quantity','miles','term','when','finance','service','model','permit','taxiKit'])='{}'
       and d ?& array['vehicle','charging','quantity','miles','term','when','finance','service','model','permit','taxiKit']
       and d->>'vehicle' in ('Elbil','Hybridkombi','Minibuss','Hjälp mig välja')
       and d->'charging'=to_jsonb(d->>'vehicle'='Elbil')
       and jsonb_typeof(d->'quantity')='number' and d->>'quantity' ~ '^[1-9][0-9]{0,3}$' and (d->>'quantity')::int<=5000
       and (d->'miles'='null'::jsonb or (jsonb_typeof(d->'miles')='number' and d->>'miles' ~ '^[1-9][0-9]{2,4}$' and (d->>'miles')::int<=40000))
       and jsonb_typeof(d->'model')='string' and length(d->>'model')<=65
       and d->>'term' in ('12 månader','24 månader','Jämför båda')
       and d->>'when' in ('Så snart som möjligt','Inom 1–3 månader','Om 3–6 månader','Senare eller osäkert','Ej angivet')
       and d->>'finance' in ('Långtidshyra','Leasing via finanspartner','Jämför alternativen')
       and d->>'service' in ('Egen service','Visa pris med service','Jämför med och utan','Med serviceavtal')
       and ((p_payload->>'segment'='foretag' and d->'permit'='null'::jsonb and d->'taxiKit'='null'::jsonb)
         or (p_payload->>'segment'='taxi' and d->>'permit' in ('Har tillstånd','Ansökan pågår','Inte ännu','Vet inte')
          and d->>'taxiKit' in ('Vill diskutera utrustning','Vi ordnar själva','Behöver hjälp')))))
  ),false) then return 'invalid'; end if;
  req:=(p_payload->>'id')::uuid;
  perform pg_advisory_xact_lock(73624599);
  select payload into prev from private.rental_submissions where id=req;
  if found then
    if prev=p_payload then return 'TR-'||upper(left(req::text,8)); end if;
    return 'conflict';
  end if;
  if (select count(*) from private.rental_submissions where created>ms-60000)>=90 or
    (select count(*) from private.rental_submissions where created>ms-3600000
      and right(regexp_replace(payload->>'phone','[^0-9]','','g'),9)=right(tel,9))>=6
  then return 'limited'; end if;
  insert into private.rental_submissions(id,payload,created) values(req,p_payload,ms);
  return 'TR-'||upper(left(req::text,8));
exception when data_exception then return 'invalid';
end
$fn$;
create function public.submit_rental_request(p_payload jsonb) returns text
language sql security invoker set search_path='' as $$select private.submit_rental_request(p_payload)$$;
revoke all on function private.submit_rental_request(jsonb),public.submit_rental_request(jsonb) from public,anon,authenticated;
grant execute on function private.submit_rental_request(jsonb),public.submit_rental_request(jsonb) to anon,authenticated;

create function private.rental_portal(p_view text, p_change jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare
  uid uuid:=auth.uid(); ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
  root boolean; staff boolean; personal boolean:=p_view='mina-sidor'; lvl text;
  m jsonb:=p_change; op text:=m->>'action'; obj uuid; rev int; target uuid;
  t jsonb:=m->'terms'; rec private.rental_submissions%rowtype;
  what text; subject text; n int; day_se date:=(now() at time zone 'Europe/Stockholm')::date;
  output jsonb; team jsonb:='[]'; events jsonb:='[]'; items jsonb:='[]'; mine jsonb:='[]';
begin
  if current_setting('role',true) is distinct from 'authenticated' or uid is null or not coalesce(private.has_account_access(),false)
    or p_view is null or p_view not in ('mina-sidor','admin','superadmin') then raise insufficient_privilege; end if;
  root:=coalesce(private.has_platform_admin(),false);
  lvl:=case when root then 'superadmin' else coalesce((select s.level from private.rental_staff s where s.account=uid),'customer') end;
  staff:=lvl in ('admin','superadmin');
  if m is null then
    output:=jsonb_build_object('role',lvl,'items',items,'mine',mine,'team',team,'events',events,'cars','[]'::jsonb,'tickets','[]'::jsonb);
    if (p_view='superadmin' and not root) or (not personal and not staff) then return output; end if;
    if p_view='superadmin' then
      select coalesce(jsonb_agg(to_jsonb(b) order by b.updated desc),'[]') into team from (
        select s.account,u.email,s.level,s.updated from private.rental_staff s join auth.users u on u.id=s.account
          where s.level<>'customer' and not exists(select 1 from private.platform_admins a where a.user_id=s.account and a.status='active')
        union all select a.user_id,u.email,'superadmin',0 from private.platform_admins a join auth.users u on a.user_id=u.id where a.status='active'
      ) b;
      select coalesce(jsonb_agg(to_jsonb(b) order by b.created desc),'[]') into events from (
        select e.id,e.created,e.subject,e.label,coalesce(u.email,'Tidigare användare') as actor from private.rental_events e
        left join auth.users u on u.id=e.actor order by e.created desc limit 100
      ) b;
    end if;
    if personal then
      select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'created',r.created,'status',case when r.status='Ny' then 'Mottagen' else r.status end,
        'segment',r.payload->>'segment','purpose',r.payload->>'purpose','vehicle',coalesce(r.payload#>>'{details,vehicle}',''),
        'quantity',coalesce((r.payload#>>'{details,quantity}')::int,0)) order by r.created desc),'[]') into mine
      from private.rental_submissions r where r.customer=uid;
    else
      select coalesce(jsonb_agg(jsonb_build_object('lead',r.payload,'created',r.created,'status',r.status,'follow',r.follow,
        'handler',r.handler,'note',r.note,'version',r.version,'login',coalesce(u.email,'')) order by r.created desc),'[]') into items
      from private.rental_submissions r left join auth.users u on u.id=r.customer;
    end if;
    return output||jsonb_build_object('items',items,'team',team,'events',events,'mine',mine,
      'cars',(select coalesce(jsonb_agg(to_jsonb(v) order by v.updated desc),'[]') from private.rental_vehicles v
        join private.rental_submissions r on r.id=v.request where not personal or r.customer=uid),
      'tickets',(select coalesce(jsonb_agg(to_jsonb(c) order by c.created desc),'[]') from private.rental_tickets c
        join private.rental_vehicles v on v.id=c.vehicle join private.rental_submissions r on r.id=v.request where not personal or r.customer=uid));
  end if;
  if op is null or octet_length(m::text)>8192 then raise invalid_parameter_value; end if;
  obj:=(m->>'id')::uuid; rev:=(m->>'version')::int;
  subject:='TR-'||upper(left(obj::text,8));
  if op='requestAccess' and not staff then
    subject:='Behörighet'; what:='Begärde administratörsbehörighet';
    insert into private.rental_staff as s(account,level,updated) values(uid,'pending',ms)
      on conflict(account) do update set level='pending',updated=ms where s.level='customer' and s.updated<ms-60000;
  elsif op='contact' then
    what:='Bad om kontakt för '||lower(m->>'category');
    insert into private.rental_tickets(vehicle,category,created)
      select v.id,m->>'category',ms from private.rental_vehicles v join private.rental_submissions r on r.id=v.request
        where r.customer=uid and v.id=obj and v.state in ('Planerad','Utlämnad') for update of v;
  elsif not staff then raise insufficient_privilege;
  elsif op='permission' and root then
    target:=(m->>'account')::uuid;
    if target=uid or exists(select 1 from private.platform_admins a where a.user_id=target and a.status='active')
      or jsonb_typeof(m->'grant') is distinct from 'boolean' then raise insufficient_privilege; end if;
    select u.email into subject from auth.users u where u.id=target;
    what:=case when (m->>'grant')::boolean then 'Godkände administratör' else 'Nekade eller tog bort administratör' end;
    update private.rental_staff set level=case when (m->>'grant')::boolean then 'admin' else 'customer' end, updated=ms
      where account=target and updated=(m->>'updated')::bigint and (level='pending' or (level='admin' and m->'grant'='false'::jsonb));
  elsif op='resolve' then
    what:='Avslutade kontaktärende';
    update private.rental_tickets set finished=ms where id=obj and finished is null;
  elsif op='delete' and root then
    what:='Raderade förfrågan';
    delete from private.rental_submissions r where id=obj and version=rev and not exists(select 1 from private.rental_vehicles v where v.request=r.id);
  elsif op in ('review','link','assign') then
    select * into rec from private.rental_submissions r where r.id=case when op='assign' then (m->>'request')::uuid else obj end for update;
    if not found then return '{"error":"conflict"}'; end if;
    subject:='TR-'||upper(left(rec.id::text,8));
    if op='review' then
      what:='Sparade ärende · '||(m->>'status');
      update private.rental_submissions r set status=m->>'status',follow=m->>'follow',handler=m->>'handler',note=m->>'note',version=version+1
        where r.id=obj and version=rev and length(m->>'note')<=1200 and length(m->>'handler')<=65
          and (m->>'follow'='' or (m->>'follow')::date::text=m->>'follow')
          and (m->>'status'='Avtal klart' or not exists(select 1 from private.rental_vehicles v where v.request=obj and v.state in ('Planerad','Utlämnad')));
    elsif op='link' then
      if m->'verified' is distinct from 'true'::jsonb then raise insufficient_privilege; end if;
      select u.id into target from auth.users u where lower(btrim(u.email))=lower(btrim(m->>'email')) and u.email_confirmed_at is not null
        and not coalesce(u.is_anonymous,false) and not coalesce(u.is_sso_user,false) and (u.banned_until is null or u.banned_until<=clock_timestamp())
        and (select count(*) from auth.users x where lower(btrim(x.email))=lower(btrim(u.email)))=1
        and (exists(select 1 from private.account_approvals a where a.user_id=u.id and a.status='approved') or exists(select 1 from private.platform_admins a where a.user_id=u.id and a.status='active'));
      if target is null then return '{"error":"account"}'; end if;
      what:='Kopplade kundkonto';
      update private.rental_submissions r set customer=target,version=version+1 where id=obj and version=rev and customer is null
        and not exists(select 1 from private.rental_vehicles v where v.request=obj);
    else
      if rec.customer is null or rec.status<>'Avtal klart' or m->'verified' is distinct from 'true'::jsonb or rec.version is distinct from rev then return '{"error":"conflict"}'; end if;
      what:='Tilldelade '||(m->>'registration');
      insert into private.rental_vehicles(id,request,registration,terms,updated)
        select obj,rec.id,m->>'registration',t,ms where (select count(*) from private.rental_vehicles v where v.request=rec.id and v.state in ('Planerad','Utlämnad'))<coalesce((rec.payload#>>'{details,quantity}')::int,1);
    end if;
  elsif op='edit' then
    what:='Ändrade biluppgifter';
    update private.rental_vehicles set terms=t,version=version+1,updated=ms where id=obj and version=rev and state='Planerad';
  elsif op='transition' then
    what:=m->>'state';
    update private.rental_vehicles v set state=what,version=version+1,updated=ms where id=obj and version=rev
      and ((state='Planerad' and (what='Avbokad' or (what='Utlämnad' and day_se between (terms->>'start')::date and (terms->>'end')::date))) or (state='Utlämnad' and what='Återlämnad'));
  else raise insufficient_privilege;
  end if;
  get diagnostics n = row_count;
  if n<>1 then return '{"error":"conflict"}'; end if;
  insert into private.rental_events(actor,label,subject,created) values(uid,what,subject,ms);
  return '{"ok":true}';
exception when integrity_constraint_violation or data_exception then return '{"error":"conflict"}';
end
$fn$;
alter table private.rental_vehicles add constraint rental_terms_valid check(coalesce((
  jsonb_typeof(terms)='object' and terms ?& array['model','type','contract','start','end','monthly','miles','service','next','kwh','station','place']
  and terms-array['model','type','contract','start','end','monthly','miles','service','next','kwh','station','place']='{}'::jsonb
  and jsonb_typeof(terms->'model')='string' and jsonb_typeof(terms->'contract')='string' and jsonb_typeof(terms->'start')='string' and jsonb_typeof(terms->'end')='string' and jsonb_typeof(terms->'next')='string' and jsonb_typeof(terms->'station')='string' and jsonb_typeof(terms->'place')='string'
  and terms->>'type' in ('Elbil','Hybridkombi','Minibuss','Annan bil')
  and length(terms->>'model') between 2 and 70 and length(terms->>'contract') between 2 and 60
  and (terms->>'start')::date<(terms->>'end')::date
  and (terms->>'next'='' or (terms->'service'='true'::jsonb and (terms->>'next')::date between (terms->>'start')::date and (terms->>'end')::date))
  and jsonb_typeof(terms->'service')='boolean'
  and jsonb_typeof(terms->'miles')='number' and (terms->>'miles')::int between 1 and 50000
  and jsonb_typeof(terms->'monthly')='number' and (terms->>'monthly')::int between 1 and 1000000
  and jsonb_typeof(terms->'kwh')='number' and (terms->>'kwh')::int between 0 and 20000
  and ((terms->>'kwh')::int>0 or terms->>'station'='')
),false));
create function public.rental_portal(p_view text,p_change jsonb default null) returns jsonb
language sql security invoker set search_path='' as $$select private.rental_portal(p_view,p_change)$$;
revoke all on function private.rental_portal(text,jsonb), public.rental_portal(text,jsonb) from public,anon,authenticated;
grant execute on function private.rental_portal(text,jsonb), public.rental_portal(text,jsonb) to authenticated;
notify pgrst,'reload schema';

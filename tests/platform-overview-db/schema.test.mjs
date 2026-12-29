import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createDatabase,asRole} from './helpers.mjs';
const admin='ee170000-0000-0000-0000-000000000001',owner='ee170000-0000-0000-0000-000000000002',company='ee170000-0000-0000-0000-000000000003';
async function setup(){const db=await createDatabase({includeSigningArchive:false});await db.exec(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values('${admin}','overview-admin@example.invalid',now(),'{}'),('${owner}','overview-owner@example.invalid',now(),'{"is_platform_admin":true}');insert into private.platform_admins(user_id,created_by) values('${admin}','${admin}');insert into public.companies(id,name,organisation_number,created_by)values('${company}','Synthetic overview','5568554884','${admin}');insert into public.memberships(company_id,user_id,role)values('${company}','${owner}','owner');`);return db;}
async function overview(db,id=admin){return asRole(db,'authenticated',id,async tx=>(await tx.query('select public.get_platform_overview() as value')).rows[0].value);}
test('overview exact empty counters, aggregate whitelist and seven Stockholm dates',async()=>{const db=await setup();try{const result=await overview(db);assert.equal(result.actorUserId,admin);assert.equal(result.stockAskingPriceOre,'0');assert.equal(result.users.total,'2');assert.equal(result.users.verified,'2');assert.equal(result.users.activeMemberships,'1');assert.equal(result.companies.total,'1');assert.deepEqual(result.inventory,{total:'0',available:'0',reserved:'0',sold:'0',archived:'0'});assert.equal(result.daily.length,7);const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(result.generatedAt));for(let i=0;i<7;i++)assert.equal(result.daily[i].date,new Date(Date.parse(today+'T12:00Z')-(6-i)*86400000).toISOString().slice(0,10));assert.ok(!JSON.stringify(result).includes('example.invalid'));}finally{await db.close();}});
test('ordinary owner forged metadata, anonymous and service roles denied with no table grants',async()=>{const db=await setup();try{await assert.rejects(overview(db,owner),e=>e.code==='42501');for(const role of ['anon','service_role'])await assert.rejects(asRole(db,role,admin,tx=>tx.query('select public.get_platform_overview()')),e=>e.code==='42501');await assert.rejects(asRole(db,'authenticated',admin,tx=>tx.query('select * from private.platform_admins')),e=>e.code==='42501');}finally{await db.close();}});
test('fresh Auth verification and registry deny unverified anonymous SSO banned suspended admins',async()=>{const db=await setup();try{for(const change of ["email_confirmed_at=null","is_anonymous=true","is_sso_user=true","banned_until=now()+interval '1 day'"]){await db.exec(`update auth.users set ${change} where id='${admin}'`);await assert.rejects(overview(db),e=>e.code==='42501');await db.exec(`update auth.users set email_confirmed_at=now(),is_anonymous=false,is_sso_user=false,banned_until=null where id='${admin}'`);}await db.exec(`update private.platform_admins set status='suspended' where user_id='${admin}'`);await assert.rejects(overview(db),e=>e.code==='42501');}finally{await db.close();}});
test('all tenants counted beyond 500 with exact bigint money and archived sold exclusion',async()=>{const db=await setup();try{await db.exec(`insert into public.companies(name,organisation_number,status,created_by) select 'Synthetic '||i,lpad(i::text,10,'0'),case when i%2=0 then 'suspended' else 'active' end,'${admin}' from generate_series(1,503) i;insert into public.vehicles(id,company_id,registration_number,make,model,model_year) select ('ee170000-0000-0000-0001-'||lpad(i::text,12,'0'))::uuid,'${company}','TEST'||i,'Test','Test',2026 from generate_series(1,4)i;insert into public.stock_items(company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme,status) select '${company}',('ee170000-0000-0000-0001-'||lpad(i::text,12,'0'))::uuid,0,9007199254740993,'unknown',case i when 1 then 'available' when 2 then 'reserved' when 3 then 'sold' else 'archived' end from generate_series(1,4)i;`);const result=await overview(db);assert.equal(result.companies.total,'504');assert.equal(result.companies.active,'253');assert.equal(result.companies.suspended,'251');assert.equal(result.stockAskingPriceOre,'18014398509481986');assert.deepEqual(result.inventory,{total:'4',available:'1',reserved:'1',sold:'1',archived:'1'});}finally{await db.close();}});
test('daily grouping uses Stockholm midnight and real status totals without writes',async()=>{const db=await setup();try{await db.exec(`insert into private.demo_requests(name,email,company,status,created_at) select 'Synthetic','overview@example.invalid','Synthetic',case when i=1 then 'new' else 'closed' end,(((statement_timestamp() at time zone 'Europe/Stockholm')::date)::timestamp at time zone 'Europe/Stockholm')+case when i=1 then interval '-1 microsecond' else interval '1 microsecond' end from generate_series(1,2)i;`);const before=await db.query('select count(*)::text as count from private.platform_company_status_audit');await db.exec("set time zone 'America/Los_Angeles'");const result=await overview(db);assert.equal(result.applications.total,'2');assert.equal(result.applications.legacyIncomplete,'2');assert.equal(result.applications.new,'1');assert.equal(result.applications.closed,'1');assert.equal(result.daily.at(-1).applications,'1');assert.equal(result.daily.at(-2).applications,'1');assert.deepEqual(await db.query('select count(*)::text as count from private.platform_company_status_audit'),before);}finally{await db.close();}});
test('hosted rollback proof runs and leaves no fixtures or privilege changes',async()=>{const db=await createDatabase({includeSigningArchive:false});try{await db.exec(await readFile(new URL('../../supabase/tests/platform_overview.sql',import.meta.url),'utf8'));const rows=await db.query(`select count(*)::text as count from auth.users where id::text like 'ee170000-%'`);assert.equal(rows.rows[0].count,'0');}finally{await db.close();}});
test('actual deals offer versions customer decisions advertising and financing status sources',async()=>{const db=await setup();try{await db.exec(`
 insert into public.customers(id,company_id,name)values('ee170000-0000-0000-0002-000000000001','${company}','Synthetic customer');
 insert into public.vehicles(id,company_id,registration_number,make,model,model_year) select ('ee170000-0000-0000-0003-'||lpad(i::text,12,'0'))::uuid,'${company}','STAT'||i,'Test','Test',2026 from generate_series(1,3)i;
 insert into public.stock_items(id,company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme) select ('ee170000-0000-0000-0004-'||lpad(i::text,12,'0'))::uuid,'${company}',('ee170000-0000-0000-0003-'||lpad(i::text,12,'0'))::uuid,0,100,'unknown' from generate_series(1,3)i;
 insert into public.deals(id,company_id,stock_item_id,customer_id,sale_price_ore,status,created_by)select ('ee170000-0000-0000-0005-'||lpad(i::text,12,'0'))::uuid,'${company}',('ee170000-0000-0000-0004-'||lpad(i::text,12,'0'))::uuid,'ee170000-0000-0000-0002-000000000001',100,case i when 1 then 'draft' when 2 then 'reserved' else 'cancelled' end,'${owner}' from generate_series(1,3)i;
 insert into public.offers(id,company_id,deal_id,version,snapshot)select ('ee170000-0000-0000-0006-'||lpad(i::text,12,'0'))::uuid,'${company}','ee170000-0000-0000-0005-000000000001',i,'{}' from generate_series(1,3)i;
 insert into private.offer_reviews(company_id,deal_id,offer_id,offer_version,recipient_email,status,decided_at,responder_name,reason)select '${company}','ee170000-0000-0000-0005-000000000001',('ee170000-0000-0000-0006-'||lpad(i::text,12,'0'))::uuid,i,'private@example.invalid',case i when 1 then 'accepted' when 2 then 'declined' else 'pending' end,case when i<3 then now() else null end,case when i<3 then 'Customer' else null end,case when i=2 then 'Declined' else null end from generate_series(1,3)i;
 insert into private.advertising_listings(id,company_id,stock_id,status,created_by)select ('ee170000-0000-0000-0007-'||lpad(i::text,12,'0'))::uuid,'${company}',('ee170000-0000-0000-0004-'||lpad(i::text,12,'0'))::uuid,case i when 1 then 'draft' else 'ready' end,'${owner}' from generate_series(1,2)i;
 insert into private.advertising_dispatchers(id,channel)values('overview-test','wayke');
 insert into private.advertising_connections(company_id,channel,account_reference,status,dispatcher_id,created_by)values('${company}','blocket','private-account','requested',null,'${owner}'),('${company}','wayke','private-account','verified','overview-test','${owner}');
 insert into public.finance_applications(company_id,product,requested_amount_ore,status,created_by)select '${company}','stock',100,case i when 1 then 'intake' else 'withdrawn' end,'${owner}' from generate_series(1,2)i;
 `);const r=await overview(db);assert.deepEqual(r.deals,{total:'3',draft:'1',reserved:'1',cancelled:'1',completed:'0'});assert.deepEqual(r.offers,{versions:'3',customerReviews:'3',accepted:'1',declined:'1'});assert.deepEqual(r.advertising,{draft:'1',ready:'1',connectionsRequested:'1',connectionsVerified:'1'});assert.equal(r.financing.intakeRequests,'1');assert.ok(!JSON.stringify(r).includes('private-account'));assert.ok(!JSON.stringify(r).includes('Customer'));}finally{await db.close();}});

test('finance queue follows an existing intake through takeover, stale reply and closure', async()=>{
 const db=await setup();
 const other='ee170000-0000-0000-0000-000000000004';
 const action=(command,actor=admin)=>asRole(db,'authenticated',actor,async t=>(await t.query('select public.finance_queue($1,$2) as result',[actor,JSON.stringify(command)])).rows[0].result);
 try{
  await db.exec(`insert into auth.users(id,email,email_confirmed_at) values('${other}','second@example.invalid',now());
    insert into private.platform_admins(user_id,created_by) values('${other}','${admin}');
    insert into public.finance_applications(company_id,created_by,product,requested_amount_ore)
    select '${company}','${owner}','stock',1234599 from generate_series(1,21);`);
  const list={operation:'list'};
  await assert.rejects(action(list,owner),e=>e.code==='42501');
  const first=await action(list);
  assert.equal(first.more,true);assert.equal(first.items.length,20);
  assert.equal((await action({...list,id:first.items.at(-1).id})).items.length,1);
  assert.equal(first.total,(await overview(db)).financing.intakeRequests);
  const {id,version,handling}=first.items[0];
  assert.equal(handling,null);
  const take={id,version,operation:'take',owner:'Anna',nextStep:'Följ upp',dueAt:'2099-01-02T10:00Z'};
  await action(take);
  await assert.rejects(action(take),e=>e.code==='40001');
  assert.equal((await action(list)).items[0].handling.owner,'Anna');
  await action({...take,version:1,owner:'Kim'},other);
  const close={id,version:2,operation:'close',nextStep:'Återkopplat'};
  await assert.rejects(action(close),e=>e.code==='40001');
  await action(close,other);
  await assert.rejects(action(close,other),e=>e.code==='40001');
  assert.equal((await action(list)).total,'20');
  assert.equal((await overview(db)).financing.intakeRequests,'20');
  const state=(await db.query('select private.finance_case_state($1) as value',[id])).rows[0].value;
  assert.ok(state.closedAt);assert.equal(state.owner,'Kim');assert.equal(state.nextStep,'Återkopplat');
 }finally{await db.close();}
});

test('dashboard stock projection matches register top five at 5, 500 and 5000 rows',async()=>{
 const db=await setup();
 try{
  let previous=0;
  for(const size of [5,500,5000]){
   await db.exec(`with v as (insert into public.vehicles(company_id,registration_number,make,model,model_year)
     select '${company}','Q'||lpad(i::text,5,'0'),'Test','Exempel',2026 from generate_series(${previous+1},${size}) i returning id)
     insert into public.stock_items(company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme)
     select '${company}',id,10000,15000,'unknown' from v;`);
   const samples=[];
   for(const name of ['get_workspace_inventory','get_dashboard_inventory']){
    const start=performance.now();
    const result=await asRole(db,'authenticated',owner,async tx=>(await tx.query('select public.'+name+'($1) as data',[company])).rows[0].data);
    console.log({size,name,ms:Math.round(performance.now()-start),rows:result.rows.length,bytes:Buffer.byteLength(JSON.stringify(result))});
    samples.push(result.rows);
   }
   assert.equal(samples[0].length,Math.min(size,500));assert.equal(samples[1].length,5);
   assert.deepEqual(samples[1],samples[0].slice(0,5));
   previous=size;
  }
 }finally{await db.close();}
});

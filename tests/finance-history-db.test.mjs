import assert from'node:assert/strict';import{test}from'node:test';import{createDatabase,asRole}from'./crm-db/helpers.mjs';
const id=n=>`ee170000-0000-0000-0001-${String(n).padStart(12,'0')}`,U=id(1),V=id(2),C=id(3),D=id(4);
async function fixture(){const db=await createDatabase({includeSigningArchive:false});await db.query("insert into auth.users(id,email,email_confirmed_at)values($1,'history-owner@fixture.test',now()),($2,'history-sales@fixture.test',now())",[U,V]);await db.query("insert into public.companies(id,name,organisation_number,created_by)values($1,'History','9939000001',$3),($2,'Foreign','9939000002',$3)",[C,D,U]);await db.query("insert into public.memberships(company_id,user_id,role)values($1,$2,'owner'),($1,$3,'sales'),($4,$3,'owner')",[C,U,V,D]);return db;}
const page=(db,user=U,before=null,company=C)=>asRole(db,'authenticated',user,async tx=>(await tx.query('select public.list_finance_history($1,$2,50) r',[company,before])).rows[0].r);
test('finance history reaches all 503 rows with tied timestamps beyond old snapshot cap exact money',async()=>{const db=await fixture();try{await db.query("insert into public.finance_applications(company_id,product,requested_amount_ore,created_by,created_at) select $1,'stock',9007199254740993,$2,'2026-11-17T12:00:00Z' from generate_series(1,503)",[C,U]);let cursor=null,seen=[];do{const r=await page(db,U,cursor);assert.equal(r.totalCount,'503');assert.ok(r.applications.every(row=>row.requested_amount_ore==='9007199254740993'));seen.push(...r.applications);cursor=r.nextCursor;}while(cursor);assert.equal(seen.length,503);assert.equal(new Set(seen.map(r=>r.id)).size,503);assert.ok(seen.every((r,i)=>!i||r.id<seen[i-1].id));}finally{await db.close();}});
test('finance history actual company role scope sales only own viewer zero and foreign cursors denied',async()=>{const db=await fixture();try{await db.query("insert into public.finance_applications(id,company_id,product,requested_amount_ore,created_by)values($1,$4,'stock',100,$5),($2,$4,'stock',200,$6),($3,$7,'stock',300,$6)",[id(10),id(11),id(12),C,U,V,D]);assert.equal((await page(db)).totalCount,'2');const sales=await page(db,V);assert.equal(sales.totalCount,'1');assert.equal(sales.applications[0].id,id(11));await assert.rejects(page(db,V,id(10)),e=>e.code==='40001');await assert.rejects(page(db,U,id(12)),e=>e.code==='40001');await assert.rejects(page(db,U,null,D),e=>e.code==='42501');for(const role of ['admin','finance']){await db.query('update public.memberships set role=$1 where company_id=$2 and user_id=$3',[role,C,U]);assert.equal((await page(db)).totalCount,'2');}await db.query("update public.memberships set role='viewer' where company_id=$1 and user_id=$2",[C,U]);assert.equal((await page(db)).totalCount,'0');}finally{await db.close();}});
test('finance history fresh auth active company and membership and authenticated RPC boundary',async()=>{const db=await fixture();try{for(const role of ['anon','service_role'])await assert.rejects(asRole(db,role,U,tx=>tx.query('select public.list_finance_history($1)',[C])),e=>e.code==='42501');await db.query('update auth.users set email_confirmed_at=null where id=$1',[U]);await assert.rejects(page(db),e=>e.code==='42501');await db.query('update auth.users set email_confirmed_at=now() where id=$1',[U]);await db.query("update public.memberships set status='suspended' where user_id=$1",[U]);await assert.rejects(page(db),e=>e.code==='42501');await db.query("update public.memberships set status='active' where user_id=$1",[U]);await db.query("update public.companies set status='suspended' where id=$1",[C]);await assert.rejects(page(db),e=>e.code==='42501');}finally{await db.close();}});
test('finance keeps the original receipt but rejects new requests after cancellation',async()=>{
 const db=await fixture();
 try{
  const deal=id(8);
  await db.exec(`
   insert into public.vehicles(id,company_id,registration_number,make,model,model_year) values('${id(5)}','${C}','TES123','Test','Car',2024);
   insert into public.stock_items(id,company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme) values('${id(6)}','${C}','${id(5)}',10000000,15000000,'unknown');
   insert into public.customers(id,company_id,name) values('${id(7)}','${C}','Testkund');
   insert into public.deals(id,company_id,stock_item_id,customer_id,sale_price_ore,created_by) values('${deal}','${C}','${id(6)}','${id(7)}',15000000,'${U}');`);
  const query=(sql,args)=>asRole(db,'authenticated',U,async tx=>(await tx.query(sql,args)).rows[0].r);
  const register=()=>query("select public.dealer_register_page($1,'deals',$2) r",[C,deal]);
  const create=(request,product='purchase')=>query("select public.create_finance_intake_request($1,$2,$3,$4,15000000,0,null,null) r",[C,request,product,deal]);
  const receipt=await create(id(10));
  await query("select public.cancel_deal($1,$2,'draft','Test av flöde',$3) r",[C,deal,id(9)]);
  for(const product of ['purchase','stock'])await assert.rejects(create(id(11),product),e=>e.code==='P1014');
  assert.deepEqual(await create(id(10)),receipt);
  const history=await page(db);
  assert.equal(history.totalCount,'1');
  assert.equal(history.applications[0].deal_id,deal);
  assert.equal(history.applications[0].deal_view,'active');
  assert.equal(history.applications[0].handling,null);
  await db.query("insert into public.finance_applications(company_id,product,requested_amount_ore,created_by,created_at) select $1,'purchase',15000000,$2,now() from generate_series(1,51)",[C,U]);
  const lookup='select public.get_finance_history_case($1,$2) r';
  const params=[C,receipt.recordId];
  const found=await query(lookup,params);
  assert.equal(found.totalCount,'52');
  assert.deepEqual(found.applications,history.applications);
  const own=await asRole(db,'authenticated',V,async tx=>(await tx.query(lookup,params)).rows[0].r);
  assert.deepEqual(own.applications,[]);
  assert.deepEqual((await register()).rows.map(row=>[row.id,row.status]),[[deal,'cancelled']]);
 }finally{await db.close();}
});
test('the same intake id and latest handoff reach admin and dealer actions without reopening closed cases',async()=>{
 const db=await fixture();
 try{
  const {createSourceLoader}=await import('./helpers/source-loader.mjs');
  const admin=id(30);
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'admin@example.invalid',now())",[admin]);
  await db.query('insert into private.platform_admins(user_id,created_by) values($1,$1)',[admin]);
  const rpc=(actor,sql,params)=>asRole(db,'authenticated',actor,async t=>(await t.query(sql,params)).rows[0].r);
  const receipt=await rpc(U,"select public.create_finance_intake_request($1,$2,'purchase',null,15000000,0,null,null) r",[C,id(31)]);
  const caseId=receipt.recordId;
  let transform=page=>page;
  const loader=await createSourceLoader({
   './context':{PlatformAdminError:class extends Error{},async requirePlatformAdminContext(){return{userId:admin,db:{
    async rpc(name,{p_actor,p_command}){
     assert.equal(name,'finance_queue');
     return {data:transform(await rpc(admin,'select public.finance_queue($1,$2) r',[p_actor,JSON.stringify(p_command)])),error:null};
    },
   }}}},
   '@/lib/account-access/context':{async requireApprovedAccountAccess(){return{userId:U};}},
   '@/lib/crm/context':{CrmError:class extends Error{},async requireCrmContext(){return{companyId:C,userId:U,role:'owner',db:{
    async rpc(name,{p_company_id,p_case_id}){
     assert.equal(name,'get_finance_history_case');
     return {data:await rpc(U,'select public.get_finance_history_case($1,$2) r',[p_company_id,p_case_id]),error:null};
    },
   }}}},
  });
  const queue=loader.load('@/lib/platform-admin/finance-queue').financeQueueAction;
  const lookup=loader.load('@/lib/data/finance-history-actions').listFinanceHistoryAction;
  const current=async()=>{const result=await lookup({companyId:C,caseId});assert.equal(result.ok,true);return result.page.applications[0];};
  const list=()=>queue(admin,{operation:'list'});
  const first=(await list()).page.items[0];
  assert.equal(first.id,caseId);
  assert.equal(first.amount,(await current()).requested_amount_ore);
  assert.equal((await current()).handling,null);
  assert.equal((await queue(admin,{operation:'take',id:caseId,version:0,owner:'Anna',nextStep:'Följ upp',dueAt:'2099-01-02T10:00:00Z'})).ok,true);
  const open=(await current()).handling;
  assert.equal(open.owner,'Anna');
  assert.deepEqual((await list()).page.items[0].handling,open);
  transform=page=>({...page,items:page.items.map(row=>({...row,amount:Number(row.amount)}))});
  assert.equal((await list()).ok,false);
  transform=page=>page;
  assert.equal((await queue(admin,{operation:'close',id:caseId,version:1,nextStep:'Klart'})).ok,true);
  assert.equal((await list()).page.items.length,0);
  assert.equal((await current()).handling.nextStep,'Klart');
  assert.ok((await current()).handling.closedAt);
 }finally{await db.close();}
});

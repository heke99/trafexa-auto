// Synthetic account transition in two Chromium pages. The first page uses the
// actual finance form, server action, context checks and migrated PGlite DB.
// The second page changes account status via the admin RPC, without admin UI.
import assert from 'node:assert/strict';
import {createDatabase,asRole} from '../../tests/crm-db/helpers.mjs';
import {createSourceLoader} from '../../tests/helpers/source-loader.mjs';
import {startHarness,expect} from '../../tests/helpers/finance-request-ui/runtime.mjs';
import {snapshot,COMPANY,USER,OTHER_USER} from '../../tests/helpers/register-ui/fixtures.mjs';

const db=await createDatabase({includeSigningArchive:false,approveEstablishedFixtures:false});
const harness=await startHarness();
const run=(actor,sql,params=[])=>asRole(db,'authenticated',actor,async tx=>(await tx.query(sql,params)).rows[0]);
try {
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'owner@example.invalid',now()),($2,'admin@example.invalid',now())",[USER,OTHER_USER]);
  await db.query("insert into private.platform_admins(user_id,created_by) values($1,$1)",[OTHER_USER]);
  await db.query("insert into public.companies(id,name,organisation_number,created_by)values($1,'Exempel AB','5568554884',$2)",[COMPANY,OTHER_USER]);
  await db.query("insert into public.memberships(company_id,user_id,role)values($1,$2,'owner')",[COMPANY,USER]);
  const account=async()=> (await run(USER,'select public.get_account_access() r')).r;
  const admin=await harness.page(), open=await harness.page(390);
  await admin.exposeFunction('changeStatus',async(version,status)=>(await run(OTHER_USER,
    "select public.set_platform_account_access($1,$2,$3,'Kontrollerat konto',gen_random_uuid()) r",[USER,version,status])).r);
  const change=(version,status)=>admin.evaluate(({version,status})=>window.changeStatus(version,status),{version,status});
  assert.equal((await account()).status,'pending');
  await change(0,'approved');
  assert.equal((await account()).status,'approved');

  const client={
    auth:{async getUser(){
      return {data:{user:(await db.query('select id,email,email_confirmed_at::text,is_anonymous from auth.users where id=$1',[USER])).rows[0]},error:null};
    }},
    from(table){
      assert.equal(table,'memberships');
      const filters={};
      return {
        select(){return this;},
        eq(key,value){filters[key]=value;return this;},
        async maybeSingle(){
          const data=await run(USER,`select m.*, jsonb_build_object('id',c.id,'status',c.status) companies
            from public.memberships m join public.companies c on c.id=m.company_id
            where m.company_id=$1 and m.user_id=$2 and m.status=$3 and c.status=$4`,
          [filters.company_id,filters.user_id,filters.status,filters['companies.status']]);
          return {data:data??null,error:null};
        },
      };
    },
    rpc(name,args){
      if(name==='get_account_access')return account().then(data=>({data,error:null}));
      assert.equal(name,'create_finance_intake_request');
      return {async abortSignal(){
        const row=await run(USER,'select public.create_finance_intake_request($1,$2,$3,$4,$5,$6,$7,$8) r',
          [args.p_company_id,args.p_request_id,args.p_product,args.p_deal_id,args.p_requested_amount_ore,args.p_deposit_ore,args.p_term_months,args.p_note]);
        return {data:row.r,error:null};
      }};
    }
  };
  const selection={async getActiveCompanyContext(){return{company:COMPANY,user:USER};}};
  const loader=await createSourceLoader({
    'next/cache':{revalidatePath(){}},
    '@/lib/auth/request-context':{},
    '@/lib/supabase/server':{async createServerSupabaseClient(){return client;}},
    '@/lib/data/company-context':selection,'./company-context':selection,
  });
  const action=loader.load('@/lib/data/create-record-actions').createFinanceIntakeRequestAction;
  const observed=[];
  await open.exposeFunction('submitFinance',async input=>{
    const result=await action(input);
    observed.push(result.ok?'saved':result.code);
    console.log('Resultat',observed.at(-1));
    return result;
  });
  async function edit(){
    await open.evaluate(s=>{
      window.fixture.mutate=(_kind,input)=>window.submitFinance(input);
      window.mountFinance({snapshot:s,companyId:s.organization.id});
    },snapshot({size:1}));
    await open.getByLabel('Önskat finansbelopp, kr').fill('150000');
    await open.getByLabel('Beskriv behovet').fill('Syntetisk affär');
  }
  const submit=open.getByRole('button',{name:'Skicka intresseanmälan'});
  await edit();
  await change(1,'suspended');
  assert.equal((await account()).status,'suspended');
  await submit.click();
  await expect(open.getByRole('alert')).toContainText('behörigheten har ändrats');
  await expect(open.getByRole('form')).toHaveCount(0);
  assert.equal((await db.query('select count(*)::int as n from public.finance_applications')).rows[0].n,0);
  await change(2,'approved');
  assert.equal((await account()).status,'approved');
  await expect(submit).toHaveCount(0);
  await harness.reload(open);
  await edit();
  await submit.click();
  await expect(open.getByRole('status')).toContainText('Intresseanmälan har registrerats',{timeout:15000});
  assert.deepEqual(observed,['access_denied','saved']);
  const rows=(await db.query('select company_id,created_by,requested_amount_ore::text from public.finance_applications')).rows;
  assert.deepEqual(rows,[{company_id:COMPANY,created_by:USER,requested_amount_ore:'15000000'}]);
  console.log('Väntande → godkänt → avstängt i andra fliken → åter godkänt. Ingen lagring vid avstängning. En registrering efter omladdning.');
} finally {
  await harness.close();
  await db.close();
}

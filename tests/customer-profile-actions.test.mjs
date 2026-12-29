import assert from 'node:assert/strict';
import test from 'node:test';
import {database,U,SALE,C,CUSTOMER,legacyOffer,id} from './trade-in-offer-qa/fixtures.mjs';
import {asRole} from './crm-db/helpers.mjs';
import {createSourceLoader} from './helpers/source-loader.mjs';

test('customer edits use the active membership, compare-and-set and keep saved offers unchanged and notes private',async t=>{
  const db=await database();t.after(()=>db.close());
  await db.query("update public.customers set notes='Ring vid lunch' where id=$1",[CUSTOMER]);
  const old=await legacyOffer(db);
  class CrmError extends Error{constructor(code){super(code);this.code=code;}}
  async function actions(actor){
    const loader=await createSourceLoader({
      'next/cache':{revalidatePath(){}},
      '@/lib/crm/context':{CrmError,async requireCrmContext(){
        return {userId:actor,companyId:C,role:actor===U?'owner':'sales',db:{
          from(table){
            assert.equal(table,'customers');
            let patch;
            const filters={};
            return {
              update(fields){patch=fields;return this;},
              eq(key,value){filters[key]=value;return this;},
              select(columns){assert.equal(columns,'id,company_id,name,email,phone,address,notes,contact_version');return this;},
              async maybeSingle(){
                const data=await asRole(db,'authenticated',actor,async tx=>{
                  assert.deepEqual(Object.keys(filters),patch?['company_id','id','contact_version']:['company_id','id']);
                  const result=patch
                    ?await tx.query('update public.customers set name=$4,email=$5,phone=$6,address=$7,notes=$8 where company_id=$1 and id=$2 and contact_version=$3 returning *',
                        [...Object.values(filters),patch.name,patch.email,patch.phone,patch.address,patch.notes])
                    :await tx.query('select * from public.customers where company_id=$1 and id=$2',Object.values(filters));
                  return result.rows[0]??null;
                });
                return {data};
              },
            };
          },
        }};
      }},
    });
    return loader.load('@/lib/data/customer-profile-actions');
  }
  const owner=await actions(U),sales=await actions(SALE);
  const scope={companyId:C,userId:U,customerId:CUSTOMER};
  const initial=await owner.getCustomerProfileAction(scope);
  assert.equal(initial.profile.fields.notes,'Ring vid lunch');
  assert.equal((await sales.getCustomerProfileAction(scope)).code,'access_denied');
  const corrected={...initial.profile.fields,name:'Rättad kund',email:'ny@example.invalid',notes:'Endast internt'};
  const change={...scope,fields:corrected,expectedVersion:initial.profile.version};
  const saved=await owner.saveCustomerProfileAction(change);
  assert.equal(saved.profile.version,initial.profile.version+1);
  assert.equal((await sales.saveCustomerProfileAction({...change,userId:SALE,fields:initial.profile.fields})).code,'conflict');
  assert.deepEqual((await sales.getCustomerProfileAction({...scope,userId:SALE})).profile.fields,corrected);
  const next=await legacyOffer(db,{nonce:id(209)});
  const {rows}=await db.query('select snapshot from public.offers where id in ($1,$2) order by version',[old,next]);
  assert.equal(rows[0].snapshot.customer.name,'QA Customer');
  assert.equal(rows[1].snapshot.customer.name,'Rättad kund');
  assert.equal(rows[1].snapshot.customer.email,'ny@example.invalid');
  assert.doesNotMatch(JSON.stringify(rows),/Ring vid lunch|Endast internt/);
});

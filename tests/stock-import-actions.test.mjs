import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSourceLoader} from './helpers/source-loader.mjs';
const company='10000000-0000-4000-8000-000000000001',submission='10000000-0000-4000-8000-000000000002';
const keys=['registration_number','make','model','model_year','mileage_km','fuel','gearbox','purchase_price','asking_price','vat_scheme'];
function input(){const form=new FormData();form.set('csv',`${keys.join(';')}\nABC123;Volvo;V60;2024;20000;hybrid;automatic;125000,29;159000,09;unknown`);form.set('mapping',JSON.stringify(Object.fromEntries(keys.map((key,index)=>[key,index]))));form.set('company_id',company);form.set('submission_id',submission);return form;}
async function setup(result,lookupError=null){const calls=[],invalidated=[];const loader=await createSourceLoader({'./company-context':{getActiveCompanyContext:async()=>({company,role:'owner',db:{rpc:async(name,args)=>{calls.push({name,args});return name==='stock_import_duplicate_registrations'?{data:['ABC123'],error:lookupError}:result;}}})},'next/cache':{revalidatePath:path=>invalidated.push(path)}});return{actions:loader.load('src/lib/data/import-actions.ts'),calls,invalidated};}
test('unknown RPC failures and invalid row counts retain unavailable result without claiming rollback',async()=>{for(const result of [{data:null,error:{code:'08006',message:'Connection lost'}},{data:2,error:null}]){const h=await setup(result),r=await h.actions.importStockAction(input());assert.equal(r.ok,false);assert.equal(r.code,'unavailable');assert.doesNotMatch(r.message,/Inga bilar har sparats/);assert.deepEqual(h.invalidated,[]);}});
test('known duplicate and permission rejections are classified without claiming success',async()=>{for(const [error,code]of [[{code:'23505',message:'duplicate'},'rejected'],[{code:'42501',message:'denied'},'access_denied']]){const h=await setup({data:null,error}),r=await h.actions.importStockAction(input());assert.equal(r.ok,false);assert.equal(r.code,code);assert.deepEqual(h.invalidated,[]);}});
test('exact successful replay reaches receipt RPC despite duplicate stock and keeps request identity',async()=>{const h=await setup({data:1,error:null});const r=await h.actions.importStockAction(input());assert.equal(r.ok,true);assert.equal(r.count,1);assert.equal(h.calls[0].name,'import_stock_batch');assert.equal(h.calls[0].args.submission,submission);assert.equal(h.calls[0].args.payload[0].purchase_price_ore,12500029);assert.deepEqual(h.invalidated,['/inventory','/dashboard']);});

test('a failed optional duplicate lookup cannot block exact successful receipt recovery',async()=>{const h=await setup({data:1,error:null},{code:'08006',message:'lookup unavailable'});const r=await h.actions.importStockAction(input());assert.equal(r.ok,true);assert.equal(h.calls.length,1);assert.equal(h.calls[0].name,'import_stock_batch');assert.equal(h.calls[0].args.submission,submission);});
test('duplicate lookup failure after confirmed rejection preserves rejection and fallback issue',async()=>{const h=await setup({data:null,error:{code:'23505'}},{code:'08006'});const r=await h.actions.importStockAction(input());assert.equal(r.code,'rejected');assert.equal(r.issues.length,1);assert.deepEqual(h.calls.map(c=>c.name),['import_stock_batch','stock_import_duplicate_registrations']);});

test('review and write both reject an old auto-mapping when a competing price exists', async()=>{
 const h=await setup({data:1,error:null}), form=input();
 form.set('csv',form.get('csv').replace('vat_scheme','vat_scheme;Pris')+';10000');
 assert.equal((await h.actions.reviewStockImportAction(form)).ok,false);
 assert.equal((await h.actions.importStockAction(form)).code,'rejected');
 assert.equal(h.calls.length,0);
 form.set('mapping',JSON.stringify({...JSON.parse(form.get('mapping')),confirmed_asking_price:8}));
 assert.ok((await h.actions.importStockAction(form)).ok);
 assert.equal(h.calls[0].args.payload[0].asking_price_ore,15900009);
});

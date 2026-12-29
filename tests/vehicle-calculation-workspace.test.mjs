import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSourceLoader } from './helpers/source-loader.mjs';
const COMPANY='10000000-0000-4000-8000-000000000001', OTHER='10000000-0000-4000-8000-000000000002', USER='10000000-0000-4000-8000-000000000003';
const organization={id:COMPANY,name:'Fixture dealer',organisation_number:'1234567890'};
const membership={company_id:COMPANY,role:'owner',companies:organization};
const totals={companyId:COMPANY,activeStockCount:'900',availableStockCount:'750',purchaseValueOre:'9007199254740993',activeDealCount:'700',reservedDealCount:'510',customerCount:'800'};
const stock=Array.from({length:501},(_,index)=>({id:`20000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,company_id:COMPANY,status:'available',acquired_on:'2026-10-13',purchase_price_ore:10000,asking_price_ore:20000,vat_scheme:'unknown',vehicles:{id:`30000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,company_id:COMPANY,make:'Fixture',model:'Vehicle',registration_number:`FIX${index}`,model_year:2020,mileage_km:0,fuel:'petrol',gearbox:'automatic'}}));
async function harness({data=totals,error=null}={}) {
 const calls=[];
 const db={rpc:async(name,args)=>{calls.push({name,args});if(name==='dealer_register_page')return {data:{companyId:COMPANY,actorId:USER,role:'owner',kind:'deals',options:false,
   rows:[],totalCount:700,filteredCount:args.p_status==='draft'?190:510,counts:{all:700,draft:190,reserved:510,cancelled:0,completed:0,archived:0},nextCursor:null},error:null};
   return name==='get_dashboard_inventory'?{data:{companyId:COMPANY,actorId:USER,role:'owner',rows:stock.slice(0,5)},error:null}:{data,error};},from(table){const query={select(){assert.notEqual(table,'stock_items','SSR must use the authorized stock projection RPC');return query;},eq(key,value){assert.equal(value,COMPANY);return query;},order(){return query;},limit(){return query;},then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);}};return query;}};
 const loader=await createSourceLoader({'./company-context':{getCompanySession:async()=>({db,user:{id:USER,email:'fixture@example.test'},membership,memberships:[membership]})},
  '@/lib/crm/context':{requireCrmContext:async()=>({db,companyId:COMPANY,userId:USER,role:'owner'})},'@/lib/account-access/context':{requireApprovedAccountAccess:async()=>({userId:USER})},
  'next/dynamic':loader=>function DynamicSlot(props){return loader.toString().includes('advertising-workspace')?createElement('section',{'data-advertising-company':props.companyId,'data-advertising-role':props.role,'data-demo':String(props.demo)}):null;},
  'next/navigation':{useRouter:()=>({refresh(){},push(){}})},
  'next/link':props=>createElement('a',props,props.children), '@/lib/data/actions':{}, './stock-import':{StockImport:()=>null}, './deal-offers':{DealOffers:()=>null}, './customer-leads':{CustomerLeads:()=>null},
 });
 return {calls,loader,workspace:loader.load('./src/lib/data/workspace.ts'),DealerWorkspace:loader.load('./src/components/dealer-workspace.tsx').DealerWorkspace};
}
test('real snapshot includes typed full-company RPC totals while table samples remain capped at five',async()=>{
 const {workspace,calls}=await harness();const snapshot=await workspace.getWorkspaceSnapshot();
 assert.equal(snapshot.inventory.length,5);assert.deepEqual(snapshot.dashboardTotals,totals);
 assert.deepEqual(calls.slice(0,2),[{name:'get_dashboard_inventory',args:{p_company_id:COMPANY}},{name:'inventory_dashboard_totals',args:{p_company_id:COMPANY}}]);
 assert.deepEqual(calls.slice(2).map(call=>[call.name,call.args.p_status]),[['dealer_register_page','draft'],['dealer_register_page','reserved']]);
});
test('actual live dashboard renders authoritative counts and exact ore instead of sampled rows',async()=>{
 const {workspace,DealerWorkspace}=await harness();const snapshot=await workspace.getWorkspaceSnapshot();
 const html=renderToStaticMarkup(createElement(DealerWorkspace,{snapshot,section:'dashboard'}));
 for(const count of ['900','700','800'])assert.ok(html.includes(`<strong>${count}</strong>`));
 assert.ok(html.includes('750 tillgängliga'));assert.ok(html.includes('510 reservationer'));
 assert.ok(html.includes('90 071 992 547 409,93 kr'));assert.equal(html.includes('<strong>500</strong>'),false);
});
test('missing, wrong-company and numeric monetary RPC totals produce no sampled fallback in the live dashboard',async()=>{
 for(const config of [{error:{message:'private diagnostics'}},{data:{...totals,companyId:OTHER}},{data:{...totals,purchaseValueOre:Number.MAX_SAFE_INTEGER+1}}]){
  const {workspace,DealerWorkspace}=await harness(config);const snapshot=await workspace.getWorkspaceSnapshot();assert.equal(snapshot.dashboardTotals,undefined);
  const html=renderToStaticMarkup(createElement(DealerWorkspace,{snapshot,section:'dashboard'}));
  assert.ok(html.includes('Företagets totalsiffror kunde inte verifieras'));assert.equal((html.match(/<strong>—<\/strong>/g)??[]).length,4);
  assert.equal(html.includes('<strong>500</strong>'),false);assert.equal(html.includes('private diagnostics'),false);
 }
});
test('advertising route, actual navigation and section pass the correct company/role scope without changing company context',async()=>{
 const {workspace,DealerWorkspace,loader}=await harness();const snapshot=await workspace.getWorkspaceSnapshot();
 const routing=loader.load('./src/lib/routing.mjs');assert.ok(routing.WORKSPACE_SECTIONS.includes('advertising'));
 assert.equal(routing.domainRedirect('trafexa.com','/advertising'),'https://app.trafexa.com/advertising');
 const html=renderToStaticMarkup(createElement(DealerWorkspace,{snapshot,section:'advertising'}));
 assert.ok(html.includes('href="/advertising"'));assert.ok(html.includes(`data-advertising-company="${COMPANY}"`));assert.ok(html.includes('data-advertising-role="owner"'));assert.ok(html.includes('data-demo="false"'));
});

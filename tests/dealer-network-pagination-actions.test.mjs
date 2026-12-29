import{test}from'node:test';import assert from'node:assert/strict';import{createSourceLoader}from'./helpers/source-loader.mjs';
const C='aa171700-0000-4000-8000-000000000001',U='aa171700-0000-4000-8000-000000000002',X='aa171700-0000-4000-8000-000000000003';
async function fixture({role='owner',response={},afterActor=U}={}){let contexts=0;const calls=[];const data={companyId:C,actorId:U,role,kind:'own',inquiryId:null,own:[],threads:[],messages:[],hasMore:false,...response};
 const db={rpc(name,args){calls.push({name,args});return{abortSignal:async()=>({data,error:null})};}};
 const loader=await createSourceLoader({'../crm/context':{requireCrmContext:async()=>({db,companyId:C,userId:++contexts>1?afterActor:U,role})},'../account-access/context':{requireApprovedAccountAccess:async()=>({userId:contexts>1?afterActor:U})}});return{actions:loader.load('src/lib/dealer-network/actions.ts'),calls};}
test('paged network actions derive actual actor and preserve the exact scoped cursor through fresh readback',async()=>{const f=await fixture();assert.equal((await f.actions.getDealerNetworkMoreAction(C,'own',X)).ok,true);assert.deepEqual(f.calls,[{name:'dealer_network_more',args:{p_company_id:C,p_kind:'own',p_after_id:X,p_inquiry_id:null}}]);});
test('paged network actions refuse read-only private collections, foreign response actor and changed fresh session',async()=>{for(const options of[{role:'finance'},{response:{actorId:X}},{afterActor:X}]){const f=await fixture(options);assert.equal((await f.actions.getDealerNetworkMoreAction(C,'own',X)).ok,false);if(options.role)assert.equal(f.calls.length,0);}});
test('paged network actions reject malformed cursors and wrong collection/thread combinations before IO',async()=>{for(const args of[[C,'own','invalid'],[C,'messages',X,null],[C,'threads',X,X]]){const f=await fixture();assert.equal((await f.actions.getDealerNetworkMoreAction(...args)).code,'22023');assert.equal(f.calls.length,0);}});
test('conversation pagination passes displayed ids through to the activity query',async()=>{
 const f=await fixture({response:{kind:'threads'}});
 assert.equal((await f.actions.getDealerNetworkMoreAction(C,'threads',X,null,[U,X])).ok,true);
 assert.deepEqual(f.calls[0].args.p_seen_ids,[U,X]);
 assert.equal((await f.actions.getDealerNetworkMoreAction(C,'threads',X,null,[U])).code,'22023');
});

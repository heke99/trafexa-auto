import{before,after,test}from'node:test';import assert from'node:assert/strict';import{mkdtemp,writeFile,readFile,mkdir,rm}from'node:fs/promises';import{tmpdir}from'node:os';import{resolve}from'node:path';import{createRequire}from'node:module';import{fileURLToPath}from'node:url';
const require=createRequire(import.meta.url),{chromium,expect}=require('@playwright/test'),Chromium=require('@sparticuz/chromium').default,{webpack}=require('next/dist/compiled/webpack/webpack');const repo=fileURLToPath(new URL('../',import.meta.url));let directory,browser,bundle;
const id=n=>`10000000-0000-4000-8000-${String(n).padStart(12,'0')}`,companyId=id(1),actorUserId=id(2),vehicle={make:'Volvo',model:'V60',year:2022,mileageKm:80000,fuel:'petrol',gearbox:'automatic',priceOre:'25000000',currency:'SEK',seller:'Andra bilfirman'};
before(async()=>{directory=await mkdtemp(resolve(tmpdir(),'trafexa-network-ui-'));bundle=resolve(directory,'fixture.js');await writeFile(resolve(directory,'entry.js'),`import React from '${repo}node_modules/react/index.js';import {createRoot} from '${repo}node_modules/react-dom/client.js';import{DealerNetwork}from'${repo}src/components/dealer-network.tsx';const root=createRoot(document.getElementById('root'));window.mountNetwork=props=>root.render(React.createElement(DealerNetwork,props));`);await writeFile(resolve(directory,'actions.js'),`export const getDealerNetworkAction=(...args)=>window.fixture.read(...args);export const getDealerNetworkMoreAction=(...args)=>window.fixture.more(...args);export const mutateDealerNetworkAction=(...args)=>window.fixture.write(...args);`);await writeFile(resolve(directory,'style.js'),'export default {network:"network"};');const compiler=webpack({mode:'development',target:'web',devtool:false,context:repo,entry:resolve(directory,'entry.js'),output:{path:directory,filename:'fixture.js'},resolve:{extensions:['.tsx','.ts','.js'],alias:{'@/lib/dealer-network/actions$':resolve(directory,'actions.js'),'./dealer-network.module.css$':resolve(directory,'style.js'),'@':resolve(repo,'src')},modules:[resolve(repo,'node_modules'),'node_modules']},module:{rules:[{test:/\.tsx?$/,use:resolve(repo,'tests/helpers/contract-ui/swc-loader.cjs')}]}});await new Promise((done,reject)=>compiler.run((error,stats)=>compiler.close(()=>error||stats.hasErrors()?reject(error||Error(stats.toString({all:false,errors:true}))):done())));browser=await chromium.launch({executablePath:await Chromium.executablePath(),args:Chromium.args.filter(x=>x!=='--single-process'),headless:true});});after(async()=>{await browser?.close();if(directory)await rm(directory,{recursive:true,force:true});});
async function setup(role='owner',demo=false,width=390){const p=await browser.newPage({viewport:{width,height:1100}});await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<div id="root"></div>'}));await p.goto('https://network.fixture.invalid');await p.addStyleTag({content:await readFile(resolve(repo,'src/app/globals.css'),'utf8')});await p.addStyleTag({content:await readFile(resolve(repo,'src/components/dealer-network.module.css'),'utf8')});await p.evaluate(({companyId,actorUserId,role,vehicle,id})=>{let serial=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>`20000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`});window.fixture={calls:[],fail:false,read:async(...args)=>{window.fixture.calls.push({kind:'read',args});return{ok:true,data:{companyId,actorId:actorUserId,role,items:[{id,version:1,vehicle}],own:['owner','admin'].includes(role)?[{stockId:id,title:'Vår Volvo',registration:'ABC123',status:'available',listingId:null,version:0,published:false,live:false,source:vehicle}]:[],threads:[],hasMore:false}}},write:async(...args)=>{window.fixture.calls.push({kind:'write',args});return window.fixture.fail?{ok:false,code:'unavailable',error:'Resultatet kunde inte bekräftas.'}:{ok:true,data:{id}}}};},{companyId,actorUserId,role,vehicle,id:id(4)});await p.addScriptTag({path:bundle});await p.evaluate(props=>window.mountNetwork(props),{companyId,actorUserId,role,demo});return p;}
for(const role of['owner','admin','sales','finance','viewer'])test(`network ${role}: scoped actions follow role`,async()=>{const p=await setup(role);try{await expect(p.getByText('Volvo V60 · 2022',{exact:true})).toBeVisible();await expect(p.getByRole('button',{name:'Granska publicering'})).toHaveCount(['owner','admin'].includes(role)?1:0);await expect(p.getByRole('button',{name:'Visa intresse'})).toHaveCount(['owner','admin','sales'].includes(role)?1:0);assert.equal(await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write').length),0);}finally{await p.close();}});
test('network publishes only after reviewing fields and explicit opt-in',async()=>{const p=await setup();try{await p.getByRole('button',{name:'Granska publicering'}).click();await expect(p.getByRole('button',{name:'Publicera i nätverket'})).toBeDisabled();await p.getByRole('checkbox').check();await p.getByRole('button',{name:'Publicera i nätverket'}).click();await expect(p.getByRole('status')).toHaveText('Ändringen är sparad.');const calls=await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write'));assert.equal(calls.length,1);assert.equal(calls[0].args[2].consent,true);assert.equal(calls[0].args[2].action,'publish');assert.deepEqual(calls[0].args[2].source,vehicle);}finally{await p.close();}});
test('network uncertain interest retains exact live retry without persisting private message content',async()=>{const p=await setup('sales');try{await p.evaluate(()=>window.fixture.fail=true);await p.getByRole('button',{name:'Visa intresse'}).click();await p.getByRole('textbox',{name:'Meddelande'}).fill('Privat meddelande och personuppgifter');await p.getByRole('checkbox').check();await p.getByRole('button',{name:'Skicka intresseanmälan'}).click();await expect(p.getByRole('button',{name:'Återförsök samma begäran'})).toBeVisible();const first=await p.evaluate(()=>window.fixture.calls.find(c=>c.kind==='write').args);assert.equal(await p.evaluate(()=>sessionStorage.length),0);await p.evaluate(()=>window.fixture.fail=false);await p.getByRole('button',{name:'Återförsök samma begäran'}).click();await expect(p.getByRole('status')).toHaveText('Ändringen är sparad.');const writes=await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write'));assert.equal(writes.length,2);assert.deepEqual(writes[1].args,first);assert.equal(await p.evaluate(()=>sessionStorage.length),0);}finally{await p.close();}});
test('network removes legacy pending payloads and never restores another mounted session request',async()=>{const p=await setup('sales');try{await p.evaluate(()=>{sessionStorage.setItem('trafexa-network-pending:legacy-company:legacy-actor',JSON.stringify({id:'legacy',payload:{message:'Legacy private message'}}));sessionStorage.setItem('unrelated-setting','keep');});await p.evaluate(props=>window.mountNetwork({...props,role:'sales',demo:true}),{companyId,actorUserId});await expect(p.getByText('Demoläget skickar inga intresseanmälningar.')).toBeVisible();await p.evaluate(props=>window.mountNetwork({...props,role:'sales',demo:false}),{companyId,actorUserId});await expect(p.getByText('Volvo V60 · 2022',{exact:true})).toBeVisible();assert.deepEqual(await p.evaluate(()=>Object.keys(sessionStorage)),['unrelated-setting']);await expect(p.getByRole('button',{name:'Återförsök samma begäran'})).toHaveCount(0);assert.equal(await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write').length),0);}finally{await p.close();}});
test('network demo sends no reads or messages',async()=>{const p=await setup('owner',true);try{await expect(p.getByText('Demoläget skickar inga intresseanmälningar.')).toBeVisible();assert.deepEqual(await p.evaluate(()=>window.fixture.calls),[]);}finally{await p.close();}});

for(const width of[320,1280])test(`network actual styles fit ${width}px and retain explicit publication review`,async()=>{const p=await setup('owner',false,width);try{await p.getByRole('button',{name:'Granska publicering'}).click();await expect(p.getByRole('heading',{name:'Publicera Vår Volvo'})).toBeVisible();if(process.env.TRAFEXA_NETWORK_SCREENSHOTS){await mkdir(process.env.TRAFEXA_NETWORK_SCREENSHOTS,{recursive:true});await p.screenshot({path:resolve(process.env.TRAFEXA_NETWORK_SCREENSHOTS,`network-${width}.png`),fullPage:true});}assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),JSON.stringify(await p.evaluate(()=>Array.from(document.querySelectorAll('*')).filter(e=>e.getBoundingClientRect().right>innerWidth).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right})))));}finally{await p.close();}});

test('network pages own cars, conversations and older messages using visible controls and scoped cursors',async()=>{
 const p=await setup();try{await p.evaluate(({companyId,actorUserId,vehicle,id})=>{const original=window.fixture.read;window.fixture.read=async(...args)=>{const response=await original(...args);response.data.hasMoreOwn=true;response.data.hasMoreThreads=true;response.data.threads=[{id,title:'Första samtalet',counterparty:'Bilfirman',senderEmail:'person@example.invalid',direction:'received',hasOlderMessages:true,messages:[{id,own:false,text:'Nyare meddelande',createdAt:'2026-11-17T12:00:00Z'}]}];return response;};window.fixture.more=async(company,kind,after,inquiryId)=>{window.fixture.calls.push({kind:'more',args:[company,kind,after,inquiryId]});return{ok:true,data:{companyId,actorId:actorUserId,role:'owner',kind,inquiryId,own:kind==='own'?[{stockId:'10000000-0000-4000-8000-000000000098',title:'Nästa bil',registration:'NEXT12',status:'available',listingId:null,version:0,published:false,live:false,source:vehicle}]:[],threads:kind==='threads'?[{id:'10000000-0000-4000-8000-000000000099',title:'Äldre samtalet',counterparty:'Firma',senderEmail:'person@example.invalid',direction:'received',hasOlderMessages:false,messages:[]}]:[],messages:kind==='messages'?[{id:'10000000-0000-4000-8000-000000000097',own:false,text:'Äldsta meddelandet',createdAt:'2026-11-16T12:00:00Z'}]:[],hasMore:false}};};},{companyId,actorUserId,vehicle,id:id(4)});
  await p.getByRole('button',{name:'Uppdatera',exact:true}).click();await p.getByRole('button',{name:'Läs in fler av våra bilar'}).click();await expect(p.getByText('Nästa bil · NEXT12',{exact:true})).toBeVisible();await expect(p.getByRole('button',{name:'Läs in fler av våra bilar'})).toHaveCount(0);
  await p.getByRole('button',{name:'Visa äldre meddelanden'}).click();await expect(p.getByText('Äldsta meddelandet',{exact:false})).toBeVisible();await p.getByRole('button',{name:'Läs in fler samtal'}).click();await expect(p.getByRole('heading',{name:'Äldre samtalet · Firma'})).toBeVisible();const calls=await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='more'));assert.deepEqual(calls.map(c=>c.args),[[companyId,'own',id(4),null],[companyId,'messages',id(4),id(4)],[companyId,'threads',id(4),null]]);
 }finally{await p.close();}
});

test('search, navigation and new version require a new recipient and consent', async()=>{
 const p=await setup('sales');
 try{
  const open=async()=>{await p.getByRole('button',{name:'Visa intresse'}).click();await p.getByLabel('Meddelande',{exact:true}).fill('Vill veta mer');await p.getByRole('checkbox').check()};
  await open();
  await p.evaluate(newId=>{
   const read=window.fixture.read;
   window.fixture.version=1;
   window.fixture.read=async(...args)=>{
    const result=await read(...args);
    const item=result.data.items[0];
    result.data.hasMore=!args[2];
    if(!args[2]) result.data.items=[{id:newId,vehicle:{...item.vehicle,seller:'Firma B'},version:window.fixture.version}];
    return result;
   }
  },id(5));
  const send=p.getByRole('button',{name:'Skicka intresseanmälan'});
  await p.getByLabel(/Sök märke/).fill('Firma B');
  await p.getByRole('button',{name:'Sök'}).click();
  await expect(send).toHaveCount(0);
  await open();
  await p.evaluate(()=>window.fixture.version++);
  await p.getByRole('button',{name:'Uppdatera'}).click();
  await expect(send).toHaveCount(0);
  await open();
  await p.getByRole('button',{name:'Nästa'}).click();
  await expect(send).toHaveCount(0);
  await p.getByRole('button',{name:'Föregående'}).click();
  await p.getByRole('button',{name:'Visa intresse'}).click();
  const form=p.locator('form').filter({has:send});
  for(const s of ['Firma B',id(5),'250 000'])await expect(form).toContainText(s);
  await expect(send).toBeDisabled();
  await p.getByLabel('Meddelande',{exact:true}).fill('Till B');
  await p.getByRole('checkbox').check();
  await send.click();
  await expect(p.getByRole('status')).toContainText('sparad');
  assert.deepEqual(await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write').map(c=>c.args[2])),[{action:'inquire',listingId:id(5),version:2,consent:true,message:'Till B'}]);
 }finally{await p.close()}
});

test('retry clears only the acknowledged reply and preserves other drafts',async()=>{
 const p=await setup('sales');
 try{
  await p.getByRole('button',{name:'Visa intresse'}).waitFor();
  await p.evaluate(ids=>{
   const read=window.fixture.read;
   window.fixture.fail=true;
   window.fixture.read=async(...args)=>{
    const result=await read(...args);
    result.data.threads=ids.map((id,i)=>({id,title:'Bil '+i,counterparty:'Firma',senderEmail:'a@example.test',direction:'received',messages:[],hasOlderMessages:false}));
    return result;
   }
  },[id(12),id(13)]);
  await p.getByRole('button',{name:'Uppdatera'}).click();
  const first=p.getByLabel('Svara om Bil 0'),other=p.getByLabel('Svara om Bil 1'),send=p.getByRole('button',{name:'Skicka svar'}).first();
  await other.fill('Ett annat utkast');
  await first.fill('Mitt svar');
  await send.click();
  const retry=p.getByRole('button',{name:'Återförsök samma begäran'});
  await expect(retry).toBeVisible();
  await expect(first).toHaveValue('Mitt svar');
  await p.evaluate(()=>window.fixture.fail=false);
  await retry.click();
  await expect(first).toHaveValue('');
  await expect(other).toHaveValue('Ett annat utkast');
  await expect(send).toBeDisabled();
  await first.fill('   ');
  await expect(send).toBeDisabled();
  const writes=await p.evaluate(()=>window.fixture.calls.filter(c=>c.kind==='write'));
  assert.equal(writes.length,2);
  assert.deepEqual(writes[1].args,writes[0].args);
  await other.locator('xpath=ancestor::form').getByRole('button').click();
  await expect(other).toHaveValue('');
 }finally{await p.close()}
});

test('listing conflict invalidates the consent even when the seller changes during submission',async()=>{
 const p=await setup('sales');
 try{
  await p.getByRole('button',{name:'Visa intresse'}).click();
  await p.getByLabel('Meddelande',{exact:true}).fill('Meddelande');
  await p.getByRole('checkbox').check();
  await p.evaluate(()=>{window.fixture.write=async()=>({ok:false,code:'40001',error:'Annonsen har ändrats'})});
  await p.getByRole('button',{name:'Skicka intresseanmälan'}).click();
  await expect(p.getByRole('alert')).toContainText('Annonsen har ändrats');
  await expect(p.getByRole('checkbox')).toHaveCount(0);
  await p.getByRole('button',{name:'Uppdatera'}).click();
  await p.getByRole('button',{name:'Visa intresse'}).click();
  await expect(p.getByRole('checkbox')).not.toBeChecked();
 }finally{await p.close()}
});

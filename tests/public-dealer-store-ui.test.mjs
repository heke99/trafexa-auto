import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium: playwright, expect } = require('@playwright/test');
const Chromium = require('@sparticuz/chromium').default;
const { webpack } = require('next/dist/compiled/webpack/webpack');
const repo = fileURLToPath(new URL('../', import.meta.url));
const helpers = resolve(repo, 'tests/helpers/public-dealer-store-ui');
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const COMPANY=id(1), ACTOR=id(2), LISTING=id(3);
const fields=()=>({displayName:'Bilfirman',addressLine1:'Storgatan 1',addressLine2:null,postalCode:'12345',city:'Stockholm',countryCode:'SE',publicEmail:'butik@example.com',publicPhone:'0701234567',websiteUrl:'https://example.com/',logoUrl:'https://example.com/logo.png',description:'Utvalda bilar.\nVälkommen!',openingHoursText:'Vardagar 09–18'});
const profile=()=>({companyId:COMPANY,actorId:ACTOR,role:'owner',legalName:'Bilfirman AB',organisationNumber:'5568554884',identityValid:true,profile:{id:id(4),companyId:COMPANY,version:3,fields:fields(),createdAt:'2026-10-15T12:00:00Z',actorLabel:'Du'},source:null,sourceSha256:'a'.repeat(64),canExport:true,reason:null,exports:[]});
const listing=(n=3,status='ready')=>({id:id(n),companyId:COMPANY,stockId:id(n+100),version:5,status,snapshot:{title:`Volvo ${n}`,description:'Välskött bil',priceGrossOre:'12345678',make:'Volvo',model:'V60',year:2022,mileageKm:30000,fuel:'petrol',transmission:'automatic',photos:[{id:id(20),version:1,status:'active',contentType:'image/jpeg',sizeBytes:1000,createdAt:'2026-10-15T12:00:00Z'}],includeRegistrationNumber:false,registrationNumber:null},createdAt:'2026-10-15T12:00:00Z',updatedAt:'2026-10-15T12:00:00Z'});
const state=()=>({companyId:COMPANY,actorUserId:ACTOR,actorRole:'owner',store:null});
const store=()=>({slug:'bilfirman',version:2,status:'published',profileVersion:2,publishedAt:'2026-10-15T12:00:00Z',updatedAt:'2026-10-15T12:00:00Z',selectedListings:[{listingId:LISTING,version:4}]});
const ads=()=>({companyId:COMPANY,actorUserId:ACTOR,actorRole:'owner',listings:[listing(),listing(6,'draft')],jobs:[],channels:[],nextPageKey:null,nextJobsPageKey:null});
let browser, directory, bundle, styles;

before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), 'trafexa-team-ui-'));
  bundle = resolve(directory, 'fixture.js');
  styles = await readFile(resolve(repo, 'src/app/globals.css'), 'utf8');
  const config = {
    plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
    mode: 'development', target: 'web', devtool: false, context: repo,
    entry: resolve(helpers, 'entry.js'), output: { path: directory, filename: 'fixture.js' },
    resolve: { extensions: ['.tsx', '.ts', '.js'], alias: { '@/lib/public-dealer-store/actions': resolve(helpers, 'actions.js'), '@/lib/data/company-store-profile-actions': resolve(helpers, 'actions.js'), '@/lib/advertising/actions': resolve(helpers, 'actions.js'), '@': resolve(repo, 'src') } },
    module: { rules: [{ test: /\.tsx?$/, use: resolve(helpers, 'swc-loader.cjs') }] },
  };
  await new Promise((resolveBuild, reject) => {
    const compiler = webpack(config);
    compiler.run((error, stats) => compiler.close(() => {
      if (error || stats.hasErrors()) reject(error ?? new Error(stats.toString({ all: false, errors: true })));
      else resolveBuild();
    }));
  });
  browser = await playwright.launch({ executablePath: await Chromium.executablePath(), args: Chromium.args.filter(argument => argument !== '--single-process'), headless: true });
});
after(async () => { await browser?.close(); if (directory) await rm(directory, { recursive: true, force: true }); });

async function setup(manager=state(),overrides={},props={}){const p=await browser.newPage();await p.route('**/*',r=>r.abort());await p.setContent(`<style>${styles}</style><div class="wrap" id="root"></div>`);await p.evaluate(({manager,profile,ads,overrides})=>{let n=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>`20000000-0000-4000-8000-${String(++n).padStart(12,'0')}`});window.fixture={manager,profile,ads,getCalls:[],profileCalls:[],adsCalls:[],publishCalls:[],unpublishCalls:[],getResponses:[],profileResponses:[],adsResponses:[],publishResponses:[],unpublishResponses:[],...overrides};},{manager,profile:profile(),ads:ads(),overrides});await p.addScriptTag({path:bundle});await p.evaluate(props=>window.mountPublicStore(props),{companyId:COMPANY,userId:ACTOR,role:'owner',...props});return p;}
async function open(p){await p.getByRole('button',{name:'Hantera publik butik'}).click();await expect(p.getByText('Verifierar butiksunderlaget…')).toHaveCount(0);}
async function review(p,select=true){await p.getByLabel('Butikens adressnamn').fill('bilfirman');if(select)await p.getByRole('checkbox',{name:/Volvo 3/}).check();await p.getByRole('button',{name:'Granska publicering'}).click();}
async function confirm(p){await p.getByRole('checkbox',{name:/Jag har granskat exakt/}).check();await p.getByRole('button',{name:'Publicera butiken på Trafexa',exact:true}).click();}
test('closed settings performs no reads; open composes exact profile and ready ads without mutation',async()=>{const p=await setup();try{assert.equal(await p.evaluate(()=>window.fixture.getCalls.length),0);await open(p);assert.equal(await p.evaluate(()=>window.fixture.profileCalls.length),1);await expect(p.getByRole('checkbox',{name:/Volvo 3/})).not.toBeChecked();await expect(p.getByRole('checkbox',{name:/Volvo 6/})).toHaveCount(0);assert.equal(await p.evaluate(()=>window.fixture.publishCalls.length),0);}finally{await p.close();}});
test('publish explicit exact review, unchecked consent, stable nonce retry and fresh current status',async()=>{const published={...state(),store:store()};const p=await setup(state(),{publishResponses:[{throw:true}],getResponses:[{ok:true,...state()},{ok:true,...published}]});try{await open(p);await review(p);await expect(p.getByRole('heading',{name:'Bekräfta publik butik'})).toBeFocused();await expect(p.getByRole('button',{name:'Publicera butiken på Trafexa',exact:true})).toBeDisabled();await expect(p.getByText('butik@example.com',{exact:true})).toBeVisible();await confirm(p);await expect(p.getByRole('alert')).toContainText('okänt');await p.getByRole('button',{name:'Publicera butiken på Trafexa',exact:true}).click();await expect(p.getByRole('link',{name:'Öppna den publika butiken'})).toHaveAttribute('href','/handlare/bilfirman');const f=await p.evaluate(()=>window.fixture);assert.deepEqual(f.publishCalls[0],f.publishCalls[1]);assert.deepEqual(f.publishCalls[0].listings,[{listingId:LISTING,version:5}]);assert.equal(f.publishCalls[0].profileVersion,3);assert.equal(f.publishCalls[0].expectedVersion,0);}finally{await p.close();}});
test('store may publish without ads, including explicit empty selection',async()=>{const p=await setup();try{await open(p);await review(p,false);await confirm(p);assert.deepEqual(await p.evaluate(()=>window.fixture.publishCalls[0].listings),[]);}finally{await p.close();}});
test('existing slug immutable; republish selects ads explicitly rather than carrying hidden prior versions',async()=>{const p=await setup({...state(),store:store()});try{await open(p);await expect(p.getByLabel('Butikens adressnamn')).toBeDisabled();await expect(p.getByRole('checkbox',{name:/Volvo 3/})).not.toBeChecked();await p.getByRole('button',{name:'Granska publicering'}).click();await confirm(p);const input=await p.evaluate(()=>window.fixture.publishCalls[0]);assert.equal(input.expectedVersion,2);assert.deepEqual(input.listings,[]);}finally{await p.close();}});
test('unpublish separately reviews visibility removal and rereads current state after historical receipt',async()=>{const initial={...state(),store:store()},unpublished={...state(),store:{...store(),status:'unpublished',version:3}};const p=await setup(initial,{getResponses:[{ok:true,...initial},{ok:true,...unpublished}]});try{await open(p);await p.getByRole('button',{name:'Granska avpublicering'}).click();await expect(p.getByRole('button',{name:'Avpublicera butiken',exact:true})).toBeDisabled();await p.getByRole('checkbox',{name:/vill avpublicera/}).check();await p.getByRole('button',{name:'Avpublicera butiken',exact:true}).click();await expect(p.getByText('Aktuell status:')).toContainText('Avpublicerad');await expect(p.getByRole('link',{name:'Öppna den publika butiken'})).toHaveCount(0);assert.equal(await p.evaluate(()=>window.fixture.unpublishCalls[0].expectedVersion),2);}finally{await p.close();}});
test('invalid or reserved slug cannot enter review',async()=>{const p=await setup();try{await open(p);for(const slug of ['ab','Bad-Store','-bad','bad-','admin','trafexa','a/b']){await p.getByLabel('Butikens adressnamn').fill(slug);await expect(p.getByRole('button',{name:'Granska publicering'})).toBeDisabled();}}finally{await p.close();}});
test('pagination reads bounded cursor and includes only selected exact ready versions',async()=>{const initial={...ads(),nextPageKey:LISTING},next={...ads(),listings:[listing(8)],nextPageKey:null};const p=await setup(state(),{adsResponses:[{ok:true,...initial},{ok:true,...next}]});try{await open(p);await p.getByRole('button',{name:'Läs in fler annonser'}).click();await p.getByRole('checkbox',{name:/Volvo 8/}).check();await p.getByLabel('Butikens adressnamn').fill('bilfirman');await p.getByRole('button',{name:'Granska publicering'}).click();await confirm(p);const f=await p.evaluate(()=>window.fixture);assert.equal(f.adsCalls[1].pageKey,LISTING);assert.deepEqual(f.publishCalls[0].listings,[{listingId:id(8),version:5}]);}finally{await p.close();}});
test('conflict discards reviewed source and requires fresh reading before publish',async()=>{const p=await setup(state(),{publishResponses:[{ok:false,code:'conflict',message:'Profilen har ändrats.'}]});try{await open(p);await review(p);await confirm(p);await expect(p.getByRole('alert')).toContainText('ändrats');await expect(p.getByRole('checkbox')).toHaveCount(0);await p.getByRole('button',{name:'Uppdatera butiksunderlag'}).click();await expect(p.getByRole('checkbox',{name:/Volvo 3/})).not.toBeChecked();}finally{await p.close();}});
test('fresh denial after receipt clears private profile and never claims current publication',async()=>{const p=await setup(state(),{getResponses:[{ok:true,...state()},{ok:false,code:'access_denied',message:'Åtkomst återkallad.'}]});try{await open(p);await review(p);await confirm(p);await expect(p.getByRole('alert')).toContainText('återkallad');await expect(p.getByText('butik@example.com',{exact:true})).toHaveCount(0);await expect(p.getByRole('link',{name:'Öppna den publika butiken'})).toHaveCount(0);}finally{await p.close();}});
test('late previous-company response cannot populate new actor or role scope',async()=>{const p=await setup(state(),{getResponses:[{defer:true}]});try{await p.getByRole('button',{name:'Hantera publik butik'}).click();await p.evaluate(({companyId,userId})=>window.mountPublicStore({companyId,userId,role:'viewer'}),{companyId:id(99),userId:id(100)});await p.evaluate(s=>window.fixture.resolve({ok:true,...s}),state());await expect(p.getByRole('checkbox')).toHaveCount(0);assert.equal(await p.evaluate(()=>window.fixture.publishCalls.length),0);}finally{await p.close();}});
test('demo and forbidden roles make zero public manager/profile/advertising calls',async()=>{for(const props of [{demo:true},{role:'finance'},{role:'sales'},{role:'viewer'}]){const p=await setup(state(),{},props);try{assert.equal(await p.evaluate(()=>window.fixture.getCalls.length+window.fixture.profileCalls.length+window.fixture.adsCalls.length),0);await expect(p.getByRole('button',{name:'Hantera publik butik'})).toHaveCount(0);}finally{await p.close();}}});
test('mobile exact review fits and untrusted profile text does not become HTML or remote images',async()=>{const details=profile();details.profile.fields.displayName='<img src=x onerror=alert(1)>';const p=await setup(state(),{profile:details});try{await p.setViewportSize({width:390,height:844});await open(p);await review(p);await expect(p.getByRole('heading',{name:details.profile.fields.displayName,exact:true})).toBeVisible();assert.deepEqual(await p.locator('img').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('src'))),['/api/vehicle-photos/'+id(20)]);await expect(p.getByText('Annonsreferens '+LISTING,{exact:true})).toBeVisible();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=390));await expect(p.getByRole('checkbox')).not.toBeChecked();}finally{await p.close();}});
test('actual public server page awaits Next params and renders only shop facts and local public media',async()=>{
 const {createSourceLoader}=await import('./helpers/source-loader.mjs');const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');
 const selected=listing();const dto={slug:'bilfirman',version:2,publishedAt:'2026-10-15T12:00:00Z',shop:{...fields(),displayName:'Butik <script>alert(1)</script>',legalName:'Bilfirman AB',organisationNumber:'5568554884'},listings:[{...selected.snapshot,id:LISTING,version:5,priceOre:'12345678',currency:'SEK',photos:[{id:id(20)}],internalNotes:'NEVER_RENDER_INTERNAL',vin:'NEVER_RENDER_VIN'}]};let calls=[];
 const loader=await createSourceLoader({'@/lib/public-dealer-store/public':{loadPublicDealerStore:async slug=>{calls.push(slug);return dto;}},'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/navigation':{notFound:()=>{throw Error('NOT_FOUND');}},'./store.module.css':{__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})}});
 dto.listings.push({...dto.listings[0],id:id(58)});
 const source=loader.load('src/app/handlare/[slug]/page.tsx');const html=renderToStaticMarkup(await source.default({params:Promise.resolve({slug:'bilfirman'})}));
 const links=[...html.matchAll(/href="mailto:([^"]+\?subject=[^"]+)"/g)].map(match=>decodeURIComponent(match[1]));
 assert.deepEqual(links,[LISTING,id(58)].map(ref=>dto.shop.publicEmail+'?subject=Förfrågan om '+selected.snapshot.title+' · Annons '+ref));
 assert.deepEqual(calls,['bilfirman']);assert.match(html,/Butik &lt;script&gt;/);assert.match(html,/123\s*456,78 kr/);assert.match(html,new RegExp(`/api/public-stores/bilfirman/photos/${id(20)}`));assert.doesNotMatch(html,/NEVER_RENDER|\/api\/vehicle-photos|https:\/\/example.com\/logo.png/);assert.match(html,/Organisationsnummer 5568554884/);assert.equal(source.dynamic,'force-dynamic');assert.equal(source.fetchCache,'force-no-store');assert.equal(source.revalidate,0);
});
test('actual public page returns notFound for absent store and propagates unavailable rather than showing cached content',async()=>{
 const {createSourceLoader}=await import('./helpers/source-loader.mjs');let failed=false;const loader=await createSourceLoader({'@/lib/public-dealer-store/public':{loadPublicDealerStore:async()=>{if(failed)throw Error('UNAVAILABLE');return null;}},'next/link':{__esModule:true,default:()=>null},'next/navigation':{notFound:()=>{throw Error('NOT_FOUND');}},'./store.module.css':{__esModule:true,default:{}}});const source=loader.load('src/app/handlare/[slug]/page.tsx');await assert.rejects(()=>source.default({params:Promise.resolve({slug:'missing'})}),/NOT_FOUND/);failed=true;await assert.rejects(()=>source.default({params:Promise.resolve({slug:'missing'})}),/UNAVAILABLE/);
});
test('actual public storefront layout remains usable at 390px with long contact and listing text',async()=>{
 const {createSourceLoader}=await import('./helpers/source-loader.mjs');const React=require('react');const {renderToStaticMarkup}=require('react-dom/server');const selected=listing();
 const dto={slug:'bilfirman',version:2,publishedAt:'2026-10-15T12:00:00Z',shop:{...fields(),displayName:'Bilfirman med ett långt namn',legalName:'Bilfirman AB',organisationNumber:'5568554884',publicEmail:'mycketlangtoffentligtbutiksnamn@example.com'},listings:[{...selected.snapshot,id:LISTING,version:5,priceOre:'12345678',currency:'SEK',photos:[{id:id(20)}]}]};
 const loader=await createSourceLoader({'@/lib/public-dealer-store/public':{loadPublicDealerStore:async()=>dto},'next/link':{__esModule:true,default:({children,...props})=>React.createElement('a',props,children)},'next/navigation':{notFound:()=>{throw Error('NOT_FOUND');}},'./store.module.css':{__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})}});
 const html=renderToStaticMarkup(await loader.load('src/app/handlare/[slug]/page.tsx').default({params:Promise.resolve({slug:'bilfirman'})}));const css=await readFile(resolve(repo,'src/app/handlare/[slug]/store.module.css'),'utf8');const p=await browser.newPage({viewport:{width:390,height:844}});
 try{await p.route('**/*',r=>r.abort());await p.setContent(`<style>${styles}\n${css}</style>${html}`);await expect(p.getByRole('heading',{name:dto.shop.displayName,exact:true})).toBeVisible();await expect(p.getByRole('link',{name:'Kontakta handlaren om bilen'})).toHaveAttribute('href',/^mailto:/);await p.getByText('Kopiera e-post och ämnesrad').click();await expect(p.getByLabel('Ämnesrad')).toHaveValue(new RegExp(LISTING));await expect(p.getByLabel('E-post',{exact:true})).toHaveValue(dto.shop.publicEmail);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=390));assert.equal(await p.locator('img').getAttribute('src'),`/api/public-stores/bilfirman/photos/${id(20)}`);}finally{await p.close();}
});
test('verified published store can be withdrawn during profile or advertising outage; new publication stays blocked',async()=>{
 for(const dependency of ['profile','ads']){
 const initial={...state(),store:store()},unpublished={...state(),store:{...store(),status:'unpublished',version:3}};
 const p=await setup(initial,{getResponses:[{ok:true,...initial},{ok:true,...unpublished}],[`${dependency}Responses`]:[{throw:true},{ok:false,code:'unavailable',message:'Tillfälligt fel.'}]});
 try{await open(p);await expect(p.getByRole('alert')).toContainText('Ny publicering är spärrad');await expect(p.getByRole('button',{name:'Granska publicering',exact:true})).toHaveCount(0);await p.getByRole('button',{name:'Granska avpublicering'}).click();await p.getByRole('checkbox',{name:/vill avpublicera/}).check();await p.getByRole('button',{name:'Avpublicera butiken',exact:true}).click();await expect(p.getByText('Aktuell status:')).toContainText('Avpublicerad');assert.equal(await p.evaluate(()=>window.fixture.unpublishCalls.length),1);assert.equal(await p.evaluate(()=>window.fixture.publishCalls.length),0);}finally{await p.close();}
 }
});

test('pending and unknown public-store mutation protects parent and same reviewed publication',async()=>{
 const p=await setup(state(),{publishResponses:[{defer:true}]});try{
  await open(p);await review(p);await confirm(p);await p.waitForFunction(()=>typeof window.fixture.resolve==='function');
  assert.equal(await p.evaluate(()=>window.fixture.busyEvents.at(-1)),true);
  await expect(p.getByRole('button',{name:'Stäng publik butik'})).toBeDisabled();
  await p.evaluate(()=>window.fixture.resolve({ok:false,code:'unavailable',message:'Okänd publicering'}));
  await expect(p.getByRole('alert')).toContainText('Okänd publicering');
  await expect(p.getByRole('button',{name:'Tillbaka till urval'})).toBeDisabled();
  await expect(p.getByRole('button',{name:'Uppdatera butiksunderlag'})).toBeDisabled();
  await expect(p.getByRole('checkbox',{name:/Jag har granskat exakt/})).toBeDisabled();
  assert.equal(await p.evaluate(()=>window.fixture.busyEvents.at(-1)),true);
  await p.getByRole('button',{name:'Publicera butiken på Trafexa',exact:true}).click();
  await expect(p.getByRole('status')).toContainText('registrerats');
  const writes=await p.evaluate(()=>window.fixture.publishCalls);assert.deepEqual(writes[0],writes[1]);
  assert.equal(await p.evaluate(()=>window.fixture.busyEvents.at(-1)),false);
 }finally{await p.close();}
});

test('fresh sibling profile refreshes idle store manager without publishing',async()=>{
 const p=await setup();try{
  await open(p);await expect(p.getByRole('heading',{name:/Profilversion 3:/})).toBeVisible();
  await p.evaluate(({companyId,userId})=>{window.fixture.profile.profile.version=4;window.fixture.profile.profile.fields.displayName='Uppdaterad butik';window.mountPublicStore({companyId,userId,role:'owner',refreshToken:1});},{companyId:COMPANY,userId:ACTOR});
  await expect(p.getByRole('heading',{name:'Profilversion 4: Uppdaterad butik'})).toBeVisible();
  assert.equal(await p.evaluate(()=>window.fixture.publishCalls.length),0);
 }finally{await p.close();}
});
test('changed sibling profile retains unsaved publication review but requires current source before new write',async()=>{
 const p=await setup();try{
  await open(p);await review(p);await p.getByRole('checkbox',{name:/Jag har granskat exakt/}).check();
  await p.evaluate(({companyId,userId})=>{window.fixture.profile.profile.version=4;window.fixture.profile.profile.fields.displayName='Ny profil';window.mountPublicStore({companyId,userId,role:'owner',refreshToken:1});},{companyId:COMPANY,userId:ACTOR});
  await expect(p.getByRole('heading',{name:'Bekräfta publik butik'})).toBeVisible();
  await expect(p.getByRole('heading',{name:fields().displayName,exact:true})).toBeVisible();
  await expect(p.getByRole('status')).toContainText('Dina val och granskade uppgifter finns kvar');
  await expect(p.getByRole('button',{name:'Publicera butiken på Trafexa',exact:true})).toBeDisabled();
  await p.getByRole('button',{name:'Tillbaka till urval'}).click();
  await expect(p.getByLabel('Butikens adressnamn')).toHaveValue('bilfirman');
  await expect(p.getByRole('checkbox',{name:/Volvo 3/})).toBeChecked();
  await p.getByRole('button',{name:'Uppdatera butiksunderlag'}).click();
  await expect(p.getByRole('heading',{name:'Profilversion 4: Ny profil'})).toBeVisible();
  await review(p);await confirm(p);assert.equal(await p.evaluate(()=>window.fixture.publishCalls[0].profileVersion),4);
 }finally{await p.close();}
});

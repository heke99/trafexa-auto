import assert from 'node:assert/strict';
import {companyInvoiceFixtures} from './helpers/platform-admin-ui/company-invoice-fixtures.mjs';
import { before, after, test } from 'node:test';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createSourceLoader } from './helpers/source-loader.mjs';
import { overviewPage as receivablesPage, item as receivableItem, issuedInvoice as receivableInvoice, paymentPage as receivablePayment } from './helpers/advertising-receivables-ui/fixtures.mjs';

const require = createRequire(import.meta.url);
const { chromium: playwright, expect } = require('@playwright/test');
const Chromium = require('@sparticuz/chromium').default;
const { webpack, LimitChunkCountPlugin } = require('next/dist/compiled/webpack/webpack');
const repo = fileURLToPath(new URL('../', import.meta.url));
const helpers = resolve(repo, 'tests/helpers/platform-admin-ui');
const COMPANY = '10000000-0000-4000-8000-000000000001';
const NEXT = '10000000-0000-4000-8000-000000000002';
const FILTERED = '10000000-0000-4000-8000-000000000003';
const makeCompany = (id = COMPANY, name = 'Fixture AB') => ({ id, name, organisationNumber: '5561234567', status: 'active', createdAt: '2026-10-13T18:00:00Z', membershipCount: 2, stockCount: 7 });
let browser, directory, bundle, styles;

before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), 'trafexa-admin-ui-'));
  bundle = resolve(directory, 'fixture.js');
  styles = await readFile(resolve(repo, 'src/app/globals.css'), 'utf8');
  const config = {
    plugins: [new LimitChunkCountPlugin({maxChunks:1})], mode: 'development', target: 'web', devtool: false, context: repo,
    entry: resolve(helpers, 'entry.js'), output: { path: directory, filename: 'fixture.js', publicPath: '' },
    resolve: { extensions: ['.tsx', '.ts', '.js'], alias: { '@/lib/platform-admin/finance-queue':resolve(helpers,'overview-actions.js'), '@/lib/platform-admin/private-document-inventory-actions':resolve(helpers,'private-document-inventory-actions.js'), '@/lib/platform-admin/membership-actions': resolve(repo, 'tests/helpers/platform-memberships-ui/membership-actions.js'), '@/lib/platform-admin/application-invitation-actions': resolve(helpers, 'application-invitation-actions.js'), '@/lib/platform-admin/application-invitation-send-actions': resolve(helpers, 'application-invitation-send-actions.js'), '@/lib/platform-admin/application-invitation-renew-actions': resolve(helpers, 'application-invitation-renew-actions.js'), '@/lib/advertising/receivables-actions': resolve(repo,'tests/helpers/platform-admin-ui/receivables-actions.js'), '@/lib/advertising/payment-export-actions': resolve(repo,'tests/helpers/platform-admin-ui/receivables-export-actions.js'), '@/lib/advertising/payment-actions': resolve(repo,'tests/helpers/platform-admin-ui/receivables-payment-actions.js'), '@/lib/advertising/invoice-email-actions': resolve(repo, 'tests/helpers/advertising-invoice-email-ui/actions.js'), '@/lib/advertising/invoice-email-send-actions': resolve(repo, 'tests/helpers/advertising-invoice-email-ui/send-actions.js'), '@/lib/blocket-provisioning/actions': resolve(repo, 'tests/helpers/blocket-provisioning-ui/actions.js'), '@/lib/advertising/credit-actions': resolve(repo, 'tests/helpers/advertising-credit-ui/actions.js'), '@/lib/advertising/issuance-actions': resolve(repo, 'tests/helpers/platform-admin-ui/receivables-issuance-actions.js'), '@/lib/advertising/financial-actions': resolve(repo, 'tests/helpers/advertising-financial-ui/actions.js'), '@/lib/advertising/invoice-actions': resolve(repo, 'tests/helpers/advertising-invoice-ui/actions.js'), '@/lib/advertising/correction-actions': resolve(repo, 'tests/helpers/advertising-corrections-ui/actions.js'), '@/lib/advertising/billing-actions': resolve(repo, 'tests/helpers/advertising-billing-ui/actions.js'), '@/lib/calculations/vehicle-calculation': resolve(repo, 'src/lib/calculations/vehicle-calculation.ts'), '@/lib/advertising/usage-actions': resolve(repo, 'tests/helpers/advertising-usage-ui/actions.js'), '@/lib/advertising/actions': resolve(repo, 'tests/helpers/advertising-ui/actions.js'), '@/lib/platform-admin/actions': resolve(helpers, 'actions.js'), 'next/navigation': resolve(helpers, 'navigation.js'), '@/lib/platform-admin/overview-actions': resolve(helpers, 'overview-actions.js'), '@/lib/platform-admin/account-actions': resolve(helpers, 'account-actions.js') } },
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

async function setup({ activation = false, initialCompanies = [makeCompany()], nextPageKey = null, statusResponses = [], listResponses = [], contactResponses = [], application = null, detailResponses = [], applicationStatusResponses = [], eraseResponses = [], overviewResponses = [], overviewTab = false, accountRows = [], accountResponses = [], accountStatusResponses = [], invitationResponses = [], invitationReadResponses = [] } = {}) {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.setContent(`<style>${styles}</style><div class="wrap" id="root"></div>`);
  await page.evaluate(({ companies, statusResponses, listResponses, contactResponses, application, detailResponses, applicationStatusResponses, eraseResponses, overviewResponses, accountRows, accountResponses, accountStatusResponses, invitationResponses, invitationReadResponses }) => {
    let ids = 0;
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => `20000000-0000-4000-8000-${String(++ids).padStart(12, '0')}` });
    window.fixture = { invitationReadResponses, invitationReadCalls: [], invitationResponses, invitationCalls: [], accounts: accountRows, accountResponses, accountStatusResponses, accountListCalls: [], accountStatusCalls: [], companies, statusResponses, listResponses, contactResponses, application, detailResponses, applicationStatusResponses, eraseResponses, overviewResponses, overviewCalls: [], eraseCalls: [], detailCalls: [], applicationStatusCalls: [], statusCalls: [], listCalls: [], contactCalls: [], activationCalls: [], refreshes: 0 };
  }, { companies: initialCompanies, statusResponses, listResponses, contactResponses, application, detailResponses, applicationStatusResponses, eraseResponses, overviewResponses, accountRows, accountResponses, accountStatusResponses, invitationResponses, invitationReadResponses });
  await page.addScriptTag({ path: bundle });
  await page.evaluate(props => window.mountAdminFixture(props), { actorUserId: '30000000-0000-4000-8000-000000000001', activation, initialPage: { companies: initialCompanies, nextPageKey }, initialError: null });
  if (!activation && !overviewTab) {
    await page.evaluate(initialPage => window.fixture.listResponses.unshift({ok:true,...initialPage}), {companies:initialCompanies,nextPageKey});
    await page.getByRole('button', { name: 'Företag', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sök', exact: true })).toBeEnabled();
    await page.evaluate(() => { window.fixture.listCalls=[]; });
  }
  return page;
}

test('actual workspace requires review then confirmation, keeps nonce after unknown transport and reloads actual status', async () => {
  const page = await setup({ statusResponses: [{ throw: true }] });
  try {
    await page.getByRole('button', { name: /Hantera status/ }).click();
    await expect(page.getByRole('heading', { name: 'Ändra företagsstatus' })).toBeFocused();
    await page.getByLabel('Motivering (obligatorisk)').fill('Kontot granskas');
    await page.getByRole('button', { name: 'Granska ändring' }).click();
    await expect(page.getByRole('heading', { name: 'Bekräfta statusändring' })).toBeVisible();
    await expect(page.getByText('Kontot granskas', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.statusCalls.length), 0);
    await page.getByRole('button', { name: 'Bekräfta avstängning' }).click();
    await expect(page.getByRole('alert')).toContainText('Försök igen med samma uppgifter');
    await page.getByRole('button', { name: 'Bekräfta avstängning' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Statusändringen har registrerats' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Avstängt', exact: true })).toBeVisible();
    const { statusCalls, listCalls } = await page.evaluate(() => window.fixture);
    assert.equal(statusCalls.length, 2); assert.deepEqual(statusCalls[0], statusCalls[1]);
    assert.deepEqual(Object.keys(statusCalls[0]).sort(), ['companyId', 'expectedStatus', 'reason', 'requestId', 'status']);
    assert.match(statusCalls[0].requestId, /^20000000-0000-4000-8000-/);
    assert.equal(statusCalls[0].expectedStatus, 'active'); assert.equal(statusCalls[0].status, 'suspended');
    assert.deepEqual(listCalls, [{ search: '', limit: 50 }]);
  } finally { await page.close(); }
});

test('ordinary verified dealer is denied by actual server page and browser activation exposes no global data', async () => {
  const userId = '30000000-0000-4000-8000-000000000001';
  const serverCalls = [];
  function PlatformAdminActivation() {}
  const loader = await createSourceLoader({
    '@/lib/supabase/server': { async createServerSupabaseClient() { return {
      auth: { async getUser() { serverCalls.push('auth'); return { data: { user: { id: userId, email: 'info@trafexa.com', email_confirmed_at: '2026-10-13T18:00:00Z', is_anonymous: false, user_metadata: { role: 'owner' } } }, error: null }; } },
      async rpc(name) { serverCalls.push(name);if(name==='get_platform_admin_session')return {data:{is_platform_admin:false,user_id:userId},error:null};if(name==='get_platform_admin_activation_access')return{data:{can_activate:false,user_id:userId},error:null};throw Error('Unexpected privileged RPC '+name); },
    }; } },
    '@/components/platform-admin-workspace': { PlatformAdminActivation, PlatformAdminWorkspace() { throw new Error('Dealer cannot receive admin data'); } },
    '@/lib/account-access/context': { async getAccountAccessContext() { return {emailVerified:true,status:'approved'}; } },
    'next/cache': { revalidatePath() { throw new Error('GET cannot write'); } },
    'next/navigation': { notFound() { throw Object.assign(new Error('NOT_FOUND'),{notFound:true}); }, redirect() { throw new Error('Unexpected redirect'); } },
  });
  await assert.rejects(loader.load('./src/app/admin/page.tsx').default(),error=>error.notFound===true);
  assert.equal(serverCalls.includes('list_platform_companies'), false);
  assert.equal(serverCalls.includes('get_platform_admin_activation_access'),true);
  const page = await setup({ activation: true });
  try {
    await expect(page.getByRole('heading', { name: 'Administratörsåtkomst krävs' })).toBeVisible();
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText('Fixture AB')).toHaveCount(0);
    assert.deepEqual(await page.evaluate(() => [window.fixture.listCalls.length, window.fixture.contactCalls.length, window.fixture.statusCalls.length, window.fixture.activationCalls.length]), [0, 0, 0, 0]);
    await page.getByRole('button', { name: 'Aktivera administratörsåtkomst' }).click();
    await expect(page.getByRole('alert')).toHaveText('Ingen administratörsåtkomst.');
    await expect(page.getByRole('table')).toHaveCount(0);
    assert.deepEqual(await page.evaluate(() => window.fixture.activationCalls), [{}]);
    assert.equal(await page.evaluate(() => window.fixture.refreshes), 0);
  } finally { await page.close(); }
});

test('search resets keyset pagination, load-more retains current query and contact denial clears cached company data', async () => {
  const page = await setup({ nextPageKey: COMPANY, listResponses: [
    { ok: true, companies: [makeCompany(NEXT, 'Andra AB')], nextPageKey: null },
    { ok: true, companies: [makeCompany(FILTERED, 'Sökträff AB')], nextPageKey: FILTERED },
    { ok: true, companies: [], nextPageKey: null },
  ] });
  try {
    await page.getByRole('button', { name: 'Läs in fler' }).click();
    await expect(page.getByText('Andra AB', { exact: true })).toBeVisible();
    await page.getByLabel('Sök företag eller organisationsnummer').fill('  Sökträff  ');
    await page.getByRole('button', { name: 'Sök', exact: true }).click();
    await expect(page.getByText('Sökträff AB', { exact: true })).toBeVisible();
    await expect(page.getByText('Fixture AB')).toHaveCount(0);
    await expect(page.getByText('Andra AB')).toHaveCount(0);
    await page.getByRole('button', { name: 'Läs in fler' }).click();
    await expect(page.getByRole('button', { name: 'Läs in fler' })).toHaveCount(0);
    assert.deepEqual(await page.evaluate(() => window.fixture.listCalls), [
      { search: '', pageKey: COMPANY, limit: 50 }, { search: 'Sökträff', pageKey: null, limit: 50 }, { search: 'Sökträff', pageKey: FILTERED, limit: 50 },
    ]);
    await page.getByRole('button', { name: 'Inkomna ansökningar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Ingen administratörsåtkomst.');
    await expect(page.getByRole('table')).toHaveCount(0);
    await expect(page.getByText('Sökträff AB')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Företag', exact: true })).toBeDisabled();
  } finally { await page.close(); }
});

test('application details expose actual fields, review status with stable unknown nonce and clear revoked details', async () => {
 const application={id:COMPANY,name:'Test Person',email:'person@example.test',phone:'+46701234567',company:'Ansökan AB',organisationNumber:'5561234567',seeking:['system','advertising'],message:'Vi söker ett system.',status:'new',version:1,privacyVersion:'2026-10-14',privacyAcknowledgedAt:'2026-10-14T08:00:00Z',createdAt:'2026-10-14T08:00:00Z'};
 const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null},{ok:false,code:'access_denied',message:'Ingen administratörsåtkomst.'}],applicationStatusResponses:[{throw:true}]});
 try {
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
  await page.getByRole('button',{name:/Visa ansökan/}).click();
  await expect(page.getByRole('heading',{name:'Ansökan från Test Person'})).toBeVisible();
  await expect(page.locator('dd').filter({hasText:'5561234567'})).toBeVisible();
  await expect(page.locator('dd').filter({hasText:'Version 2026-10-14'})).toBeVisible();
  await page.getByLabel('Ny handläggningsstatus').selectOption('contacted');
  await page.getByLabel('Motivering för handläggning').fill('Vi har ringt kontaktpersonen.');
  await page.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.fixture.applicationStatusCalls.length),0);
  await page.getByRole('button',{name:'Bekräfta handläggningsstatus'}).click();
  await expect(page.getByRole('alert')).toContainText('Försök igen med samma uppgifter');
  await page.getByRole('button',{name:'Bekräfta handläggningsstatus'}).click();
  await expect(page.getByRole('status').filter({hasText:'Ansökans status har registrerats.'})).toBeVisible();
  const calls=await page.evaluate(()=>window.fixture.applicationStatusCalls);
  assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].expectedVersion,1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=390),true);
  await page.getByRole('button',{name:'Uppdatera',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText('Ingen administratörsåtkomst.');
  await expect(page.getByText('person@example.test',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Ansökan från Test Person'})).toHaveCount(0);
 } finally {await page.close();}
});


test('application status CAS conflict reloads current source and requires a new review and nonce',async()=>{
 const application={id:COMPANY,name:'Old Person',email:'old@example.test',company:'Old AB',organisationNumber:'5561234567',seeking:['system'],status:'new',version:1,createdAt:'2026-10-14T08:00:00Z'};
 const current={...application,name:'Current Person',email:'current@example.test',status:'in_review',version:2};
 const before={...application,id:NEXT,name:'Before Person'},after={...application,id:FILTERED,name:'After Person'};
 const page=await setup({application,contactResponses:[{ok:true,requests:[before,application,after],nextPageKey:null}],detailResponses:[{ok:true,application,audit:[]},{ok:true,application:current,audit:[]}],applicationStatusResponses:[{ok:false,code:'conflict',message:'Ansökan har ändrats. Granska aktuell version.'}]});
 try {
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:'Visa ansökan från Old Person',exact:true}).click();
  await page.getByLabel('Ny handläggningsstatus').selectOption('contacted');await page.getByLabel('Motivering för handläggning').fill('Kontaktad via telefon');await page.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();await page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Ansökan från Current Person'})).toBeVisible();await expect(page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Ansökan från Old Person'})).toHaveCount(0);await expect(page.getByLabel('Ny handläggningsstatus')).toHaveValue('in_review');
  const table=page.locator('table.admin-applications-table');
  await expect(table).toBeHidden();
  assert.deepEqual(await table.getByRole('button',{includeHidden:true}).allTextContents(),['Visa ansökan från Before Person','Visa ansökan från Current Person','Visa ansökan från After Person']);
  await expect(table.getByRole('row',{includeHidden:true}).filter({hasText:'Current Person'}).getByRole('cell',{includeHidden:true}).nth(3)).toHaveText('StatusUnder granskning');
  await page.evaluate(value=>{window.fixture.application=value;},current);
  await page.getByLabel('Ny handläggningsstatus').selectOption('contacted');await page.getByLabel('Motivering för handläggning').fill('Kontaktad via telefon');await page.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();assert.equal(await page.evaluate(()=>window.fixture.applicationStatusCalls.length),1);await page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Ansökans status har registrerats.'})).toBeVisible();
  const calls=await page.evaluate(()=>window.fixture.applicationStatusCalls);assert.equal(calls[0].expectedVersion,1);assert.equal(calls[1].expectedVersion,2);assert.notEqual(calls[0].requestId,calls[1].requestId);
 } finally {await page.close();}
});

test('application conflict refetch denial or transport failure never leaves stale data or confirmation',async()=>{
 for(const mode of ['denied','transport']) {
  const application={id:COMPANY,name:'Old Person',email:'old@example.test',company:'Old AB',organisationNumber:'5561234567',seeking:['system'],status:'new',version:1,createdAt:'2026-10-14T08:00:00Z'};
  const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}],applicationStatusResponses:[{ok:false,code:'conflict',message:'Ansökan har ändrats.'}]});
  try {
   await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();
   await page.evaluate(mode=>{window.fixture.detailResponses.shift=()=>{if(mode==='transport')throw Error('Unknown read outcome');return {ok:false,code:'access_denied',message:'Administratörsåtkomst återkallad.'};};},mode);
   await page.getByLabel('Ny handläggningsstatus').selectOption('contacted');await page.getByLabel('Motivering för handläggning').fill('Kontaktad via telefon');await page.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();await page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();
   await expect(page.getByRole('alert')).toContainText(mode==='denied'?'återkallad':'Uppdatera ansökningslistan');await expect(page.getByRole('heading',{name:'Ansökan från Old Person'})).toHaveCount(0);await expect(page.getByText('old@example.test',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true})).toHaveCount(0);assert.equal(await page.evaluate(()=>window.fixture.applicationStatusCalls.length),1);
   if(mode==='denied')await expect(page.getByRole('button',{name:'Konton',exact:true})).toBeDisabled();else await expect(page.getByRole('button',{name:'Uppdatera',exact:true})).toBeEnabled();
  } finally {await page.close();}
 }
});

test('permanent erasure needs separate review and confirmation, reuses unknown nonce and clears all displayed personal data',async()=>{
 const application={id:COMPANY,name:'Delete Person',email:'erase@example.test',phone:'+46709999999',company:'Delete AB',organisationNumber:'5561234567',seeking:['system'],message:'Personligt meddelande.',status:'new',version:7,privacyVersion:'2026-10-14',privacyAcknowledgedAt:'2026-10-14T08:00:00Z',createdAt:'2026-10-14T08:00:00Z'};
 const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null},{ok:true,requests:[],nextPageKey:null}],eraseResponses:[{throw:true}]});
 try{
 await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();await page.getByRole('button',{name:'Radera personuppgifter',exact:true}).click();await page.getByLabel('Skäl för radering').selectOption('no_longer_needed');await page.getByRole('button',{name:'Granska radering',exact:true}).click();assert.equal(await page.evaluate(()=>window.fixture.eraseCalls.length),0);await expect(page.getByRole('status').filter({hasText:'version 7'})).toBeVisible();await page.getByRole('button',{name:'Bekräfta permanent radering'}).click();await expect(page.getByRole('alert')).toContainText('Försök igen med samma uppgifter');await page.getByRole('button',{name:'Bekräfta permanent radering'}).click();await expect(page.getByRole('status').filter({hasText:'Personuppgifterna har raderats.'})).toBeVisible();const calls=await page.evaluate(()=>window.fixture.eraseCalls);assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].expectedVersion,7);assert.equal(calls[0].reason,'no_longer_needed');await expect(page.getByText('erase@example.test',{exact:true})).toHaveCount(0);await expect(page.getByText('Personligt meddelande.',{exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Ansökan från Delete Person'})).toHaveCount(0);
 }finally{await page.close();}
});

test('erasure CAS conflict removes stale personal data and refetches before another decision',async()=>{
 const application={id:COMPANY,name:'Old Person',email:'old@example.test',phone:'+46709999999',company:'Old AB',organisationNumber:'5561234567',seeking:['system'],message:'Gammalt meddelande.',status:'new',version:1,privacyVersion:'2026-10-14',privacyAcknowledgedAt:'2026-10-14T08:00:00Z',createdAt:'2026-10-14T08:00:00Z'};
 const current={...application,name:'Current Person',email:'current@example.test',version:2};
 const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}],detailResponses:[{ok:true,application,audit:[]},{ok:true,application:current,audit:[]}],eraseResponses:[{ok:false,code:'conflict',message:'Ansökan har ändrats. Granska aktuell version.'}]});
 try{
 await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();await page.getByRole('button',{name:'Radera personuppgifter',exact:true}).click();await page.getByRole('button',{name:'Granska radering',exact:true}).click();await page.getByRole('button',{name:'Bekräfta permanent radering'}).click();await expect(page.getByRole('alert')).toHaveText('Ansökan har ändrats. Granska aktuell version.');await expect(page.getByRole('heading',{name:'Ansökan från Current Person'})).toBeVisible();await expect(page.getByText('old@example.test',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Bekräfta permanent radering'})).toHaveCount(0);assert.equal(await page.evaluate(()=>window.fixture.detailCalls.length),2);assert.equal(await page.evaluate(()=>window.fixture.eraseCalls.length),1);
 }finally{await page.close();}
});


test('overview displays actual aggregate metrics, exact large money, seven-day activity and actionable navigation across mobile widths', async () => {
 const page = await setup({ overviewTab: true });
 try {
  await expect(page.getByRole('heading', {name:'Översikt över Trafexa'})).toBeVisible();
  await expect(page.getByText('90 071 992 547 409,93 kr')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(7);
  for (const width of [320,375,768,1440]) {
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await expect(page.getByRole('button',{name:'Uppdatera statistik',exact:true})).toBeVisible();
  }
  await page.screenshot({path:'/tmp/trafexa-admin-overview-desktop.png',fullPage:true});
  await page.setViewportSize({width:375,height:900});
  await page.screenshot({path:'/tmp/trafexa-admin-overview-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Hantera företag →'}).click();
  await expect(page.getByText('Fixture AB',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Översikt',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Översikt över Trafexa'})).toBeVisible();
 }finally{await page.close();}
});

test('overview refresh clears stale metrics on errors, retries and revocation clears all cached admin data',async()=>{
 const page=await setup({overviewTab:true,overviewResponses:[null,{throw:true},null,{ok:false,code:'access_denied',message:'Ingen administratörsåtkomst.'}]});
 try{
  await expect(page.getByText('90 071 992 547 409,93 kr')).toBeVisible();
  await page.getByRole('button',{name:'Uppdatera statistik',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Statistiken kunde inte läsas in');
  await expect(page.getByText('90 071 992 547 409,93 kr')).toHaveCount(0);
  await page.getByRole('button',{name:'Uppdatera statistik',exact:true}).click();
  await expect(page.getByText('90 071 992 547 409,93 kr')).toBeVisible();
  await page.getByRole('button',{name:'Uppdatera statistik',exact:true}).click();
  await expect(page.getByRole('alert')).toHaveText('Ingen administratörsåtkomst.');
  await expect(page.getByText('90 071 992 547 409,93 kr')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();
  await expect(page.getByText('Fixture AB')).toHaveCount(0);
 }finally{await page.close();}
});

const makeAccount=(options={})=>({userId:'40000000-0000-4000-8000-000000000001',name:null,email:'new@example.invalid',emailVerified:true,createdAt:'2026-10-14T08:00:00Z',status:'pending',version:1,isPlatformAdmin:false,...options});

const invitationApplication = {id:COMPANY,name:'Invited Person',email:'invited@example.test',phone:'+46701234567',company:'Invitation AB',organisationNumber:'5561234567',seeking:['system'],message:'Vi söker tillgång.',status:'new',version:3,privacyVersion:'2026-10-14',privacyAcknowledgedAt:'2026-10-14T08:00:00Z',createdAt:'2026-10-14T08:00:00Z'};
async function openInvitationReview(page) {
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
  await page.getByRole('button',{name:/Visa ansökan/}).click();
  await page.getByLabel('Motivering för kontogodkännande').fill('Ansökan och kontaktpersonen har granskats.');
  await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
}
test('application approval requires recipient review and explicit acknowledgement, then sends once with server-bound identity',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}]});
 try {
  await openInvitationReview(page);
  const region=page.getByRole('region',{name:'Godkänn ansökan och bjud in'});
  await expect(region.getByText('invited@example.test',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();
  assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
  await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await expect(region.getByRole('status')).toContainText('Välkomstmejlet med godkännandebekräftelse och kontoinbjudan har lämnats till mejltjänsten för invited@example.test.');
  await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();
  const calls=await page.evaluate(()=>window.fixture.invitationCalls);
  assert.equal(calls.length,1);assert.equal(calls[0].applicationId,COMPANY);assert.equal(calls[0].expectedVersion,3);assert.equal(calls[0].acknowledged,true);
  assert.deepEqual(Object.keys(calls[0]).sort(),['acknowledged','applicationId','expectedVersion','reason','requestId']);
 }finally{await page.close();}
});
test('unknown invitation transport reuses the reviewed request and provider ambiguity disables another send',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationResponses:[{throw:true},{ok:true,status:'unknown',invitationId:COMPANY,email:invitationApplication.email}]});
 try {
  await openInvitationReview(page);await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();await expect(page.getByRole('alert')).toContainText('samma begäran');
  await page.getByRole('button',{name:'Kontrollera samma begäran',exact:true}).click();
  await expect(page.getByRole('region',{name:'Godkänn ansökan och bjud in'}).getByRole('status')).toContainText('Skicka inte en ny inbjudan');
  const calls=await page.evaluate(()=>window.fixture.invitationCalls);assert.deepEqual(calls[0],calls[1]);
  await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();
 }finally{await page.close();}
});
test('unconfigured invitation never claims delivery and an existing account directs superadmin to account review',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationResponses:[{ok:true,status:'not_configured',invitationId:COMPANY,email:invitationApplication.email},{ok:false,code:'existing_account'}]});
 try {
  await openInvitationReview(page);await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await expect(page.getByRole('region',{name:'Godkänn ansökan och bjud in'}).getByRole('status')).toContainText(/ingen kontoinbjudan har skickats/i);
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Granska kontot under Konton');
 }finally{await page.close();}
});
test('invitation access denial clears application data and disables administration',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationResponses:[{ok:false,code:'forbidden'}]});
 try {
  await openInvitationReview(page);await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Administratörsåtkomsten kunde inte verifieras');
  await expect(page.getByRole('region',{name:'Godkänn ansökan och bjud in'})).toHaveCount(0);
  await expect(page.getByText('invited@example.test',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();
 }finally{await page.close();}
});
test('reviewed invitation fits mobile widths and blocks navigation and competing mutations while sending',async()=>{
 const application={...invitationApplication,email:`${'longrecipient'.repeat(8)}@example.test`};
 const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}],invitationResponses:[{hold:true}]});
 try {
  await openInvitationReview(page);
  for(const width of [320,375,768]) {
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.getByRole('checkbox',{name:`Jag har granskat ansökan och godkänner kontot för ${application.email}.`}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await page.waitForFunction(()=>typeof window.releaseInvitation==='function');
  await expect(page.getByRole('button',{name:/Tillbaka till ansökningar/})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Inkomna ansökningar',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Annonsfakturor',exact:true})).toBeDisabled();
  await expect(page.getByLabel('Ny handläggningsstatus')).toBeDisabled();
  await expect(page.getByRole('button',{name:'Radera personuppgifter',exact:true})).toBeDisabled();
  await page.evaluate(()=>window.releaseInvitation({ok:true,status:'sent',invitationId:'50000000-0000-4000-8000-000000000001',email:window.fixture.application.email}));
  await expect(page.getByRole('button',{name:/Tillbaka till ansökningar/})).toBeEnabled();
  await page.getByRole('button',{name:/Tillbaka till ansökningar/}).click();
  await expect(page.getByRole('region',{name:'Godkänn ansökan och bjud in'})).toHaveCount(0);
 }finally{await page.close();}
});
test('reopening a prepared invitation reuses persisted reason and request identity without claiming delivery',async()=>{
 const requestId='60000000-0000-4000-8000-000000000001';
 const previous={applicationId:COMPANY,applicationVersion:3,actorUserId:'30000000-0000-4000-8000-000000000001',requestId,reason:'Den tidigare granskningen.',status:'created'};
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[{ok:true,invitation:previous}],invitationResponses:[{ok:true,status:'already_sent',invitationId:COMPANY,email:invitationApplication.email}]});
 try {
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();
  await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue(previous.reason);await expect(page.getByLabel('Motivering för kontogodkännande')).toBeDisabled();
  await expect(page.getByText('Inte påbörjat',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await expect(page.getByRole('region',{name:'Godkänn ansökan och bjud in'}).getByRole('status')).toContainText('har redan tagit emot välkomstmejlet');
  const calls=await page.evaluate(()=>window.fixture.invitationCalls);assert.equal(calls[0].requestId,requestId);assert.equal(calls[0].reason,previous.reason);
 }finally{await page.close();}
});
test('invitation status read failure blocks approval until a fresh successful read',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[{throw:true},{ok:true,invitation:null}]});
 try {
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();await expect(page.getByRole('alert')).toContainText('Kontoinbjudans status kunde inte läsas in');
  await page.getByRole('button',{name:'Kontrollera kontoinbjudan igen',exact:true}).click();await expect(page.getByLabel('Motivering för kontogodkännande')).toBeEnabled();
  assert.equal(await page.evaluate(()=>window.fixture.invitationReadCalls.length),2);assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
 }finally{await page.close();}
});

test('account approval requires review, keeps nonce for unknown outcome and refreshes the actual list after receipt',async()=>{
 const page=await setup({accountRows:[makeAccount()],accountStatusResponses:[{throw:true}]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();
  await page.getByRole('button',{name:/Granska konto new/}).click();
  await page.getByLabel('Motivering för kontobeslut').fill('Identiteten och ansökan är granskade');
  await page.getByRole('button',{name:'Granska beslut',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.fixture.accountStatusCalls.length),0);
  await expect(page.getByRole('heading',{name:'Bekräfta kontobeslut'})).toBeFocused();
  await page.getByRole('button',{name:'Bekräfta kontobeslut',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('samma uppgifter');
  await page.getByRole('button',{name:'Kontrollera samma kontobeslut',exact:true}).click();
  await expect(page.getByText('Kontobeslutet har registrerats. Listan visar aktuell åtkomst.')).toBeVisible();
  const calls=await page.evaluate(()=>window.fixture.accountStatusCalls);assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].expectedVersion,1);assert.equal(calls[0].status,'approved');assert.equal(calls[0].reason,'Identiteten och ansökan är granskade');
  await expect(page.getByRole('cell',{name:'new@example.invalid',exact:true})).toHaveCount(0);
  await page.getByLabel('Visa konton').selectOption('approved');await expect(page.getByRole('cell',{name:'Godkänt',exact:true})).toBeVisible();
 }finally{await page.close();}
});
test('unverified accounts cannot be approved and active platform administrators have protected access',async()=>{
 const page=await setup({accountRows:[makeAccount({emailVerified:false}),makeAccount({userId:'40000000-0000-4000-8000-000000000002',email:'admin@example.invalid',isPlatformAdmin:true})]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByRole('button',{name:/Granska konto new/}).click();await page.getByLabel('Motivering för kontobeslut').fill('Verifiering saknas');await expect(page.getByRole('button',{name:'Granska beslut',exact:true})).toBeDisabled();
  await page.getByLabel('Beslut',{exact:true}).selectOption('rejected');await expect(page.getByRole('button',{name:'Granska beslut',exact:true})).toBeEnabled();
  await expect(page.getByText('Skyddad administratörsåtkomst')).toBeVisible();await expect(page.getByRole('button',{name:/Granska konto admin/})).toHaveCount(0);
 }finally{await page.close();}
});
test('account access denial purges personal data and ignores a late account list after leaving the tab',async()=>{
 const page=await setup({accountRows:[makeAccount()],accountResponses:[{wait:true,result:{ok:true,accounts:[makeAccount()],nextPageKey:null}}]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByRole('button',{name:'Företag',exact:true}).click();await page.evaluate(()=>window.resolveAccountList());await expect(page.getByText('new@example.invalid',{exact:true})).toHaveCount(0);
  await page.evaluate(()=>window.fixture.accountResponses.push({ok:false,code:'access_denied',message:'Åtkomsten har dragits tillbaka'}));
  await page.getByRole('button',{name:'Konton',exact:true}).click();await expect(page.getByRole('alert')).toContainText('inte längre');await expect(page.getByRole('button',{name:'Konton',exact:true})).toBeDisabled();await expect(page.getByRole('table')).toHaveCount(0);
 }finally{await page.close();}
});
test('account navigation is accessible from overview and fits a narrow mobile viewport',async()=>{
 const page=await setup({overviewTab:true,accountRows:[makeAccount()]});
 try{
  await page.setViewportSize({width:320,height:850});await page.getByRole('button',{name:'Konton',exact:true}).click();await expect(page.getByRole('heading',{name:'Konton och åtkomst'})).toBeVisible();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 }finally{await page.close();}
});


test('superadmin opens selected company advertising basis lazily and revoked access clears the parent company list',async()=>{
 const page=await setup();try{
  await page.evaluate(()=>{
   window.calls=[];window.responses=[];
   const counts={queued:1,dispatching:0,outcomeUnknown:0,submitted:1,published:2,rejected:0,retryable:0,newPublications:1};
   window.usage={ok:true,companyId:'10000000-0000-4000-8000-000000000001',actorUserId:'30000000-0000-4000-8000-000000000001',actorRole:'platform_admin',timeZone:'Europe/Stockholm',trackingStartedAt:'2026-10-14T00:00:00Z',legacyPublishedJobs:0,totals:{drafts:1,ready:1,...counts},channels:[{channel:'blocket',...counts}],billing:{status:'quantity_only',unitPriceOre:null,totalOre:null,unpricedPublications:1}};
  });
  assert.equal(await page.evaluate(()=>window.calls.length),0);
  await page.getByRole('button',{name:'Annonsunderlag för Fixture AB'}).click();
  await expect(page.getByRole('heading',{name:'Annonsunderlag för Fixture AB'})).toBeVisible();
  await expect(page.getByText('Unika publiceringar under vald månad')).toBeVisible();
  assert.equal((await page.evaluate(()=>window.calls[0])).companyId,COMPANY);
  await page.evaluate(()=>window.responses.push({ok:false,code:'access_denied',message:'Åtkomst återkallad'}));
  await page.getByRole('button',{name:'Uppdatera statistik'}).click();
  await expect(page.getByRole('alert')).toContainText('Åtkomst återkallad');
  await expect(page.getByRole('cell',{name:'Fixture AB'})).toHaveCount(0);
  await expect(page.getByText('Unika publiceringar under vald månad')).toHaveCount(0);
 }finally{await page.close();}
});

async function installAdminCompanyFixtures(page) {
 await page.evaluate(()=>{
  const actor='30000000-0000-4000-8000-000000000001',company='10000000-0000-4000-8000-000000000001';
  const counts={queued:1,dispatching:0,outcomeUnknown:0,submitted:1,published:2,rejected:0,retryable:0,newPublications:1};
  window.calls=[];window.responses=[];window.billingCalls=[];window.billingResponses=[];
  window.usage={ok:true,companyId:company,actorUserId:actor,actorRole:'platform_admin',timeZone:'Europe/Stockholm',trackingStartedAt:'2026-09-01T00:00:00Z',legacyPublishedJobs:0,totals:{drafts:1,ready:1,...counts},channels:[{channel:'blocket',...counts}],billing:{status:'quantity_only',unitPriceOre:null,totalOre:null,unpricedPublications:1}};
  window.billing={companyId:company,actorUserId:actor,actorRole:'platform_admin',month:'2026-09',periodStart:'2026-08-31T22:00:00Z',periodEnd:'2026-09-30T22:00:00Z',ended:true,trackingStartedAt:'2026-09-01T00:00:00Z',coverage:'full',legacyPublishedJobs:0,rates:[{id:'10000000-0000-4000-8000-000000000010',channel:'blocket',version:1,unitPriceOre:'14950',effectiveAt:'2026-09-01T12:00:00Z'}],items:[],count:0,unpricedCount:0,totalOre:'0',reviewToken:'a'.repeat(64),locked:null,hasChangesSinceLock:false};
 });
}

for(const width of [320,390,1440])test(`superadmin visual snapshots cover overview, dealer management, accounts and billing at ${width}px`,async()=>{
 const page=await setup({overviewTab:true,initialCompanies:[makeCompany(COMPANY,'Svenska Bilhandlargruppen AB'),makeCompany(NEXT,'Göteborgs Bil & Motor AB')],accountRows:[makeAccount({name:'Anna Andersson',email:'anna.andersson@bilhandlargruppen.invalid'}),makeAccount({userId:'40000000-0000-4000-8000-000000000002',name:'Erik Berg',email:'erik@motorgruppen.invalid',status:'approved'})]});
 const output=process.env.TRAFEXA_ADMIN_QA_DIR;
 async function capture(name){
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();
  await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(animation=>Number.isFinite(animation.effect?.getComputedTiming().iterations)).map(animation=>animation.finished));});
  const dimensions=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,navigation:[...document.querySelectorAll('nav[aria-label="Administrationsvyer"] button')].map(button=>({label:button.textContent,pressed:button.getAttribute('aria-pressed'),disabled:button.disabled,background:getComputedStyle(button).backgroundColor,color:getComputedStyle(button).color,opacity:getComputedStyle(button).opacity}))}));
  assert.ok(dimensions.document<=width&&dimensions.body<=width,`${name}: ${JSON.stringify(dimensions)}`);
  if(output){await mkdir(output,{recursive:true});await page.screenshot({path:resolve(output,`${width}-${name}.png`),fullPage:true,animations:'disabled'});await writeFile(resolve(output,`${width}-${name}.json`),JSON.stringify(dimensions));}
 }
 try{
  await page.setViewportSize({width,height:1000});await expect(page.getByRole('heading',{name:'Översikt över Trafexa'})).toBeVisible();await capture('overview');
  await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByText('Svenska Bilhandlargruppen AB',{exact:true})).toBeVisible();await capture('companies');
  await page.getByRole('button',{name:'Konton',exact:true}).click();await expect(page.getByRole('heading',{name:'Konton och åtkomst'})).toBeVisible();await expect(page.getByRole('button',{name:'Granska konto anna.andersson@bilhandlargruppen.invalid'})).toBeVisible();await capture('accounts');
  await page.getByRole('button',{name:'Företag',exact:true}).click();await installAdminCompanyFixtures(page);await page.getByRole('button',{name:'Fakturering för Svenska Bilhandlargruppen AB'}).click();await expect(page.getByRole('heading',{name:'Gällande kanalpriser'})).toBeVisible();await capture('billing');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.evaluate(()=>window.billingCalls.some(call=>call.kind!=='read')),false);
 }finally{await page.close();}
});

test('selected company has explicit lazy billing/integration views, cannot mix dealers, and close restores keyboard focus',async()=>{
 const page=await setup({initialCompanies:[makeCompany(),makeCompany(NEXT,'Second Dealer AB')]});try{
  await installAdminCompanyFixtures(page);assert.equal(await page.evaluate(()=>window.billingCalls.length),0);
  await page.getByRole('button',{name:'Fakturering för Fixture AB',exact:true}).click();await expect(page.getByRole('heading',{name:'Fakturering för Fixture AB',exact:true})).toBeFocused();await expect(page.getByRole('heading',{name:'Gällande kanalpriser'})).toBeVisible();assert.equal(await page.evaluate(()=>window.calls.length),0);assert.equal(await page.evaluate(()=>window.billingCalls.length),1);
  await page.getByRole('button',{name:'Blocketkoppling för Second Dealer AB',exact:true}).click();await expect(page.getByRole('heading',{name:'Blocketkoppling för Second Dealer AB',exact:true})).toBeFocused();await expect(page.getByRole('heading',{name:'Gällande kanalpriser'})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Fakturering för Fixture AB',exact:true})).toHaveCount(0);await expect(page.getByRole('region',{name:'Valt företags administration'})).toHaveCount(1);
  await page.getByRole('button',{name:'Stäng företagsvy',exact:true}).click();await expect(page.getByRole('button',{name:'Blocketkoppling för Second Dealer AB',exact:true})).toBeFocused();await expect(page.getByRole('region',{name:'Valt företags administration'})).toHaveCount(0);
  await page.getByRole('button',{name:'Annonsunderlag för Fixture AB',exact:true}).click();await expect(page.getByText('Unika publiceringar under vald månad')).toBeVisible();await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByRole('region',{name:'Valt företags administration'})).toHaveCount(0);assert.equal(await page.evaluate(()=>window.calls.length),1);
 }finally{await page.close();}
});

test('mobile dealer and account actions remain inside their visible cards without horizontal scrolling',async()=>{
 const page=await setup({accountRows:[makeAccount()]});try{
  await page.setViewportSize({width:320,height:1000});await expect(page.getByRole('button',{name:'Fakturering för Fixture AB',exact:true})).toBeInViewport();await expect(page.getByRole('button',{name:'Hantera status för Fixture AB',exact:true})).toBeInViewport();
  assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
  await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByRole('button',{name:'Granska konto new@example.invalid',exact:true}).scrollIntoViewIfNeeded();await expect(page.getByRole('button',{name:'Granska konto new@example.invalid',exact:true})).toBeInViewport();
  const fits=await page.getByLabel('Visa konton').evaluate(element=>element.clientWidth>=180&&element.getBoundingClientRect().right<=innerWidth);assert.equal(fits,true);assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
 }finally{await page.close();}
});

test('account email search retains applied query for pagination and resets cursor when search or status changes',async()=>{
 const a=makeAccount({email:'one@example.test'}),b=makeAccount({userId:NEXT,email:'two@example.test'});
 const page=await setup({accountRows:[a,b]});try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByLabel('Sök namn, organisationsnummer eller e-post').fill(' EXAMPLE.TEST ');
  await page.evaluate(a=>window.fixture.accountResponses.push({ok:true,accounts:[a],nextPageKey:'bound-cursor'}),a);
  await page.getByRole('button',{name:'Uppdatera konton',exact:true}).click();await expect(page.getByRole('button',{name:'Läs in fler konton'})).toBeVisible();
  await page.getByLabel('Sök namn, organisationsnummer eller e-post').fill('unsubmitted');await page.evaluate(b=>window.fixture.accountResponses.push({ok:true,accounts:[b],nextPageKey:null}),b);await page.getByRole('button',{name:'Läs in fler konton'}).click();
  let calls=await page.evaluate(()=>window.fixture.accountListCalls);assert.equal(calls.at(-1).search,'example.test');assert.equal(calls.at(-1).pageKey,'bound-cursor');
  await page.getByLabel('Visa konton').selectOption('all');await expect(page.getByText('Inga konton i denna vy',{exact:true})).toBeVisible();calls=await page.evaluate(()=>window.fixture.accountListCalls);assert.equal(calls.at(-1).filter,'all');assert.equal(calls.at(-1).search,'unsubmitted');assert.equal(calls.at(-1).pageKey,null);
  await page.getByLabel('Sök namn, organisationsnummer eller e-post').fill('ONE@EXAMPLE');await page.getByRole('button',{name:'Uppdatera konton',exact:true}).click();await expect(page.getByRole('button',{name:'Visa företag för one@example.test',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Visa företag för two@example.test',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Företag',exact:true}).click();await page.getByRole('button',{name:'Konton',exact:true}).click();await expect(page.getByLabel('Visa konton')).toHaveValue('all');await expect(page.getByLabel('Sök namn, organisationsnummer eller e-post')).toHaveValue('one@example');calls=await page.evaluate(()=>window.fixture.accountListCalls);assert.equal(calls.at(-1).search,'one@example');assert.equal(calls.at(-1).pageKey,null);
 }finally{await page.close();}
});

test('mobile application cards retain table semantics and exactly one visible detail action per application',async()=>{
 const application={...invitationApplication,name:'Sökande med långt namn',email:'mycket.langt.kontonamn.som.maste.brytas@example.test',company:'Bilföretag med mycket långt företagsnamn och verksamhetsbeskrivning'};
 const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}]});try{
  await page.setViewportSize({width:320,height:900});await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();const table=page.getByRole('table',{name:'Ansökningar till Trafexa'});assert.equal(await table.getByRole('columnheader').count(),6);assert.equal(await table.getByRole('row').count(),2);assert.equal(await table.getByRole('cell').count(),6);await expect(table.getByRole('button',{name:/Visa ansökan/})).toHaveCount(1);const rect=await table.getByRole('button').boundingBox();assert.ok(rect.x>=0&&rect.x+rect.width<=320);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await table.getByRole('button').click();await expect(page.getByRole('heading',{name:'Ansökan från Sökande med långt namn'})).toBeVisible();
 }finally{await page.close();}
});

test('application detail presentation stays readable at mobile and desktop widths', async () => {
 const application={id:COMPANY,name:'Anna Andersson',email:'anna.andersson@bilhandlaren.example.test',phone:'+46701234567',company:'Stockholms Bilhandel & Motor AB',organisationNumber:'5561234567',seeking:['system','advertising','dealer_network'],message:'Vi vill samla annonsering och försäljning i Trafexa.\nVi har två anläggningar och önskar hjälp att komma igång.',status:'new',version:1,privacyVersion:'2026-10-14',privacyAcknowledgedAt:'2026-10-14T08:00:00Z',createdAt:'2026-10-14T08:00:00Z'};
 for (const width of [320,390,1440]) {
  const page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}]});
  try {
   await page.setViewportSize({width,height:1000});
   await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
   await page.getByRole('button',{name:/Visa ansökan/}).click();
   await expect(page.getByRole('heading',{name:'Ansökan från Anna Andersson'})).toBeFocused();
   await expect(page.getByRole('region',{name:'Inkomna ansökningar'})).toHaveCount(0);
   for(const heading of ['Företag och kontakt','Önskemål och meddelande','Handläggningshistorik','Handlägg ansökan','Integritet och personuppgifter']) await expect(page.getByRole('heading',{name:heading,exact:true})).toBeVisible();
   const detail=page.getByRole('region',{name:'Ansökan från Anna Andersson'});
   const layout=await detail.locator('.admin-application-layout').evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,font:getComputedStyle(el.querySelector('dd')).fontSize}));
   assert.equal(layout.columns,width===1440?2:1);assert.equal(layout.font,'14px');
   await expect(page.getByRole('heading',{name:'Godkänn ansökan och bjud in'})).toBeVisible();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   if(process.env.TRAFEXA_APPLICATION_SCREENSHOTS){await mkdir(process.env.TRAFEXA_APPLICATION_SCREENSHOTS,{recursive:true});await page.screenshot({path:resolve(process.env.TRAFEXA_APPLICATION_SCREENSHOTS,`application-${width}.png`),fullPage:true});}
   await page.getByLabel('Motivering för kontogodkännande').fill('Kontaktperson och bolagsuppgifter har granskats.');
   await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
   const approval=page.getByRole('region',{name:'Godkänn ansökan och bjud in'});
   await expect(approval.getByRole('heading',{name:'Kontrollera före godkännande'})).toBeVisible();
   await expect(approval.getByText(application.email,{exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
   if(process.env.TRAFEXA_APPLICATION_SCREENSHOTS) await page.screenshot({path:resolve(process.env.TRAFEXA_APPLICATION_SCREENSHOTS,`application-review-${width}.png`),fullPage:true});
   await page.getByRole('button',{name:/Tillbaka till ansökningar/}).click();
   await expect(page.getByRole('button',{name:'Visa ansökan från Anna Andersson',exact:true})).toBeFocused();
   assert.equal(await page.evaluate(()=>window.fixture.applicationStatusCalls.length+window.fixture.invitationCalls.length+window.fixture.eraseCalls.length),0);
  } finally {await page.close();}
 }
});

test('company status conflict clears stale confirmation and requires fresh review with a new request', async () => {
 const fresh={...makeCompany(),status:'suspended'};
 const page=await setup({statusResponses:[{ok:false,code:'conflict',message:'Företagsstatusen har ändrats. Granska aktuell information.'}],listResponses:[{ok:true,companies:[fresh],nextPageKey:null}]});
 try {
  await page.getByRole('button',{name:/Hantera status/}).click();
  await page.getByLabel('Motivering (obligatorisk)').fill('Granskat underlag');
  await page.getByRole('button',{name:'Granska ändring'}).click();
  await page.getByRole('button',{name:'Bekräfta avstängning'}).click();
  await expect(page.getByRole('alert')).toContainText('Granska aktuell');
  await expect(page.getByRole('button',{name:'Bekräfta avstängning'})).toHaveCount(0);
  await expect(page.getByRole('cell',{name:'Avstängt',exact:true})).toBeVisible();
  await page.getByRole('button',{name:/Hantera status/}).click();
  await page.getByLabel('Motivering (obligatorisk)').fill('Granskat underlag');
  await page.getByRole('button',{name:'Granska ändring'}).click();
  await page.getByRole('button',{name:'Bekräfta aktivering'}).click();
  const f=await page.evaluate(()=>window.fixture);
  assert.equal(f.statusCalls.length,2);assert.notEqual(f.statusCalls[0].requestId,f.statusCalls[1].requestId);assert.equal(f.statusCalls[1].expectedStatus,'suspended');
 } finally {await page.close();}
});

test('company status conflict preserves failed refresh error and removes stale action controls', async () => {
 const page=await setup({statusResponses:[{ok:false,code:'conflict',message:'Gammal status.'}],listResponses:[{ok:false,code:'unavailable',message:'Aktuella företag kunde inte verifieras.'}]});
 try {
  await page.getByRole('button',{name:/Hantera status/}).click();await page.getByLabel('Motivering (obligatorisk)').fill('Granskat underlag');await page.getByRole('button',{name:'Granska ändring'}).click();await page.getByRole('button',{name:'Bekräfta avstängning'}).click();
  await expect(page.getByRole('alert')).toHaveText('Aktuella företag kunde inte verifieras.');await expect(page.getByRole('button',{name:/Bekräfta avstängning|Hantera status/})).toHaveCount(0);
 } finally {await page.close();}
});

test('new company search closes prior company detail and unmounts private membership data', async () => {
 const page=await setup({listResponses:[{ok:true,companies:[makeCompany(NEXT,'Andra AB')],nextPageKey:null}]});
 try {
  await page.evaluate(companyId=>{window.fixture.memberPage={companyId,companyName:'Fixture AB',companyStatus:'active',actorUserId:'30000000-0000-4000-8000-000000000001',teamVersion:1,members:[],nextPageKey:null};},COMPANY);
  await page.getByRole('button',{name:'Medlemmar för Fixture AB',exact:true}).click();await expect(page.getByRole('heading',{name:'Medlemmar för Fixture AB',exact:true})).toBeVisible();
  await page.getByLabel('Sök företag eller organisationsnummer').fill('Andra');await page.getByRole('button',{name:'Sök',exact:true}).click();
  await expect(page.getByRole('cell',{name:'Andra AB 5561234567',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'Valt företags administration'})).toHaveCount(0);await expect(page.getByRole('region',{name:'Företagets medlemskap'})).toHaveCount(0);
 } finally {await page.close();}
});

const lifecycleInvitation = { id: '50000000-0000-4000-8000-000000000001', applicationId: COMPANY, applicationVersion: 2, actorUserId: '30000000-0000-4000-8000-000000000001', requestId: '60000000-0000-4000-8000-000000000001', reason: 'Tidigare granskning.', status: 'created', userId: '80000000-0000-4000-8000-000000000001' };
function lifecycleRead(state = 'sent', overrides = {}) {
 return { ok: true, invitation: lifecycleInvitation, lifecycle: { applicationVersion: 3, delivery: { id: '70000000-0000-4000-8000-000000000001', state, attemptCount: 1, firstAttemptAt: '2026-10-18T09:00:00Z', updatedAt: '2026-10-18T09:00:01Z', canRetry: false }, account: { emailVerified: false, approvalStatus: 'approved' }, canRenew: false, ...overrides } };
}
async function openLifecycle(page) {
 await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
 await page.getByRole('button',{name:/Visa ansökan/}).click();
 await expect(page.getByRole('button',{name:'Uppdatera kontoinbjudans status'})).toBeVisible();
}
test('persisted invitation distinguishes provider acceptance, email verification and account access after case status change',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead(),lifecycleRead('sent',{account:{emailVerified:true,approvalStatus:'approved'}})]});
 try {
  await openLifecycle(page);
  await expect(page.getByText('Mottaget av mejltjänsten',{exact:true})).toBeVisible();
  await expect(page.getByText('E-post ej bekräftad',{exact:true})).toBeVisible();
  await expect(page.getByText('Mejltjänstens mottagande bekräftar inte leverans till inkorgen.')).toBeVisible();
  await expect(page.getByText(/Den tidigare granskningen kan inte användas/)).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Uppdatera kontoinbjudans status'}).click();
  await expect(page.getByText('E-post bekräftad',{exact:true})).toBeVisible();
  assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
 }finally{await page.close();}
});
test('unknown and rejected invitation delivery remain visible without offering ordinary retry',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead('unknown'),lifecycleRead('rejected')]});
 try {
  await openLifecycle(page);await expect(page.getByText('Okänt utskicksresultat',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Granska förnyelse',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Uppdatera kontoinbjudans status'}).click();
  await expect(page.getByText('Utskicket avvisades',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
 }finally{await page.close();}
});
test('refresh discards stale invitation controls and fails closed until status can be read again',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead('sent',{canRenew:true}),{throw:true},{ok:true,invitation:null}]});
 try {
  await openLifecycle(page);await page.getByLabel('Motivering för förnyelse').fill('Fel adress kontrollerad.');
  await page.getByRole('button',{name:'Granska förnyelse'}).click();
  await page.getByRole('button',{name:'Uppdatera kontoinbjudans status'}).click();
  await expect(page.getByRole('form',{name:'Förnya kontoinbjudan'})).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('Kontoinbjudans status kunde inte läsas in');
  await page.getByRole('button',{name:'Kontrollera kontoinbjudan igen'}).click();
  await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue('');
  await expect(page.getByLabel('Motivering för kontogodkännande')).toBeEnabled();
 }finally{await page.close();}
});
test('renewal requires separate review and explicit old-link invalidation and blocks competing admin changes',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead('sent',{canRenew:true}),lifecycleRead('unknown')]});
 try {
  await page.evaluate(()=>{window.fixture.renewResponses=[{hold:true}];});await openLifecycle(page);
  await page.getByLabel('Motivering för förnyelse').fill('Kunden behöver en ny länk.');
  await page.getByRole('button',{name:'Granska förnyelse'}).click();
  await expect(page.getByRole('heading',{name:'Förnya kontoinbjudan',exact:true})).toBeFocused();
  for(const width of [320,375,768]) { await page.setViewportSize({width,height:900}); assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true); }
  await expect(page.getByRole('button',{name:'Bekräfta och skicka ny kontoinbjudan'})).toBeDisabled();
  assert.equal(await page.evaluate(()=>window.fixture.renewCalls?.length??0),0);
  await page.getByRole('checkbox',{name:/Jag bekräftar att den tidigare aktiveringslänken/}).check();
  await page.getByRole('button',{name:'Bekräfta och skicka ny kontoinbjudan'}).click();
  await page.waitForFunction(()=>typeof window.releaseRenewal==='function');
  await expect(page.getByLabel('Ny handläggningsstatus')).toBeDisabled();
  await expect(page.getByRole('button',{name:/Tillbaka till ansökningar/})).toBeDisabled();
  await page.evaluate(()=>window.releaseRenewal({ok:true,status:'unknown',invitationId:'50000000-0000-4000-8000-000000000001',email:window.fixture.application.email}));
  await expect(page.getByText('Okänt utskicksresultat',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Granska förnyelse'})).toHaveCount(0);
  await expect(page.getByLabel('Ny handläggningsstatus')).toBeEnabled();
  const [call]=await page.evaluate(()=>window.fixture.renewCalls);
  assert.equal(call.invitationId,lifecycleInvitation.id);assert.equal(call.expectedVersion,3);assert.equal(call.expectedDeliveryId,'70000000-0000-4000-8000-000000000001');assert.equal(call.acknowledged,true);assert.equal(call.invalidatesPreviousLink,true);assert.equal(call.reason,'Kunden behöver en ny länk.');
  assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
 }finally{await page.close();}
});
test('failed renewal retains the exact reviewed request for deliberate retry after a fresh lifecycle read',async()=>{
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead('sent',{canRenew:true}),lifecycleRead('sent',{canRenew:true}),lifecycleRead('sent')]});
 try {
  await page.evaluate(()=>{window.fixture.renewResponses=[{throw:true}];});await openLifecycle(page);
  await page.getByLabel('Motivering för förnyelse').fill('Kunden behöver en ny länk.');await page.getByRole('button',{name:'Granska förnyelse'}).click();
  await page.getByRole('checkbox',{name:/Jag bekräftar att den tidigare aktiveringslänken/}).check();await page.getByRole('button',{name:'Bekräfta och skicka ny kontoinbjudan'}).click();
  await expect(page.getByRole('alert')).toContainText('samma begäran');
  await expect(page.getByRole('button',{name:'Kontrollera samma begäran',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Kontrollera samma begäran',exact:true}).click();
  await expect(page.getByRole('button',{name:'Granska förnyelse'})).toHaveCount(0);
  const calls=await page.evaluate(()=>window.fixture.renewCalls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
 }finally{await page.close();}
});

 test('a changed renewal generation clears the previous acknowledgement before another reviewed renewal',async()=>{
 const changed=lifecycleRead('rejected',{canRenew:true});changed.lifecycle.delivery.id='70000000-0000-4000-8000-000000000002';
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[lifecycleRead('sent',{canRenew:true}),changed,changed]});
 try {
  await page.evaluate(()=>{window.fixture.renewResponses=[{throw:true},{ok:false,code:'conflict'}];});await openLifecycle(page);
  await page.getByLabel('Motivering för förnyelse').fill('Ny länk efter granskning.');await page.getByRole('button',{name:'Granska förnyelse'}).click();
  await page.getByRole('checkbox',{name:/Jag bekräftar att den tidigare aktiveringslänken/}).check();await page.getByRole('button',{name:'Bekräfta och skicka ny kontoinbjudan'}).click();
  await expect(page.getByText('Utskicket avvisades',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Granska förnyelse'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Bekräfta och skicka ny kontoinbjudan'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Granska förnyelse'})).toBeDisabled();
  await page.getByRole('button',{name:'Kontrollera samma begäran',exact:true}).click();
  await page.getByRole('button',{name:'Granska förnyelse'}).click();
  await expect(page.getByRole('checkbox',{name:/Jag bekräftar att den tidigare aktiveringslänken/})).not.toBeChecked();
  const calls=await page.evaluate(()=>window.fixture.renewCalls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
 }finally{await page.close();}
});

test('an expired unconsumed approval intent can be explicitly reviewed again without claiming that the activation link expired',async()=>{
 const expired={...lifecycleInvitation,applicationVersion:3,status:'expired',userId:null};
 const initial=lifecycleRead('not_started',{delivery:{id:null,state:'not_started',attemptCount:0,firstAttemptAt:null,updatedAt:null,canRetry:true},account:{emailVerified:null,approvalStatus:null}});initial.invitation=expired;
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[initial]});
 try{
  await openLifecycle(page);await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
  await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();
  await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  const calls=await page.evaluate(()=>window.fixture.invitationCalls);assert.equal(calls.length,1);assert.equal(calls[0].requestId,expired.requestId);
  await expect(page.getByText(/aktiveringslänken har gått ut/i)).toHaveCount(0);
 }finally{await page.close();}
});

function staleApprovalRead(){const value=lifecycleRead('not_started',{delivery:{id:null,state:'not_started',attemptCount:0,firstAttemptAt:null,updatedAt:null,canRetry:true},account:{emailVerified:null,approvalStatus:null}});value.invitation={...lifecycleInvitation,status:'prepared',userId:null};return value;}
test('changed case handling requires a new editable approval review and fresh nonce before creating an unconsumed invitation',async()=>{
 const initial=staleApprovalRead(),page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[initial]});
 try{
  await openLifecycle(page);await expect(page.getByText(/Handläggningen har ändrats sedan det tidigare godkännandet/)).toBeVisible();
  await expect(page.getByLabel('Motivering för kontogodkännande')).toBeEnabled();await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue('');
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  await page.getByLabel('Motivering för kontogodkännande').fill('Ny granskning av aktuell handläggning.');await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
  await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
  await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  const [call]=await page.evaluate(()=>window.fixture.invitationCalls);assert.notEqual(call.requestId,initial.invitation.requestId);assert.equal(call.expectedVersion,3);assert.equal(call.reason,'Ny granskning av aktuell handläggning.');
 }finally{await page.close();}
});
test('lost replacement approval response preserves the new review nonce and reloads its durable replacement without reverting to the old approval',async()=>{
 const initial=staleApprovalRead(),updated=staleApprovalRead();updated.invitation={...initial.invitation,applicationVersion:3,reason:'Ny aktuell granskning.',requestId:'20000000-0000-4000-8000-000000000001'};
 const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],invitationReadResponses:[initial,initial,updated,updated,updated],invitationResponses:[{throw:true},{throw:true},{ok:false,code:'conflict'}]});
 try{
  await openLifecycle(page);await page.getByLabel('Motivering för kontogodkännande').fill('Ny aktuell granskning.');await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
  await page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'}).check();await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('samma begäran');await expect(page.getByRole('button',{name:'Kontrollera samma begäran',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Kontrollera samma begäran',exact:true}).click();
  await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue(updated.invitation.reason);await expect(page.getByText(/Handläggningen har ändrats sedan det tidigare godkännandet/)).toHaveCount(0);
  const calls=await page.evaluate(()=>window.fixture.invitationCalls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);assert.notEqual(calls[0].requestId,initial.invitation.requestId);
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Kontrollera samma begäran',exact:true}).click();
  const allCalls=await page.evaluate(()=>window.fixture.invitationCalls);assert.equal(allCalls.length,3);assert.deepEqual(allCalls[1],allCalls[2]);
  await page.getByRole('button',{name:'Uppdatera kontoinbjudans status'}).click();await expect(page.getByLabel('Motivering för kontogodkännande')).toBeDisabled();await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue(updated.invitation.reason);await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();await expect(page.getByRole('checkbox',{name:'Jag har granskat ansökan och godkänner kontot för invited@example.test.'})).not.toBeChecked();
 }finally{await page.close();}
});

test('global advertising invoices are a lazy real child tab and ordinary read errors keep parent navigation usable',async()=>{
 const page=await setup({overviewTab:true});
 try{
  assert.equal(await page.evaluate(()=>window.fixture.receivablesCalls?.length??0),0);
  await page.getByRole('button',{name:'Företag',exact:true}).click();assert.equal(await page.evaluate(()=>window.fixture.receivablesCalls?.length??0),0);
  await page.getByRole('button',{name:'Annonsfakturor',exact:true}).click();await page.waitForFunction(()=>window.fixture.receivablesCalls?.length===1);
  await expect(page.getByRole('button',{name:'Annonsfakturor',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('alert')).toContainText('Avstämningsöversikten kunde inte läsas in.');
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByText('Fixture AB',{exact:true})).toBeVisible();
 }finally{await page.close();}
});
test('global advertising invoice denial clears cached parent companies and disables every administration view',async()=>{
 const page=await setup();
 try{
  await page.evaluate(()=>{window.fixture.receivablesResponses=[{ok:false,code:'access_denied',message:'Aktuell superadminåtkomst saknas.'}];});
  await page.getByRole('button',{name:'Annonsfakturor',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Aktuell superadminåtkomst saknas.');
  await expect(page.getByText('Fixture AB',{exact:true})).toHaveCount(0);
  for(const label of ['Översikt','Företag','Inkomna ansökningar','Konton','Annonsfakturor'])await expect(page.getByRole('button',{name:label,exact:true})).toBeDisabled();
 }finally{await page.close();}
});
test('leaving the finance tab discards a late private response and retains accessible navigation at mobile widths',async()=>{
 const page=await setup();
 try{
  await page.evaluate(()=>{window.fixture.receivablesResponses=[{hold:true}];});
  await page.getByRole('button',{name:'Annonsfakturor',exact:true}).click();await page.waitForFunction(()=>typeof window.releaseReceivables==='function');
  for(const width of [320,375,768]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}
  await page.getByRole('button',{name:'Företag',exact:true}).click();
  await page.evaluate(()=>window.releaseReceivables({ok:false,code:'access_denied',message:'Late private denial must be discarded'}));
  await expect(page.getByText('Fixture AB',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Annonsfakturor',exact:true})).toBeEnabled();
  await expect(page.getByText('Late private denial must be discarded')).toHaveCount(0);
 }finally{await page.close();}
});

test('actual financial CSV work locks parent tab navigation only until its response finishes',async()=>{
 const page=await setup(),row=receivableItem(),actor='30000000-0000-4000-8000-000000000001';
 try{
  await page.evaluate(({receivables,invoice,payment})=>{
   window.fixture.receivablesResponses=[{ok:true,page:receivables}];window.fixture.receivablesInvoice=invoice;window.fixture.enableReceivablesPayment=true;
   window.paymentPage=payment;window.paymentCalls=[];window.paymentReads=[];window.paymentWrites=[];window.paymentLookups=[];window.paymentSaved={};window.paymentExports=[{hold:true}];
  },{receivables:receivablesPage({actorUserId:actor,items:[row]}),invoice:receivableInvoice(row),payment:{...receivablePayment(row),actorUserId:actor}});
  await page.getByRole('button',{name:'Annonsfakturor',exact:true}).click();
  await page.getByRole('button',{name:new RegExp(`Visa faktura ${row.invoiceNumber}`)}).click();
  await page.getByRole('button',{name:'Exportera avstämningsunderlag (CSV)',exact:true}).click();await page.waitForFunction(()=>typeof window.releasePaymentExport==='object');
  for(const label of ['Översikt','Företag','Inkomna ansökningar','Konton','Annonsfakturor'])await expect(page.getByRole('button',{name:label,exact:true})).toBeDisabled();
  await page.evaluate(()=>window.releasePaymentExport.resolve({ok:false,code:'unavailable',message:'Det aktiva CSV-anropet är avslutat; uppdatera och försök igen.'}));
  await expect(page.getByRole('alert')).toContainText('Det aktiva CSV-anropet är avslutat');
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByText('Fixture AB',{exact:true})).toBeVisible();
 }finally{await page.close();}
});

test('actual payment mutation locks parent navigation and an unknown completed result releases it without retrying on leave',async()=>{
 const page=await setup(),row=receivableItem(),actor='30000000-0000-4000-8000-000000000001';
 try{
  await page.evaluate(({receivables,invoice,payment})=>{
   window.fixture.receivablesResponses=[{ok:true,page:receivables}];window.fixture.receivablesInvoice=invoice;window.fixture.enableReceivablesPayment=true;
   window.paymentPage=payment;window.paymentCalls=[];window.paymentReads=[];window.paymentWrites=[{hold:true}];window.paymentLookups=[];window.paymentSaved={};window.paymentExports=[];
  },{receivables:receivablesPage({actorUserId:actor,items:[row]}),invoice:receivableInvoice(row),payment:{...receivablePayment(row),actorUserId:actor}});
  await page.getByRole('button',{name:'Annonsfakturor',exact:true}).click();await page.getByRole('button',{name:`Visa faktura ${row.invoiceNumber}`,exact:true}).click();
  await page.getByRole('button',{name:'Registrera mottagen betalning',exact:true}).click();
  await page.getByLabel('Bankhändelsens unika transaktions-ID',{exact:true}).fill('SYNTHETIC/PARENT-1');await page.getByLabel('Mottaget belopp, kr',{exact:true}).fill('125,00');await page.getByLabel('Bankreferens / OCR',{exact:true}).fill('Syntetisk OCR');await page.getByLabel('Bokföringsdag i bankunderlaget',{exact:true}).fill('2026-10-17');await page.getByLabel('Motivering och kontrollerat underlag',{exact:true}).fill('Granskad syntetisk avstämning');
  await page.getByRole('button',{name:'Granska registreringen',exact:true}).click();await page.getByRole('checkbox',{name:'Jag har granskat bankunderlaget, fakturan, beloppet och datumet och bekräftar denna administrativa registrering.',exact:true}).check();await page.getByRole('button',{name:'Bekräfta mottagen betalning',exact:true}).click();
  await page.waitForFunction(()=>typeof window.releasePayment==='object');
  for(const label of ['Översikt','Företag','Inkomna ansökningar','Konton','Annonsfakturor'])await expect(page.getByRole('button',{name:label,exact:true})).toBeDisabled();
  await page.evaluate(()=>window.releasePayment.resolve({ok:false,code:'unavailable',message:'Resultatet behöver kontrolleras med samma begäran.'}));
  await expect(page.getByRole('button',{name:'Försök samma bekräftelse igen',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByText('Fixture AB',{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.paymentCalls.filter(call=>call.kind==='register').length),1);
 }finally{await page.close();}
});


for(const [operation,width] of [['write',320],['export',390],['export',1440]])test(`company invoice ${operation} at ${width}px locks every enclosing admin and financial navigation until the result is known`,async()=>{
 const page=await setup();try{
  await page.setViewportSize({width,height:844});
  await page.evaluate(values=>{Object.assign(window,values);window.fixture.enableReceivablesPayment=true;window.paymentCalls=[];window.paymentReads=[];window.paymentWrites=[];window.paymentExports=[];window.paymentSaved={};},companyInvoiceFixtures(COMPANY,'30000000-0000-4000-8000-000000000001'));
  await page.getByRole('button',{name:'Fakturering för Fixture AB',exact:true}).click();
  await page.getByLabel('Avstämningsmånad').fill('2026-09');
  await page.getByRole('button',{name:'Visa faktureringsuppgifter och utkast',exact:true}).click();
  await page.getByRole('button',{name:'Visa sparat utkast version 1',exact:true}).click();
  await page.getByRole('button',{name:'Visa moms- och betalningsunderlag',exact:true}).click();
  await page.getByRole('button',{name:'Visa granskat underlag version 1',exact:true}).click();
  await page.getByRole('button',{name:'Visa fakturering och nummerserie',exact:true}).click();
  await page.getByRole('button',{name:'Visa den utfärdade fakturan',exact:true}).click();
  await page.getByRole('button',{name:'Visa betalningsavstämning',exact:true}).click();
  if(operation==='write'){
   await page.getByRole('button',{name:'Registrera mottagen betalning',exact:true}).click();
   await page.getByLabel('Bankhändelsens unika transaktions-ID').fill('bank-test-chain-001');
   await page.getByLabel('Mottaget belopp, kr').fill('50');
   await page.getByLabel('Bankreferens / OCR',{exact:true}).fill('OCR-001');
   await page.getByLabel('Motivering och kontrollerat underlag').fill('Kontrollerat bankunderlag');
   await page.getByRole('button',{name:'Granska registreringen',exact:true}).click();
   await page.getByRole('checkbox',{name:'Jag har granskat bankunderlaget, fakturan, beloppet och datumet och bekräftar denna administrativa registrering.'}).check();
   await page.evaluate(()=>window.paymentWrites.push({hold:true}));
   await page.getByRole('button',{name:'Bekräfta mottagen betalning',exact:true}).click();
   await page.waitForFunction(()=>!!window.releasePayment);
  }else{
   await page.evaluate(()=>window.paymentExports.push({hold:true}));
   await page.getByRole('button',{name:'Exportera avstämningsunderlag (CSV)',exact:true}).click();
   await page.waitForFunction(()=>!!window.releasePaymentExport);
  }
  for(const name of ['Annonsfakturor','Konton','Stäng företagsvy','Medlemmar','Fakturering','Uppdatera prisunderlag','Dölj faktureringsuppgifter och utkast','Uppdatera faktureringsuppgifter','Visa sparat utkast version 1','Dölj moms- och betalningsunderlag','Uppdatera moms- och betalningsunderlag','Visa granskat underlag version 1','Dölj fakturering och nummerserie','Uppdatera fakturering','Visa den utfärdade fakturan','Dölj betalningsavstämning'])await expect(page.getByRole('button',{name,exact:true})).toBeDisabled();
  await expect(page.getByLabel('Avstämningsmånad')).toBeDisabled();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const paymentPanel=page.getByRole('region',{name:'Fakturans betalningsavstämning',exact:true});
  const paymentWidth=await paymentPanel.evaluate(element=>element.getBoundingClientRect().width);
  assert.equal(await paymentPanel.evaluate(element=>getComputedStyle(element).paddingLeft),width<=760?'0px':'20px');
  assert.ok(paymentWidth>=240,`Nested payment panel must retain a usable mobile width, got ${paymentWidth}px`);
  await page.getByRole('region',{name:'Fakturans betalningsavstämning',exact:true}).screenshot({path:`/tmp/trafexa-company-invoice-${operation}-pending-${width}.png`});
  await page.getByRole('navigation',{name:'Företagets administrationsvyer',exact:true}).screenshot({path:`/tmp/trafexa-company-invoice-${operation}-pending-admin-nav-${width}.png`});
  await page.getByRole('button',{name:'Stäng företagsvy',exact:true}).evaluate(button=>button.click());
  await expect(page.getByRole('region',{name:'Fakturans betalningsavstämning'})).toBeVisible();
  if(operation==='write'){
   await page.evaluate(()=>window.releasePayment.reject(Error('Lost response')));
   await expect(page.getByRole('button',{name:'Försök samma bekräftelse igen',exact:true})).toBeVisible();
   await expect(page.getByRole('button',{name:'Stäng företagsvy',exact:true})).toBeEnabled();
   await page.getByRole('button',{name:'Försök samma bekräftelse igen',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Faktura TFX-2026-000001 · Delbetald',exact:true})).toBeVisible();
   const calls=await page.evaluate(()=>window.paymentCalls.filter(call=>call.kind==='register'));assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
  }else{
   await page.evaluate(()=>window.releasePaymentExport.reject(Error('Unavailable export')));
   await expect(page.getByRole('alert')).toContainText('CSV-exporten kunde inte slutföras');
   await expect(page.getByRole('button',{name:'Stäng företagsvy',exact:true})).toBeEnabled();
  }
  await page.getByRole('button',{name:'Stäng företagsvy',exact:true}).click();
  await expect(page.getByRole('region',{name:'Valt företags administration'})).toHaveCount(0);
 }finally{await page.close();}
});


test('pending account decision locks parent navigation and every query control, then unknown response keeps exact reviewed nonce',async()=>{
 const account=makeAccount(),page=await setup({accountRows:[account],accountResponses:[{ok:true,accounts:[account],nextPageKey:'next-fixture-page'}],accountStatusResponses:[{hold:true}]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();
  await page.getByLabel('Sök namn, organisationsnummer eller e-post').fill('new');
  await page.getByRole('button',{name:/Granska konto new/}).click();
  await page.getByLabel('Motivering för kontobeslut').fill('Kontrollerad ansökan');
  await page.getByRole('button',{name:'Granska beslut',exact:true}).click();
  await page.getByRole('button',{name:'Bekräfta kontobeslut',exact:true}).click();
  await page.waitForFunction(()=>typeof window.releaseAccountStatus==='function');
  for(const label of ['Översikt','Företag','Inkomna ansökningar','Konton','Annonsfakturor','Uppdatera konton','Rensa sökning','Läs in fler konton','Visa inkomna ansökningar','Visa företag för new@example.invalid'])await expect(page.getByRole('button',{name:label,exact:true})).toBeDisabled();
  await expect(page.getByLabel('Sök namn, organisationsnummer eller e-post')).toBeDisabled();await expect(page.getByLabel('Visa konton')).toBeDisabled();
  // Invoke the navigation listener despite its disabled DOM state: the ref guard
  // must also protect handlers before React has committed a disabled button.
  await page.evaluate(()=>{const button=[...document.querySelectorAll('button')].find(e=>e.textContent==='Företag');Object.values(button).find(v=>v&&typeof v==='object'&&typeof v.onClick==='function').onClick();});
  await expect(page.getByRole('heading',{name:'Bekräfta kontobeslut'})).toBeVisible();
  await page.evaluate(()=>window.releaseAccountStatus({throw:true}));
  await expect(page.getByRole('alert')).toContainText('samma uppgifter');
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Kontrollera samma kontobeslut',exact:true}).click();
  await expect(page.getByText('Kontobeslutet har registrerats. Listan visar aktuell åtkomst.')).toBeVisible();
  const calls=await page.evaluate(()=>window.fixture.accountStatusCalls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
 }finally{await page.close();}
});
test('confirmed account receipt keeps navigation locked until fresh status read finishes and denial clears every private view',async()=>{
 const account=makeAccount(),page=await setup({accountRows:[account],accountResponses:[{ok:true,accounts:[account],nextPageKey:null},{wait:true,result:{ok:false,code:'access_denied',message:'Åtkomsten återkallad under statuskontroll.'}}]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();await page.getByRole('button',{name:/Granska konto new/}).click();await page.getByLabel('Motivering för kontobeslut').fill('Granskat konto');await page.getByRole('button',{name:'Granska beslut',exact:true}).click();await page.getByRole('button',{name:'Bekräfta kontobeslut',exact:true}).click();
  await page.waitForFunction(()=>typeof window.resolveAccountList==='function');
  await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();
  await page.evaluate(()=>window.resolveAccountList());
  await expect(page.getByRole('alert')).toContainText('inte längre');
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Annonsfakturor',exact:true})).toBeDisabled();
 }finally{await page.close();}
});


function unpreparedApplicationRead(version){return{ok:true,invitation:null,lifecycle:{applicationVersion:version,delivery:{id:null,state:'not_started',attemptCount:0,firstAttemptAt:null,updatedAt:null,canRetry:false},account:{emailVerified:null,approvalStatus:null},canRenew:false}};}
test('first approval blocks an application already changed before any invitation exists and reload requires a fresh unchecked review',async()=>{
 const changed={...invitationApplication,version:4,status:'in_review'},page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],detailResponses:[{ok:true,application:invitationApplication,audit:[]},{ok:true,application:changed,audit:[]}],invitationReadResponses:[unpreparedApplicationRead(4),unpreparedApplicationRead(4)]});
 try{
  await openLifecycle(page);await expect(page.getByText(/Ansökan har ändrats sedan den öppnades/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  await expect(page.getByLabel('Motivering för kontogodkännande')).toBeDisabled();assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);
  await page.getByRole('button',{name:'Läs in aktuell ansökan',exact:true}).click();
  await expect(page.getByText(/Ansökan har ändrats sedan den öppnades/)).toHaveCount(0);
  await page.getByLabel('Motivering för kontogodkännande').fill('Granskat aktuellt underlag');await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:/Jag har granskat ansökan och godkänner/})).not.toBeChecked();
  await expect(page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true})).toBeDisabled();
 }finally{await page.close();}
});
test('first approval CAS conflict removes stale confirmation and current application review sends a fresh nonce and version',async()=>{
 const changed={...invitationApplication,version:4,status:'contacted'},page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],detailResponses:[{ok:true,application:invitationApplication,audit:[]},{ok:true,application:changed,audit:[]}],invitationReadResponses:[unpreparedApplicationRead(3),unpreparedApplicationRead(4),unpreparedApplicationRead(4),unpreparedApplicationRead(4)],invitationResponses:[{ok:false,code:'conflict'}]});
 try{
  await openLifecycle(page);await page.getByLabel('Motivering för kontogodkännande').fill('Första granskningen');await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();await page.getByRole('checkbox',{name:/Jag har granskat ansökan och godkänner/}).check();await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await expect(page.getByText(/Ansökan har ändrats sedan den öppnades/)).toBeVisible();await expect(page.getByRole('checkbox',{name:/Jag har granskat ansökan och godkänner/})).toHaveCount(0);await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Läs in aktuell ansökan',exact:true}).click();await expect(page.getByLabel('Motivering för kontogodkännande')).toHaveValue('');await page.getByLabel('Motivering för kontogodkännande').fill('Ny granskning av uppdaterad ansökan');await page.getByRole('button',{name:'Granska godkännande',exact:true}).click();await expect(page.getByRole('checkbox',{name:/Jag har granskat ansökan och godkänner/})).not.toBeChecked();await page.getByRole('checkbox',{name:/Jag har granskat ansökan och godkänner/}).check();await page.getByRole('button',{name:'Godkänn och skicka kontoinbjudan',exact:true}).click();
  await page.waitForFunction(()=>window.fixture.invitationCalls.length===2);const calls=await page.evaluate(()=>window.fixture.invitationCalls);assert.equal(calls[0].expectedVersion,3);assert.equal(calls[1].expectedVersion,4);assert.notEqual(calls[0].requestId,calls[1].requestId);
 }finally{await page.close();}
});
for(const patch of [{legacy:true},{status:'closed'}])test(`application approval accurately blocks ${patch.legacy?'historical incomplete':'closed'} cases without issuing an invitation`,async()=>{
 const application={...invitationApplication,...patch},page=await setup({application,contactResponses:[{ok:true,requests:[application],nextPageKey:null}],invitationReadResponses:[unpreparedApplicationRead(3)]});
 try{
  await openLifecycle(page);await expect(page.getByText(patch.legacy?/äldre förfrågan kan inte användas/:/Ansökan är avslutad/)).toBeVisible();await expect(page.getByLabel('Motivering för kontogodkännande')).toBeDisabled();await expect(page.getByRole('button',{name:'Granska godkännande',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Granska förnyelse',exact:true})).toHaveCount(0);assert.equal(await page.evaluate(()=>window.fixture.invitationCalls.length),0);await expect(page.getByLabel('Ny handläggningsstatus')).toBeEnabled();
 }finally{await page.close();}
});

for (const width of [320, 1440]) test(`Blocket write and receipt readback keep enclosing admin navigation mounted at ${width}px`, async () => {
  const page = await setup();
  try {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(companyId => {
      const actorUserId = '30000000-0000-4000-8000-000000000001';
      const fixture = window.fixture;
      fixture.blocketPage = { actorUserId, companyId, legalName: 'Fixture AB', organisationNumber: '5561234567', groups: [], nextPageKey: null, connectionVersion: 0, binding: null };
      fixture.blocketCalls = []; fixture.blocketPending = {};
      fixture.call = (kind, input) => {
        const id = fixture.blocketCalls.length; fixture.blocketCalls.push({ id, kind, input });
        if (kind === 'read' && fixture.blocketCalls.every(call => call.kind === 'read')) return Promise.resolve({ ok: true, ...fixture.blocketPage });
        return new Promise(resolve => { fixture.blocketPending[id] = resolve; });
      };
    }, COMPANY);
    await page.getByRole('button', { name: 'Blocketkoppling för Fixture AB', exact: true }).click();
    await page.getByText('Blocketgrupp och företagskoppling', { exact: true }).click();
    await page.getByLabel('Gruppreferens', { exact: true }).fill('Reviewed group');
    await page.getByLabel('Serverns nyckelreferens (etikett)', { exact: true }).fill('reviewed_key');
    await page.getByLabel('Motivering för gruppändring', { exact: true }).fill('Verified partner scope');
    await page.getByRole('button', { name: 'Granska gruppändring', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Jag har granskat omfattningen och det manuella underlaget. Ändringen ska registreras.', exact: true }).check();
    await page.getByRole('button', { name: 'Bekräfta gruppändring', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Översikt', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Stäng företagsvy', exact: true })).toBeDisabled();
    const link = page.getByRole('link', { name: 'Hantera butikernas annonsprogram', exact: true });
    await expect(link).toHaveAttribute('aria-disabled', 'true');
    assert.equal(await link.getAttribute('href'), null);
    await page.evaluate(() => {
      const f = window.fixture, call = f.blocketCalls.find(call => call.kind === 'group');
      const group = { id: call.input.groupId, version: 1, groupReference: call.input.groupReference, credentialReference: call.input.credentialReference, scope: call.input.scope, status: call.input.status, updatedAt: '2026-11-12T12:00:00Z' };
      f.blocketPage.groups = [group];
      f.blocketPending[call.id]({ ok: true, actorUserId: f.blocketPage.actorUserId, requestId: call.input.requestId, group });
    });
    await page.waitForFunction(() => window.fixture.blocketCalls.filter(call => call.kind === 'read').length === 2);
    await expect(page.getByRole('button', { name: 'Översikt', exact: true })).toBeDisabled();
    await page.evaluate(() => { const f = window.fixture, call = f.blocketCalls.at(-1); f.blocketPending[call.id]({ ok: true, ...f.blocketPage }); });
    await expect(page.getByRole('button', { name: 'Översikt', exact: true })).toBeEnabled();
    await expect(page.getByRole('link', { name: 'Hantera butikernas annonsprogram', exact: true })).toHaveAttribute('href', `/admin/annonsprogram/${COMPANY}`);
    await page.getByRole('button', { name: 'Översikt', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Valt företags administration', exact: true })).toHaveCount(0);
  } finally { await page.close(); }
});

for(const width of[320,1440])test(`unknown company decision preserves reviewed intent and navigation protection at ${width}px`,async()=>{const page=await setup({statusResponses:[{throw:true}]});try{await page.setViewportSize({width,height:1000});await page.getByRole('button',{name:/Hantera status/}).click();await page.getByLabel('Motivering (obligatorisk)').fill('Granskad av ansvarig administratör.');await page.getByRole('button',{name:'Granska ändring',exact:true}).click();await page.getByRole('button',{name:'Bekräfta avstängning',exact:true}).click();await expect(page.getByRole('alert')).toContainText('samma uppgifter');for(const label of['Översikt','Företag','Inkomna ansökningar','Konton','Annonsfakturor'])await expect(page.getByRole('button',{name:label,exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Ändra motivering',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Avbryt',exact:true})).toBeDisabled();assert.equal(await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);const visibleControls=await page.locator('[aria-labelledby="status-review-title"] .table-controls').evaluate(node=>{const r=node.getBoundingClientRect();return [...node.querySelectorAll('button')].every(button=>{const b=button.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1;});});assert.equal(visibleControls,true);await page.screenshot({path:`${process.env.TRAFEXA_QA_EVIDENCE_DIR ?? tmpdir()}/scratch/trafexa-nov14/admin-company-unknown-${width}.png`,fullPage:true});await page.getByRole('button',{name:'Bekräfta avstängning',exact:true}).click();await expect(page.getByText('Statusändringen har registrerats.',{exact:true})).toBeVisible();const calls=await page.evaluate(()=>window.fixture.statusCalls);assert.deepEqual(calls[0],calls[1]);await expect(page.getByRole('button',{name:'Konton',exact:true})).toBeEnabled();assert.equal(await page.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;}),false);}finally{await page.close();}});
test('unknown application handling holds recipient, status and exact review until deliberate same-request confirmation',async()=>{const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],applicationStatusResponses:[{throw:true}]});try{await page.setViewportSize({width:320,height:1000});await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.getByRole('button',{name:/Visa ansökan/}).click();await page.getByLabel('Ny handläggningsstatus').selectOption('in_review');await page.getByLabel('Motivering för handläggning').fill('Ansökan kontrolleras.');await page.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();await page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();await expect(page.getByRole('alert')).toContainText('samma uppgifter');await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:/Tillbaka till ansökningar/})).toBeDisabled();await expect(page.getByRole('button',{name:'Avbryt ändring',exact:true})).toBeDisabled();await expect(page.getByLabel('Ny handläggningsstatus')).toBeDisabled();await page.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();await expect(page.getByText('Ansökans status har registrerats.',{exact:true})).toBeVisible();const calls=await page.evaluate(()=>window.fixture.applicationStatusCalls);assert.deepEqual(calls[0],calls[1]);await expect(page.getByRole('heading',{name:'Ansökan från Invited Person'})).toBeFocused();await expect(page.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);}finally{await page.close();}});
test('switching verified administrator identity immediately discards prior private application and ignores its late response',async()=>{const page=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}]});try{await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await page.evaluate(()=>window.fixture.detailResponses.push(new Promise(resolve=>window.resolvePreviousActorApplication=resolve)));await page.getByRole('button',{name:/Visa ansökan/}).click();await page.waitForFunction(()=>typeof window.resolvePreviousActorApplication==='function');await page.evaluate(company=>{window.fixture.companies=[company];window.mountAdminFixture({actorUserId:'30000000-0000-4000-8000-000000000009',initialPage:{companies:[company],nextPageKey:null},initialError:null});},makeCompany(NEXT,'Nästa administratörs företag'));await page.evaluate(application=>window.resolvePreviousActorApplication({ok:true,application,audit:[]}),invitationApplication);await expect(page.getByRole('heading',{name:'Ansökan från Invited Person'})).toHaveCount(0);await expect(page.getByText('invited@example.test',{exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Företag',exact:true}).click();await expect(page.getByText('Nästa administratörs företag',{exact:true})).toBeVisible();await expect(page.getByText('Fixture AB',{exact:true})).toHaveCount(0);}finally{await page.close();}});
test('company status review restores keyboard focus to its original row action when cancelled',async()=>{const page=await setup();try{const trigger=page.getByRole('button',{name:/Hantera status/});await trigger.focus();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:'Ändra företagsstatus'})).toBeFocused();await page.getByRole('button',{name:'Avbryt',exact:true}).click();await expect(trigger).toBeFocused();}finally{await page.close();}});

test('known main-admin receipts clear stale source after failed readback and release navigation without a second mutation',async()=>{const companyPage=await setup({listResponses:[{ok:false,code:'unavailable',message:'Aktuell företagslista kunde inte verifieras.'}]});try{await companyPage.getByRole('button',{name:/Hantera status/}).click();await companyPage.getByLabel('Motivering (obligatorisk)').fill('Företaget har granskats.');await companyPage.getByRole('button',{name:'Granska ändring',exact:true}).click();await companyPage.getByRole('button',{name:'Bekräfta avstängning',exact:true}).click();await expect(companyPage.getByRole('alert')).toContainText('Aktuell företagslista');await expect(companyPage.getByRole('row').filter({hasText:'Fixture AB'})).toHaveCount(0);await expect(companyPage.getByRole('button',{name:'Konton',exact:true})).toBeEnabled();await companyPage.getByRole('button',{name:'Sök',exact:true}).click();await expect(companyPage.getByRole('cell',{name:'Avstängt',exact:true})).toBeVisible();assert.equal(await companyPage.evaluate(()=>window.fixture.statusCalls.length),1);}finally{await companyPage.close();}const applicationPage=await setup({application:invitationApplication,contactResponses:[{ok:true,requests:[invitationApplication],nextPageKey:null}],detailResponses:[{ok:true,application:invitationApplication,audit:[]},{ok:false,code:'unavailable',message:'Aktuell ansökan kunde inte verifieras.'}]});try{await applicationPage.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();await applicationPage.getByRole('button',{name:/Visa ansökan/}).click();await applicationPage.getByLabel('Ny handläggningsstatus').selectOption('in_review');await applicationPage.getByLabel('Motivering för handläggning').fill('Granskning pågår.');await applicationPage.getByRole('button',{name:'Granska handläggningsstatus',exact:true}).click();await applicationPage.getByRole('button',{name:'Bekräfta handläggningsstatus',exact:true}).click();await expect(applicationPage.getByRole('alert')).toContainText('Aktuell ansökan');await expect(applicationPage.getByRole('heading',{name:'Ansökan från Invited Person'})).toHaveCount(0);await expect(applicationPage.getByText('invited@example.test',{exact:true})).toHaveCount(0);await expect(applicationPage.getByRole('button',{name:'Företag',exact:true})).toBeEnabled();assert.equal(await applicationPage.evaluate(()=>window.fixture.applicationStatusCalls.length),1);}finally{await applicationPage.close();}});


test('returning to overview after a company decision revalidates totals and clears stale figures on read failure', async () => {
  const page = await setup({ overviewTab: true });
  try {
    await expect(page.getByText('10 aktiva · 2 avstängda', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Företag', exact: true }).click();
    await page.getByRole('button', { name: /Hantera status/ }).click();
    await page.getByLabel('Motivering (obligatorisk)').fill('Granskat företagsåtkomst');
    await page.getByRole('button', { name: 'Granska ändring', exact: true }).click();
    await page.getByRole('button', { name: 'Bekräfta avstängning', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Avstängt', exact: true })).toBeVisible();
    await page.evaluate(() => window.fixture.overviewResponses.push({ ok: false, code: 'unavailable', message: 'Aktuella totalsiffror kunde inte verifieras.' }));
    await page.getByRole('button', { name: 'Översikt', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Aktuella totalsiffror kunde inte verifieras.');
    await expect(page.getByText('10 aktiva · 2 avstängda', { exact: true })).toHaveCount(0);
    assert.equal(await page.evaluate(() => window.fixture.overviewCalls.length), 2);
    await page.getByRole('button', { name: 'Uppdatera statistik', exact: true }).click();
    await expect(page.getByText('10 aktiva · 2 avstängda', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.overviewCalls.length), 3);
  } finally { await page.close(); }
});

test('returning to applications discovers new requests and failed refresh removes stale rows and cursors',async()=>{
 const first={...invitationApplication,id:COMPANY,name:'Första ansökan',email:'first@example.test'},next={...invitationApplication,id:NEXT,name:'Ny ansökan',email:'new@example.test'};
 const page=await setup({contactResponses:[{ok:true,requests:[first],nextPageKey:'old-contact-cursor'}]});
 try{
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
  await expect(page.getByText(first.email,{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Översikt',exact:true}).click();
  await page.evaluate(next=>window.fixture.contactResponses.push({ok:true,requests:[next],nextPageKey:null}),next);
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
  await expect(page.getByText(next.email,{exact:true})).toBeVisible();
  await expect(page.getByText(first.email,{exact:true})).toHaveCount(0);
  assert.equal(await page.evaluate(()=>window.fixture.contactCalls.length),2);
  await page.getByRole('button',{name:'Översikt',exact:true}).click();
  await page.evaluate(()=>window.fixture.contactResponses.push({ok:false,code:'unavailable',message:'Ansökningslistan kunde inte verifieras.'}));
  await page.getByRole('button',{name:'Inkomna ansökningar',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('Ansökningslistan');
  await expect(page.getByText(next.email,{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Läs in äldre',exact:true})).toHaveCount(0);
  await page.evaluate(next=>window.fixture.contactResponses.push({ok:true,requests:[next],nextPageKey:null}),next);
  await page.getByRole('button',{name:'Uppdatera',exact:true}).click();
  await expect(page.getByText(next.email,{exact:true})).toBeVisible();
  assert.equal(await page.evaluate(()=>window.fixture.applicationStatusCalls.length+window.fixture.invitationCalls.length),0);
 }finally{await page.close();}
});

test('returning to companies revalidates the applied search without submitting its draft, clears stale failures and resets pagination',async()=>{
 const matched=makeCompany(COMPANY,'Match AB'),added=makeCompany(NEXT,'Nya Match AB');
 const page=await setup();
 try{
  await page.evaluate(matched=>window.fixture.listResponses.push({ok:true,companies:[matched],nextPageKey:'old-company-cursor'}),matched);
  await page.getByLabel('Sök företag eller organisationsnummer').fill('Match');
  await page.getByRole('button',{name:'Sök',exact:true}).click();
  await expect(page.getByText(matched.name,{exact:true})).toBeVisible();
  await page.getByLabel('Sök företag eller organisationsnummer').fill('Oskickat utkast');
  await page.getByRole('button',{name:'Översikt',exact:true}).click();
  await page.evaluate(()=>window.fixture.listResponses.push(new Promise(resolve=>window.resolveCompanyRefresh=resolve)));
  await page.getByRole('button',{name:'Företag',exact:true}).click();
  await page.waitForFunction(()=>typeof window.resolveCompanyRefresh==='function');
  await expect(page.getByText(matched.name,{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Läs in fler',exact:true})).toHaveCount(0);
  let calls=await page.evaluate(()=>window.fixture.listCalls);assert.deepEqual(calls.at(-1),{search:'Match',pageKey:null,limit:50});
  await page.evaluate(()=>window.resolveCompanyRefresh({ok:false,code:'unavailable',message:'Företagslistan kunde inte verifieras.'}));
  await expect(page.getByRole('alert')).toContainText('Företagslistan');
  await expect(page.getByText(matched.name,{exact:true})).toHaveCount(0);
  await expect(page.getByLabel('Sök företag eller organisationsnummer')).toHaveValue('Oskickat utkast');
  await page.getByRole('button',{name:'Översikt',exact:true}).click();
  await page.evaluate(added=>window.fixture.listResponses.push({ok:true,companies:[added],nextPageKey:null}),added);
  await page.getByRole('button',{name:'Företag',exact:true}).click();
  await expect(page.getByText(added.name,{exact:true})).toBeVisible();
  calls=await page.evaluate(()=>window.fixture.listCalls);assert.equal(calls.at(-1).search,'Match');assert.equal(calls.at(-1).pageKey,null);
  assert.equal(await page.evaluate(()=>window.fixture.statusCalls.length),0);
 }finally{await page.close();}
});

test('account review cancellation restores keyboard focus to the exact original account row',async()=>{
 const page=await setup({accountRows:[makeAccount(),makeAccount({userId:'40000000-0000-4000-8000-000000000099',email:'second@example.test'})]});
 try{
  await page.getByRole('button',{name:'Konton',exact:true}).click();
  const trigger=page.getByRole('button',{name:'Granska konto second@example.test',exact:true});
  // The account row can render while the list transition still disables its controls.
  await expect(trigger).toBeEnabled();
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading',{name:'Granska kontoåtkomst',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'Avbryt kontobeslut',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Granska kontoåtkomst',exact:true})).toHaveCount(0);
  await expect(trigger).toBeFocused();
  assert.equal(await page.evaluate(()=>window.fixture.accountStatusCalls.length),0);
 }finally{await page.close();}
});
for(const width of [320,1440])test(`private document inventory is reachable read only and paged from admin at ${width}px`,async()=>{const page=await setup({width});try{await page.setViewportSize({width,height:900});const entry={bucket:'uploaded-contracts',objectPath:'synthetic/unconfirmed.pdf',objectId:'ee170000-0000-0000-0003-000000000001',createdAt:'2026-11-17T12:00:00Z',registrationState:'unregistered',bucketIsPrivate:true,attemptState:'unknown',canDelete:false};await page.evaluate(entry=>{window.inventoryResponses=[{ok:true,items:[entry],generatedAt:'2026-11-17T12:00:00Z',nextCursor:{bucket:entry.bucket,objectPath:entry.objectPath}}];},entry);await page.getByRole('button',{name:'Dokumentinventering',exact:true}).click();const inventory=page.getByRole('region',{name:'Privat dokumentinventering'});await expect(inventory.getByText('Registrering saknas',{exact:true})).toBeVisible();await expect(inventory.getByText('Pågående försök: ej fastställt')).toBeVisible();assert.equal(await inventory.getByRole('button',{name:/radera|ta bort/i}).count(),0);await page.evaluate(()=>window.inventoryResponses.push({ok:true,items:[],generatedAt:'2026-11-17T12:00:00Z',nextCursor:null}));await inventory.getByRole('button',{name:'Nästa sida'}).click();await expect(inventory.getByText('Inga dokumentobjekt på denna sida.')).toBeVisible();assert.equal(await page.evaluate(()=>window.inventoryCalls.at(-1).after.objectPath),'synthetic/unconfirmed.pdf');await page.evaluate(()=>window.inventoryResponses.push({ok:false,code:'access_denied',message:'Inventeringens åtkomst återkallad'}));await inventory.getByRole('button',{name:'Uppdatera inventering'}).click();await expect(page.getByText('synthetic/unconfirmed.pdf',{exact:true})).toHaveCount(0);await expect(page.getByText('Inventeringens åtkomst återkallad',{exact:true})).toBeVisible();}finally{await page.close();}});

test('finance queue acknowledges takeover, shows feedback and removes the closed intake',async()=>{
 const page=await setup({overviewTab:true});
 try{
  await page.evaluate(()=>{
   const row={company:'Testbil',id:'ee170000-0000-0000-0000-000000000001',product:'stock',amount:'129900',deposit:'0',createdAt:'2026-10-10T12:00Z',version:0};
   const list=items=>({ok:true,page:{items,total:String(items.length),more:false}});
   window.fixture.financeCalls=[];
   window.fixture.financeResults=[list([row]),{ok:true,page:null},list([{...row,version:1,mine:true,handling:{owner:'Kim',nextStep:'Ring',dueAt:'2099-01-03T08:00Z'}}]),{ok:true,page:null},list([])];
  });
  await page.getByRole('button',{name:'Finansinkorg'}).click();
  await page.getByText(/Väntar på handläggare/).click();
  await page.getByLabel('Handläggarens visningsnamn').fill('Kim');
  await page.getByLabel('Svara senast').fill('2099-01-03T08:00');
  await page.getByLabel('Nästa steg eller avslutsbesked').fill('Ring');
  await page.getByRole('button',{name:'Ta över ärendet'}).click();
  await page.getByText(/Testbil.*Kim/).click();
  await page.getByRole('button',{name:'Avsluta med besked'}).click();
  await expect(page.getByText('Ange ett avslutsbesked.')).toBeVisible();
  await page.getByLabel('Nästa steg eller avslutsbesked').fill('Återkopplat');
  await page.getByRole('button',{name:'Avsluta med besked'}).click();
  await expect(page.getByText('Ärendet är avslutat.')).toBeVisible();
  await expect(page.getByText(/Inga öppna ärenden/)).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>window.fixture.financeCalls.map(c=>c.operation)),['list','take','list','close','list']);
 }finally{await page.close();}
});

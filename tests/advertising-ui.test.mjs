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
const helpers = resolve(repo, 'tests/helpers/advertising-ui');
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const COMPANY = id(1), USER = id(2), STOCK = id(3), LISTING = id(4), PHOTO = id(5);
const photo = (n = 5, contentType = 'image/jpeg') => ({ id: id(n), contentType, sizeBytes: 1234, version: 1, status: 'active', createdAt: '2026-10-13T18:00:00Z' });
const listing = (status = 'ready', photos = [photo()], includeRegistrationNumber = true) => ({ id: LISTING, companyId: COMPANY, stockId: STOCK, version: 3, status, createdAt: '2026-10-13T18:00:00Z', updatedAt: '2026-10-13T18:00:00Z', snapshot: { title: 'Volvo V60 <script>alert(1)</script>', description: 'Välskött kombi', priceGrossOre: '28900000', make: 'Volvo', model: 'V60', year: 2022, mileageKm: 48200, fuel: 'petrol', transmission: 'automatic', photos, includeRegistrationNumber, registrationNumber: includeRegistrationNumber ? 'ABC123' : null } });
let browser, directory, bundle, styles;

before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), 'trafexa-advertising-ui-'));
  bundle = resolve(directory, 'fixture.js');
  styles = await readFile(resolve(repo, 'src/app/globals.css'), 'utf8');
  const config = { mode: 'development', target: 'web', devtool: false, context: repo,
    entry: resolve(helpers, 'entry.js'), output: { path: directory, filename: 'fixture.js', publicPath: '' },
    resolve: { extensions: ['.tsx', '.ts', '.js'], alias: { '@/lib/advertising/payment-export-actions': resolve(repo, 'tests/helpers/advertising-payment-ui/unavailable-export-actions.js'), '@/lib/advertising/payment-actions': resolve(repo, 'tests/helpers/advertising-payment-ui/unavailable-actions.js'), '@/lib/advertising/invoice-email-actions': resolve(repo, 'tests/helpers/advertising-invoice-email-ui/actions.js'), '@/lib/advertising/invoice-email-send-actions': resolve(repo, 'tests/helpers/advertising-invoice-email-ui/send-actions.js'), '@/lib/advertising/credit-actions': resolve(repo, 'tests/helpers/advertising-credit-ui/actions.js'), '@/lib/advertising/issuance-actions': resolve(repo, 'tests/helpers/advertising-issuance-ui/actions.js'), '@/lib/advertising/financial-actions': resolve(repo, 'tests/helpers/advertising-financial-ui/actions.js'), '@/lib/advertising/invoice-actions': resolve(repo, 'tests/helpers/advertising-invoice-ui/actions.js'), '@/lib/advertising/correction-actions': resolve(repo, 'tests/helpers/advertising-corrections-ui/actions.js'), '@/lib/advertising/billing-actions': resolve(repo, 'tests/helpers/advertising-billing-ui/actions.js'), '@/lib/calculations/vehicle-calculation': resolve(repo, 'src/lib/calculations/vehicle-calculation.ts'), '@/lib/advertising/usage-actions': resolve(repo, 'tests/helpers/advertising-usage-ui/actions.js'), '@/lib/advertising/actions': resolve(helpers, 'actions.js'), '@/components/vehicle-photo-gallery': resolve(repo, 'src/components/vehicle-photo-gallery.tsx'), '@/lib/vehicle-photos/actions': resolve(helpers, 'photos.js'), '@/lib/vehicle-photos/types': resolve(repo, 'src/lib/vehicle-photos/types.ts') } },
    plugins:[new webpack.optimize.LimitChunkCountPlugin({maxChunks:1})],
    module: { rules: [{ test: /\.tsx?$/, use: resolve(helpers, 'swc-loader.cjs') }] } };
  await new Promise((resolveBuild, reject) => { const compiler = webpack(config); compiler.run((error, stats) => compiler.close(() => { if (error || stats.hasErrors()) reject(error ?? new Error(stats.toString({ all: false, errors: true }))); else resolveBuild(); })); });
  browser = await playwright.launch({ executablePath: await Chromium.executablePath(), args: Chromium.args.filter(argument => argument !== '--single-process'), headless: true });
});
after(async () => { await browser?.close(); if (directory) await rm(directory, { recursive: true, force: true }); });

async function setup({ strict = false, demo = false, role = 'owner', ...overrides } = {}) {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.setContent(`<style>${styles}</style><div class="wrap" id="root"></div>`);
  await page.evaluate(({ role, overrides }) => {
    let ids = 0;
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => `20000000-0000-4000-8000-${String(++ids).padStart(12, '0')}` });
    window.fixture = { companyId: '10000000-0000-4000-8000-000000000001', userId: '10000000-0000-4000-8000-000000000002', role,
      stock: [{ id: '10000000-0000-4000-8000-000000000003', make: 'Volvo', model: 'V60', year: 2022, priceGrossOre: '28900000', status: 'available' }],
      listings: [], jobs: [], channels: [], photos: [], listCalls: [], stockCalls: [], detailCalls: [], photoCalls: [], createCalls: [], saveCalls: [], readyCalls: [], sendCalls: [], connectionCalls: [], quoteCalls: [],
      listResponses: [], detailResponses: [], createResponses: [], saveResponses: [], readyResponses: [], sendResponses: [], connectionResponses: [], quoteResponses: [], prices: { blocket: '14950', wayke: '9950' }, quoteToken: 'a'.repeat(64), alreadyPublished: [], ...overrides };
  }, { role, overrides });
  await page.addScriptTag({ path: bundle });
  await page.evaluate(props => window.mountAdvertisingFixture(props), { strict, demo, companyId: COMPANY, role, userId: USER });
  await expect(page.getByRole('status').filter({ hasText: 'Verifierar annonskontot' })).toHaveCount(0);
  return page;
}
async function chooseStock(page) { await page.getByLabel('Välj lagerbil').selectOption(STOCK); await expect(page.getByLabel('Annonstitel')).toBeVisible(); }

// These fixtures deliberately replace transport, never call providers or hosted Supabase, and block all page HTTP.
test('actual draft uses a real stock choice, server price and opt-in plate; saved version is previewed before ready confirmation', async () => {
  const page = await setup({ strict: true, photos: [photo()] });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await chooseStock(page);
    await expect(page.getByLabel('Ta med registreringsnummer i annonsen')).not.toBeChecked();
    await expect(page.locator('input[name="price"], input[type="number"]')).toHaveCount(0);
    await page.getByLabel('Annonstitel').fill('Volvo V60 med utrustning');
    await page.getByLabel('Annonsbeskrivning').fill('Välskött kombi\nServicebok finns');
    await page.getByLabel(/Bild 1 · JPEG/).check();
    await page.getByLabel('Ta med registreringsnummer i annonsen').check();
    await page.getByRole('button', { name: 'Skapa annonsutkast', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Granska annonsversion', exact: true })).toBeVisible();
    const payload = await page.evaluate(() => window.fixture.createCalls[0]);
    assert.deepEqual(Object.keys(payload).sort(), ['companyId', 'description', 'expectedStockPriceOre', 'includeRegistrationNumber', 'photoIds', 'requestId', 'stockItemId', 'title']);
    assert.equal(payload.stockItemId, STOCK); assert.deepEqual(payload.photoIds, [PHOTO]); assert.equal(payload.includeRegistrationNumber, true);
    await page.getByRole('button', { name: 'Granska annonsversion', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Granska annonsversionen' })).toBeFocused();
    await expect(page.getByText('ABC123', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.readyCalls.length), 0);
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    const button = page.getByRole('button', { name: 'Markera annonsversion klar', exact: true });
    const box = await button.boundingBox(); assert.ok(box && box.x >= 0 && box.x + box.width <= 390);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    await button.click();
    await expect(page.getByRole('cell', { name: 'Klar annonsversion', exact: true })).toBeVisible();
    const calls = await page.evaluate(() => window.fixture);
    assert.equal(calls.readyCalls.length, 1); assert.equal(calls.sendCalls.length, 0);
    assert.ok(calls.listCalls.length >= 3); assert.equal(calls.stockCalls.every(call => call.limit === 50), true);
  } finally { await page.close(); }
});

test('send freezes exact version and channels, keeps UUID after unknown response and renders fresh queued rather than published', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()], channels: [{ channel: 'blocket', status: 'verified', accountReference: 'dealer-12', dispatcherAvailable: true }], sendResponses: [{ throw: true }] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await expect(page.getByRole('region',{name:'Låst annonsunderlag'}).getByText('ABC123',{exact:true})).toBeVisible();
    await expect(page.locator('section[aria-label="Låst annonsunderlag"] script')).toHaveCount(0);
    await page.getByLabel('Blocket', { exact: true }).check();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('samma annonsversion');
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Köad för leverans', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Publicerad', exact: true })).toHaveCount(0);
    const calls = await page.evaluate(() => window.fixture);
    assert.deepEqual(calls.sendCalls[0], calls.sendCalls[1]);
    assert.equal(calls.sendCalls[0].expectedQuoteToken, 'a'.repeat(64));
    assert.equal(calls.quoteCalls.length, 2, 'retry must preserve reviewed quote instead of silently refreshing it');
    assert.deepEqual(Object.keys(calls.sendCalls[0]).sort(), ['channels', 'companyId', 'expectedQuoteToken', 'expectedVersion', 'listingId', 'requestId']);
    assert.equal(calls.sendCalls[0].expectedVersion, 3); assert.deepEqual(calls.sendCalls[0].channels, ['blocket']); assert.equal(calls.listCalls.length, 2);
    const imageSources = await page.locator('img').evaluateAll(images => images.map(image => image.getAttribute('src')));
    assert.equal(imageSources.every(source => source.startsWith('/api/vehicle-photos/')), true);
  } finally { await page.close(); }
});

test('disconnected channels offer a real connection request and never queue a delivery or declare activation', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await expect(page.getByLabel('Blocket · anslutning krävs', { exact: true })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Anslut kanal', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true })).toBeDisabled();
    await page.getByLabel('Extern handlar- eller kontoreferens').fill('handlare-42');
    await page.getByRole('button', { name: 'Granska anslutningsförfrågan', exact: true }).click();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).last().click();
    assert.equal(await page.evaluate(() => window.fixture.connectionCalls.length), 0);
    await page.getByRole('button', { name: 'Spara anslutningsförfrågan', exact: true }).click();
    await expect(page.getByRole('cell', { name: 'Anslutning begärd', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Verifierad anslutning', exact: true })).toHaveCount(0);
    const calls = await page.evaluate(() => window.fixture);
    assert.equal(calls.sendCalls.length, 0); assert.deepEqual(Object.keys(calls.connectionCalls[0]).sort(), ['accountReference', 'channel', 'companyId', 'requestId']);
    assert.equal(calls.connectionCalls[0].accountReference, 'handlare-42');
  } finally { await page.close(); }
});

test('WebP remains a private preview and disables a future Blocket send; read roles cannot edit or connect', async () => {
  const webp = photo(6, 'image/webp');
  const page = await setup({ listings: [listing('ready', [webp])], photos: [webp], channels: [{ channel: 'blocket', status: 'verified', accountReference: 'dealer-12', dispatcherAvailable: true }] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await expect(page.getByLabel(/Blocket · vald WebP-bild stöds inte/)).toBeDisabled();
    await expect(page.getByText('Inför Blocket-utskick: vald WebP-bild stöds inte.', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
  } finally { await page.close(); }
  const reader = await setup({ role: 'finance', listings: [listing()], photos: [photo()] });
  try {
    await chooseStock(reader);
    await expect(reader.getByLabel('Annonstitel')).toBeDisabled();
    await expect(reader.getByRole('button', { name: /Spara ny utkastversion|Förbered kanalutskick|Granska anslutningsförfrågan/ })).toHaveCount(0);
    await expect(reader.getByLabel('Extern handlar- eller kontoreferens')).toHaveCount(0);
  } finally { await reader.close(); }
});

test('registration withheld blocks only Blocket at channel selection',async()=>{
 const channels=['blocket','wayke'].map(channel=>({channel,status:'verified',accountReference:'dealer-12',dispatcherAvailable:true}));
 const page=await setup({listings:[listing('ready',[photo()],false)],photos:[photo()],channels});
 try{
  await chooseStock(page);await page.getByRole('button',{name:'Förbered kanalutskick',exact:true}).click();
  await expect(page.getByLabel('Blocket · registreringsnummer krävs',{exact:true})).toBeDisabled();
  await expect(page.getByLabel('Wayke',{exact:true})).toBeEnabled();
  await expect(page.getByText('Delas inte',{exact:true})).toBeVisible();
 }finally{await page.close();}
});

test('fresh revoked access after historical send receipt clears listing, jobs, private previews and controls', async () => {
  const initial = { ok: true, companyId: COMPANY, actorUserId: USER, actorRole: 'owner', listings: [listing()], jobs: [], channels: [{ channel: 'blocket', status: 'verified', accountReference: 'dealer-12', dispatcherAvailable: true }], nextPageKey: null, nextJobsPageKey: null };
  const page = await setup({ listings: [listing()], photos: [photo()], channels: initial.channels, listResponses: [initial, { ok: false, code: 'access_denied', message: 'Åtkomsten till företaget har återkallats.' }] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await page.getByLabel('Blocket', { exact: true }).check();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('återkallats');
    await expect(page.getByText(listing().snapshot.title, { exact: true })).toHaveCount(0);
    await expect(page.locator('img')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Förbered kanalutskick|Bekräfta kanalutskick|Granska anslutningsförfrågan/ })).toHaveCount(0);
  } finally { await page.close(); }
});

test('demo performs no read or write and a stale heartbeat cannot be presented as ready for delivery', async () => {
  const demo = await setup({ demo: true, strict: true });
  try { assert.equal(await demo.evaluate(() => window.fixture.listCalls.length + window.fixture.stockCalls.length + window.fixture.sendCalls.length + window.fixture.connectionCalls.length), 0); } finally { await demo.close(); }
  const page = await setup({ listings: [listing()], photos: [photo()], channels: [{ channel: 'blocket', status: 'verified', accountReference: 'dealer-12', dispatcherAvailable: false }] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await expect(page.getByLabel('Blocket · leverans ej aktiverad', { exact: true })).toBeDisabled();
    await expect(page.getByText('Kanalleverans ej aktiverad', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
  } finally { await page.close(); }
});


const readyChannels = ['blocket', 'wayke'].map(channel => ({ channel, status: 'verified', accountReference: `dealer-${channel}`, dispatcherAvailable: true }));
async function openSend(page) { await chooseStock(page); await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click(); await expect(page.getByText('Verifierar kanalpriser…', { exact: true })).toHaveCount(0); }

test('sales sees both per-channel prices, selected exact total and a fresh final price before explicit send', async () => {
  const page = await setup({ role: 'sales', listings: [listing()], photos: [photo()], channels: readyChannels });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await openSend(page);
    await expect(page.getByText('149,50 kr exkl. moms per unik publicering', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Blocket', { exact: true })).toHaveAccessibleDescription('149,50 kr exkl. moms per unik publicering');
    await expect(page.getByText('99,50 kr exkl. moms per unik publicering', { exact: true })).toBeVisible();
    await page.getByLabel('Blocket', { exact: true }).check();
    await page.getByLabel('Wayke', { exact: true }).check();
    await expect(page.getByText('Summa för valda kanaler: 249,00 kr exkl. moms', { exact: true })).toBeVisible();
    await page.evaluate(() => { window.fixture.prices = { blocket: '19950', wayke: '10000' }; window.fixture.quoteToken = 'b'.repeat(64); });
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await expect(page.getByText('199,50 kr exkl. moms per unik publicering', { exact: true })).toBeVisible();
    await expect(page.getByText('Summa för valda kanaler: 299,50 kr exkl. moms', { exact: true })).toBeVisible();
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
    await expect(page.getByRole('button', { name: 'Visa statistik och faktureringsunderlag' })).toHaveCount(0);
    await page.evaluate(() => { window.fixture.prices.blocket = '30000'; });
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    const calls = await page.evaluate(() => window.fixture);
    assert.deepEqual(calls.quoteCalls.map(call => call.channels), [['blocket', 'wayke'], ['blocket', 'wayke']]);
    assert.equal(calls.sendCalls[0].expectedQuoteToken, 'b'.repeat(64));
    assert.deepEqual(calls.sendCalls[0].channels, ['blocket', 'wayke']);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 390));
    await expect(page.getByRole('status')).toContainText('299,50 kr');
  } finally { await page.close(); }
});

test('missing price disables even an already registered channel while explicit zero remains selectable', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()], channels: readyChannels, prices: { blocket: null, wayke: '0' }, alreadyPublished: ['blocket'] });
  try {
    await openSend(page);
    await expect(page.getByLabel('Blocket', { exact: true })).toBeDisabled();
    await expect(page.getByText('Pris saknas · kanalen kan inte väljas', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Wayke', { exact: true })).toBeEnabled();
    await expect(page.getByText('0,00 kr exkl. moms per unik publicering', { exact: true })).toBeVisible();
    await page.getByLabel('Wayke', { exact: true }).check();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    const calls = await page.evaluate(() => window.fixture);
    assert.deepEqual(calls.quoteCalls[1].channels, ['wayke']);
    assert.deepEqual(calls.sendCalls[0].channels, ['wayke']);
  } finally { await page.close(); }
});

test('already registered publication with a valid price basis shows no new charge', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()], channels: readyChannels, prices: { blocket: '14950', wayke: '9950' }, alreadyPublished: ['blocket'] });
  try {
    await openSend(page);
    await expect(page.getByText('Ingen ny avgift · publiceringen är redan registrerad', { exact: true })).toBeVisible();
    await page.getByLabel('Blocket', { exact: true }).check();
    await expect(page.getByText('Summa för valda kanaler: 0,00 kr exkl. moms', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 1);
  } finally { await page.close(); }
});

test('a SQL price conflict discards confirmation and requires a new visible quote and nonce', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()], channels: readyChannels, sendResponses: [{ ok: false, code: 'conflict', message: 'Conflict' }] });
  try {
    await openSend(page);
    await page.getByLabel('Blocket', { exact: true }).check();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('granska priset igen');
    await expect(page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true })).toHaveCount(0);
    await page.evaluate(() => { window.fixture.prices.blocket = '25000'; window.fixture.quoteToken = 'c'.repeat(64); });
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await page.getByLabel('Blocket', { exact: true }).check();
    await page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true }).click();
    await expect(page.getByText('250,00 kr exkl. moms per unik publicering', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true }).click();
    const sends = await page.evaluate(() => window.fixture.sendCalls);
    assert.notEqual(sends[0].requestId, sends[1].requestId);
    assert.equal(sends[1].expectedQuoteToken, 'c'.repeat(64));
  } finally { await page.close(); }
});

test('denied or cross-actor quotes clear private content and never enable confirmation', async () => {
  for (const response of [{ ok: false, code: 'access_denied', message: 'Åtkomst återkallad' }, { ok: true, companyId: COMPANY, actorUserId: id(99), actorRole: 'owner', quote: {} }]) {
    const page = await setup({ listings: [listing()], photos: [photo()], channels: readyChannels, quoteResponses: [response] });
    try {
      await openSend(page);
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(page.getByText(listing().snapshot.title, { exact: true })).toHaveCount(0);
      await expect(page.locator('img')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Fortsätt till bekräftelse', exact: true })).toHaveCount(0);
      assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
    } finally { await page.close(); }
  }
});

test('late quote after company change cannot restore previous tenant prices or confirmation', async () => {
  const page = await setup({ listings: [listing()], photos: [photo()], channels: readyChannels, quoteResponses: [{ delay: true, result: { ok: false, code: 'unavailable', message: 'OLD QUOTE' } }] });
  try {
    await chooseStock(page);
    await page.getByRole('button', { name: 'Förbered kanalutskick', exact: true }).click();
    await expect(page.getByText('Verifierar kanalpriser…', { exact: true })).toBeVisible();
    await page.evaluate(({ companyId, userId }) => { window.fixture.companyId = companyId; window.fixture.listings = []; window.fixture.stock = []; window.mountAdvertisingFixture({ companyId, userId, role: 'owner' }); window.resolveAdvertisingQuote(); }, { companyId: id(90), userId: USER });
    await expect(page.getByText('OLD QUOTE', { exact: true })).toHaveCount(0);
    await expect(page.getByText(listing().snapshot.title, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Bekräfta kanalutskick', exact: true })).toHaveCount(0);
    assert.equal(await page.evaluate(() => window.fixture.sendCalls.length), 0);
  } finally { await page.close(); }
});

for (const width of [320,1440]) test(`program store selection shows customer agreement and retries lost binding before channel send at ${width}px`,async()=>{
 const store='10000000-0000-4000-8000-000000000030';
 const page=await setup({listings:[listing()],photos:[photo()],channels:[{channel:'blocket',status:'verified',accountReference:'dealer-12',dispatcherAvailable:true}],programStores:[{id:store,name:'Stockholm butik'},{id:'10000000-0000-4000-8000-000000000032',name:'Göteborg butik'}],bindProgramResponses:[{throw:true}]});
 try {
  await page.setViewportSize({width,height:900});await chooseStock(page);await page.getByRole('button',{name:'Förbered kanalutskick',exact:true}).click();
  await expect(page.getByText('Välj butik för att läsa avtalspriset',{exact:true})).toBeVisible();await expect(page.getByLabel('Blocket',{exact:true})).toBeDisabled();
  await page.getByLabel('Butik för Blocket-annonsen',{exact:true}).selectOption(store);await page.getByRole('button',{name:'Använd vald butik',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('samma butik igen');await expect(page.getByLabel('Butik för Blocket-annonsen',{exact:true})).toHaveValue(store);
  await page.getByRole('button',{name:'Använd vald butik',exact:true}).click();await expect(page.getByText(/Avtal Avtal Stockholm, version 2/)).toBeVisible();
  const calls=await page.evaluate(()=>window.fixture.bindProgramCalls);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
  await page.getByLabel('Butik för Blocket-annonsen',{exact:true}).selectOption('10000000-0000-4000-8000-000000000032');
  await expect(page.getByLabel('Blocket',{exact:true})).toBeDisabled();
  await page.getByLabel('Butik för Blocket-annonsen',{exact:true}).selectOption(store);
  await page.getByLabel('Blocket',{exact:true}).check();await page.getByRole('button',{name:'Fortsätt till bekräftelse',exact:true}).click();
  await expect(page.getByRole('button',{name:'Bekräfta kanalutskick',exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>window.fixture.sendCalls.length),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }finally{await page.close();}
});

test('revoked write during store binding removes all previous company advertisements, prices and controls',async()=>{
 const store='10000000-0000-4000-8000-000000000030';
 const page=await setup({listings:[listing()],photos:[photo()],programStores:[{id:store,name:'Stockholm privat butik'}],bindProgramResponses:[{ok:false,code:'access_denied',message:'Åtkomsten har återkallats.'}]});
 try {await chooseStock(page);await page.getByRole('button',{name:'Förbered kanalutskick',exact:true}).click();await page.getByLabel('Butik för Blocket-annonsen',{exact:true}).selectOption(store);await page.getByRole('button',{name:'Använd vald butik',exact:true}).click();await expect(page.getByRole('alert')).toContainText('återkallats');await expect(page.getByRole('region',{name:'Granska annonsversionen',exact:true})).toHaveCount(0);await expect(page.getByRole('combobox',{name:'Butik för Blocket-annonsen',exact:true})).toHaveCount(0);await expect(page.locator('img')).toHaveCount(0);assert.equal(await page.evaluate(()=>window.fixture.sendCalls.length),0);}finally{await page.close();}
});

test('unknown draft retains exact editor and request while parent and competing controls stay protected',async()=>{
 const page=await setup({createResponses:[{hold:true}]});try{
  await chooseStock(page);await page.getByLabel('Annonstitel').fill('Granskat exakt utkast');
  await page.getByRole('button',{name:'Skapa annonsutkast',exact:true}).click();await page.waitForFunction(()=>typeof window.fixture.releaseCreate==='function');
  assert.equal(await page.evaluate(()=>window.fixture.busyEvents.at(-1)),true);
  await expect(page.getByLabel('Annonstitel')).toBeDisabled();await expect(page.getByRole('button',{name:'Uppdatera annonskonto'})).toBeDisabled();
  await page.evaluate(()=>window.fixture.releaseCreate({ok:false,code:'unavailable',message:'Obekräftat utkast'}));
  await expect(page.getByRole('alert')).toContainText('Obekräftat');await expect(page.getByRole('button',{name:'Skapa annonsutkast',exact:true})).toBeEnabled();
  await expect(page.getByLabel('Välj lagerbil')).toBeDisabled();await expect(page.getByRole('button',{name:'Visa statistik och faktureringsunderlag'})).toBeDisabled();
  assert.equal(await page.evaluate(()=>window.fixture.busyEvents.at(-1)),true);
  await page.getByRole('button',{name:'Skapa annonsutkast',exact:true}).click();await expect(page.getByText('Annonsutkastet har sparats.',{exact:false})).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>window.fixture.createCalls[0]),await page.evaluate(()=>window.fixture.createCalls[1]));
  assert.equal(await page.evaluate(()=>window.fixture.busyEvents.at(-1)),false);
 }finally{await page.close();}
});
async function installOwnerFinance(page){await page.evaluate(()=>{
 const f=window.fixture,counts={queued:0,dispatching:0,outcomeUnknown:0,submitted:0,published:0,rejected:0,retryable:0,newPublications:0};window.calls=[];window.responses=[];
 window.usage={ok:true,companyId:f.companyId,actorUserId:f.userId,actorRole:'owner',month:'2026-09',timeZone:'Europe/Stockholm',trackingStartedAt:'2026-09-01T00:00:00Z',legacyPublishedJobs:0,totals:{...counts,drafts:0,ready:0},channels:[{channel:'blocket',...counts},{channel:'wayke',...counts}],billing:{status:'quantity_only',unitPriceOre:null,totalOre:null,unpricedPublications:0}};
 window.billing={companyId:f.companyId,actorUserId:f.userId,actorRole:'owner',month:'2026-09',periodStart:'2026-08-31T22:00:00Z',periodEnd:'2026-09-30T22:00:00Z',ended:true,trackingStartedAt:'2026-09-01T00:00:00Z',coverage:'complete',legacyPublishedJobs:0,rates:[],items:[],count:0,unpricedCount:0,totalOre:'0',reviewToken:'a'.repeat(64),locked:null,hasChangesSinceLock:false};
 const fields={legalName:'QA Bil AB',organisationNumber:'5561112222',invoiceEmail:null,addressLine1:null,addressLine2:null,postalCode:null,city:null,countryCode:null,reference:null},buyerProfile={kind:'buyer',companyId:f.companyId,version:0,fields,missingFields:['invoiceEmail'],updatedAt:null},sellerProfile={...buyerProfile,kind:'seller',companyId:null};
 window.invoiceCalls=[];window.invoicePage={companyId:f.companyId,actorUserId:f.userId,actorRole:'owner',month:'2026-09',buyerProfile,sellerProfile,canEditBuyer:true,canEditSeller:false,basis:{original:null,adjustments:[],reductionTotalOre:'0',netTotalOre:null},drafts:[],nextBeforeVersion:null,reviewToken:'a'.repeat(64),canonicalSnapshot:'{}'};
});}
test('nested invoice profile unknown result cannot hide advertising statistics or reset its reviewed retry',async()=>{
 const page=await setup();try{
  await installOwnerFinance(page);await page.getByRole('button',{name:'Visa statistik och faktureringsunderlag'}).click();
  await page.getByRole('button',{name:'Visa faktureringsuppgifter och utkast'}).click();await page.getByRole('button',{name:'Ändra köparens faktureringsuppgifter'}).click();
  await page.getByRole('button',{name:'Granska faktureringsuppgifterna'}).click();await page.getByRole('checkbox',{name:'Jag har granskat uppgifterna och eventuella kompletteringar som återstår.'}).check();
  await page.evaluate(()=>window.invoiceMutationResponses=[{hold:true}]);await page.getByRole('button',{name:'Bekräfta och spara uppgifterna',exact:true}).click();await page.waitForFunction(()=>typeof window.releaseInvoiceMutation==='function');
  await expect(page.getByRole('button',{name:'Dölj statistik och faktureringsunderlag'})).toBeDisabled();assert.equal(await page.evaluate(()=>window.fixture.busyEvents.at(-1)),true);
  await page.evaluate(()=>window.releaseInvoiceMutation({ok:false,code:'unavailable',message:'Obekräftad profil'}));await expect(page.getByRole('alert')).toContainText('Obekräftad profil');
  await expect(page.getByRole('button',{name:'Dölj statistik och faktureringsunderlag'})).toBeDisabled();
  await page.getByRole('button',{name:'Bekräfta och spara uppgifterna',exact:true}).click();await expect(page.getByRole('button',{name:'Dölj statistik och faktureringsunderlag'})).toBeEnabled();
  const calls=await page.evaluate(()=>window.invoiceCalls.filter(row=>row.kind==='buyer'));assert.deepEqual(calls[0],calls[1]);assert.equal(await page.evaluate(()=>window.fixture.busyEvents.at(-1)),false);
 }finally{await page.close();}
});
test('a confirmed draft reload makes the visible usage draft count current',async()=>{
 const page=await setup();try{
  await installOwnerFinance(page);await page.getByRole('button',{name:'Visa statistik och faktureringsunderlag'}).click();
  const usage=page.getByRole('region',{name:'Annonsstatistik och faktureringsunderlag'});await expect(usage.getByText('Annonsutkast',{exact:true}).locator('..').locator('dd')).toHaveText('0');
  await chooseStock(page);await page.getByLabel('Annonstitel').fill('Nytt räknat utkast');await page.evaluate(()=>window.usage.totals.drafts=1);
  await page.getByRole('button',{name:'Skapa annonsutkast',exact:true}).click();await expect(page.getByText('Annonsutkastet har sparats.',{exact:false})).toBeVisible();
  await expect(usage.getByText('Annonsutkast',{exact:true}).locator('..').locator('dd')).toHaveText('1');
 }finally{await page.close();}
});

for(const [price,direction] of [['24900000','sänks'],['32900000','höjs'],['28900000',null]])test('stock price comparison and draft confirmation '+price, async ()=>{
 const page=await setup({listings:[listing('draft')],photos:[photo()]});
 try {
  await page.evaluate(price=>window.fixture.stock[0].priceGrossOre=price,price);
  await chooseStock(page);
  await page.getByLabel('Annonsbeskrivning').fill('Ny text');
  const save=page.getByRole('button',{name:'Spara ny utkastversion'});
  await expect(page.getByText('Annonsreferens '+LISTING,{exact:true})).toBeVisible();
  const current=new Intl.NumberFormat('sv-SE').format(Number(price)/100);
  await expect(page.getByLabel('Välj lagerbil').locator('option:checked')).toContainText(current);
  await expect(page.getByText('Aktuellt lagerpris',{exact:false})).toContainText(current);
  await expect(page.getByText('Sparat annonspris',{exact:false})).toContainText('289 000,00 kr');
  if(direction){
   await expect(page.getByText('Priset '+direction,{exact:false})).toContainText('40 000,00 kr');
   await expect(save).toBeDisabled();
   await expect(page.getByRole('button',{name:'Granska annonsversion'})).toBeDisabled();
   await page.getByLabel('Använd det nya lagerpriset').check();
  } else await expect(page.getByLabel('Använd det nya lagerpriset')).toHaveCount(0);
  await save.click();
  await expect(page.getByText(/Annonsutkastet har sparats/)).toBeVisible();
  assert.equal(await page.evaluate(()=>window.fixture.saveCalls[0].expectedStockPriceOre),price);
 } finally{await page.close()}
});

test('manual channel follow-up distinguishes requested and verified removal',async()=>{
 const page=await setup({removals:{items:[{id:id(11),registration:'ABC123',channel:'blocket',revision:'a'.repeat(64),status:'sold'}],hasMore:false}});
 try{
  await page.getByLabel('Referens för begäran').fill('Ärende 123');
  await page.getByRole('button',{name:'Registrera gjord begäran'}).click();
  await expect(page.getByText(/Väntar på bekräftelse från kanalen/)).toBeVisible();
  await page.getByLabel('Referens till kanalens bekräftelse').fill('Kvitto 321');
  await page.getByRole('button',{name:/Jag har verifierat/}).click();
  await expect(page.getByText(/Borttagande manuellt verifierat/)).toBeVisible();
  await expect(page.getByText(/Kvitto 321/)).toBeVisible();
 }finally{await page.close()}
});

for(const saved of [false,true])test('manual refresh keeps unsaved fields and chosen images on mobile '+saved,async()=>{
 const page=await setup({listings:saved?[listing('draft',[])]:[],photos:[photo()]});
 try{
  await page.setViewportSize({width:390,height:844});await chooseStock(page);
  await page.getByLabel('Annonstitel').fill('Ny rubrik');
  await page.getByLabel('Annonsbeskrivning').fill('Utkast på telefon');
  await page.getByLabel(/Bild 1 · JPEG/).check();
  await page.getByRole('button',{name:'Uppdatera annonskonto'}).click();
  await expect(page.getByLabel('Annonstitel')).toBeEnabled();
  await expect(page.getByLabel('Annonstitel')).toHaveValue('Ny rubrik');
  await expect(page.getByLabel('Annonsbeskrivning')).toHaveValue('Utkast på telefon');
  await expect(page.getByLabel(/Bild 1 · JPEG/)).toBeChecked();
  assert.equal(await page.evaluate(()=>window.fixture.saveCalls.length+window.fixture.createCalls.length+window.fixture.sendCalls.length),0);
 }finally{await page.close()}
});

test('gallery refresh distinguishes a missing photo from an unverified list and can remove only stale choices',async()=>{
 const page=await setup({photos:[photo(),photo(6)]});
 try{
  await chooseStock(page);
  await page.getByLabel(/Bild 1 · JPEG/).check();await page.getByLabel(/Bild 2 · JPEG/).check();
  await page.evaluate(()=>window.fixture.photoError=true);
  const refresh=page.getByRole('button',{name:'Uppdatera annonskonto'});
  await refresh.click();
  await expect(page.getByText('Bildlistan är tillfälligt otillgänglig.')).toBeVisible();
  await expect(page.getByText(/2 bilder valda/)).toBeVisible();
  const remove=page.getByRole('button',{name:'Ta bort saknade bildval'});
  await expect(remove).toHaveCount(0);
  await page.evaluate(()=>{window.fixture.photoError=false;window.fixture.photos.shift()});
  await refresh.click();await expect(remove).toBeVisible();
  const save=page.getByRole('button',{name:'Skapa annonsutkast'});await expect(save).toBeDisabled();
  await remove.click();await save.click();
  await expect(page.getByText(/Annonsutkastet har sparats/)).toBeVisible();
  assert.deepEqual(await page.evaluate(()=>window.fixture.createCalls[0].photoIds),[id(6)]);
 }finally{await page.close()}
});

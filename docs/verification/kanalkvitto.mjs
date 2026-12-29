// node --test docs/verification/kanalkvitto.mjs
// Test-only PGlite. Real runtime, media normalizer, V5 provider and SQL.
// Only the transport and object storage are local doubles. No external traffic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { createDatabase, asRole } from '../../tests/crm-db/helpers.mjs';
import { createSourceLoader } from '../../tests/helpers/source-loader.mjs';

const id = n => 'fd190000-0000-4000-8000-' + String(n).padStart(12, '0');
const platform = id(1), owner = id(2), company = id(101), group = id(201);
const stock = id(301), listing = id(401), photo = id(501);
const origin = 'https://storage.fixture.invalid';
const env = {
  NEXT_PUBLIC_SUPABASE_URL: origin,
  SUPABASE_SECRET_KEY: 'synthetic-only',
  BLOCKET_DISPATCH_ENABLED: 'true',
  INTERNAL_ADVERTISING_SECRET: 'synthetic-local-only-'.repeat(2),
  BLOCKET_GROUP_TOKENS_JSON: JSON.stringify({ fixture_label: 'local-fake-value' }),
};
const request = body => new Request('https://dispatch.fixture.invalid', {
  method: 'POST', body: JSON.stringify(body),
  headers: { authorization: 'Bearer ' + env.INTERNAL_ADVERTISING_SECRET, 'content-type': 'application/json' },
});
const ok = data => ({data, error: null});

function storage(bytes, state) {
  const files = new Map([['ads-vehicle-photos/' + [company, stock, photo].join('/') + '.jpg', bytes]]);
  return {
    async getBucket(id) { return ok({id, public: false}); },
    from(bucket) {
      return {
        async download(path) {
          const image = files.get(bucket + '/' + path);
          return image ? ok(new Blob([image])) : {data: null, error: {status: 404}};
        },
        async upload(path, image, options) {
          assert.equal(bucket, 'ads-export-media');
          assert.equal(options.upsert, false);
          assert.equal(options.contentType, 'image/jpeg');
          files.set(bucket + '/' + path, image);
          state.uploads++;
          return ok({path});
        },
        async createSignedUrl(path, seconds) {
          assert.equal(seconds, 172800);
          assert.ok(files.has(bucket + '/' + path));
          state.mediaUrl = origin + '/storage/v1/object/sign/' + bucket + '/' + path + '?token=fake';
          return ok({signedUrl: state.mediaUrl});
        },
      };
    },
  };
}

async function timeout(signal, state) {
  // Only a local pending promise. Let the actual provider signal expire.
  const start = performance.now();
  await new Promise((_, reject) => {
    const guard = setTimeout(() => reject(Error('provider timeout missing')), 30000);
    signal.addEventListener('abort', () => {
      clearTimeout(guard);
      state.timeout = signal.reason.name;
      state.elapsed = performance.now() - start;
      reject(signal.reason);
    }, {once: true});
  });
}

function syntheticProvider(state) {
  const log = (request_id, action, status = 'done') =>
    ({request_id, action, state: status, created: new Date().toISOString()});
  const remote = {source_id: listing, dealer_code: 'dealer-a', category_id: 1020, api_version: 'v5',
    state: 'created', visible: true};
  return async (url, init) => {
    const {origin: target, pathname} = new URL(url);
    assert.equal(target, 'https://api.blocket.se');
    const path = pathname.replace('/pro-import-api/v5', '');
    state.calls.push(init.method + ' ' + path);
    if (path === '/vehicles/car/brand') return Response.json([{id:'volvo', name:'Volvo'}]);
    if (path === '/vehicles/car/models') return Response.json([{id:'v60', name:'V60'}]);
    if (path === '/vehicles/car/fuel') return Response.json([{id:'petrol', name:'Bensin'}]);
    if (path === '/car/validate') {
      state.review = JSON.parse(init.body);
      return Response.json({}, {status: ++state.validations === 1 ? 503 : 200});
    }
    if (path === '/car' && init.method === 'POST') {
      state.sent = JSON.parse(init.body);
      if (state.scenario === 'write') return timeout(init.signal, state);
      return Response.json({...remote, blocket_ad_id: null, log: [log(state.receipt, 'create', 'processing')]}, {status: 201});
    }
    assert.equal(path, '/car/' + listing);
    assert.equal(init.method, 'GET');
    if (++state.reads === 1 && state.scenario === 'read') return timeout(init.signal, state);
    const ref = state.reads < 3 ? id(900) : state.receipt;
    return Response.json({...remote, blocket_ad_id: '123456', log: [log(ref, 'create'), log(ref, 'publish')]});
  };
}

test('V5 receipt, read timeout, accepted rate, removal and period close', t => verify(t, 'read'));
test('V5 write timeout permits only reconciliation, no unproved publication', t => verify(t, 'write'));
test('V5 late evidence after sale requires a fresh manual removal receipt', t => verify(t, 'late'));

async function verify(t, scenario) {
  const db = await createDatabase({approveEstablishedFixtures: false});
  t.after(() => db.close());
  const image = await sharp({create: {width: 4, height: 3, channels: 3, background: '#174a52'}}).jpeg().toBuffer();
  const sql = await readFile(new URL('../../supabase/tests/blocket_group_delivery.sql', import.meta.url), 'utf8');
  const seed = sql.split('-- BEGIN BLOCKET FIXTURES')[1].split('-- END BLOCKET FIXTURES')[0];
  await db.exec(seed.replace("'image/jpeg',100,", "'image/jpeg'," + image.length + ','));
  const rpc = (name, args, actor = null) => {
    assert.match(name, /^[a-z_]+$/);
    const params = Object.keys(args).map((key, index) => {
      assert.match(key, /^p_[a-z0-9_]+$/);
      return key + ' => $' + (index + 1);
    });
    return asRole(db, actor ? 'authenticated' : 'service_role', actor, async tx => {
      const row = await tx.query('select public.' + name + '(' + params.join(',') + ') as result', Object.values(args));
      return row.rows[0].result;
    });
  };
  const state = {scenario, uploads: 0, validations: 0, reads: 0, calls: [], receipt: randomUUID()};
  const sdk = {
    storage: storage(image, state),
    rpc(name, args) {
      const pending = rpc(name, args).then(ok);
      pending.abortSignal = () => pending;
      return pending;
    },
  };
  const modules = await createSourceLoader();
  const runtime = modules.load('@/lib/advertising/blocket-runtime').createBlocketRuntime({
    environment: () => env, createServiceClient: () => sdk, fetch: syntheticProvider(state),
  });
  await rpc('configure_blocket_group', {
    p_group_id: group, p_expected_version: 0, p_group_reference: 'Test group', p_credential_reference: 'fixture_label',
    p_scope: 'dealer_group', p_status: 'active', p_reason: 'Local test group', p_acknowledged: true, p_request_id: randomUUID(),
  }, platform);
  await rpc('bind_blocket_company', {
    p_company_id: company, p_group_id: group, p_expected_group_version: 1, p_expected_connection_version: 0,
    p_dealer_code: 'dealer-a', p_evidence_reference: 'Local test evidence',
    p_valid_until: new Date(Date.now() + 86400000).toISOString(),
    p_reason: 'Local binding', p_acknowledged: true, p_request_id: randomUUID(),
  }, platform);
  assert.equal((await (await runtime.readiness(request({groupId: group}))).json()).status, 'ready');
  assert.equal(state.calls.length, 0);
  const rate = (amount, version) => rpc('save_advertising_channel_rate', {
    p_company_id: company, p_channel: 'blocket', p_unit_price_ore: amount,
    p_expected_version: version, p_request_id: randomUUID(),
  }, platform);
  const selection = {p_company_id: company, p_listing_id: listing, p_expected_version: 2, p_channels: ['blocket']};
  const quote = () => rpc('get_advertising_send_quote', selection, owner);
  const nonce = randomUUID();
  const send = q => rpc('send_vehicle_advertisement_priced', {
    ...selection, p_request_id: nonce, p_expected_quote_token: q.reviewToken,
  }, owner);
  await rate('10000', 0);
  const stale = await quote();
  await rate('12575', 1);
  await assert.rejects(send(stale), {code: '40001'});
  const reviewed = await quote(), sent = await send(reviewed);
  assert.equal(sent.quote.totalOre, '12575');
  const job = sent.jobs[0].id;
  await rate('99000', 2);
  assert.deepEqual(await send(reviewed), sent);
  const run = async desired => {
    const result = await runtime.job(request({}), job);
    assert.deepEqual(await result.json(), {ok: true, status: desired});
  };
  const publications = async () => (await db.query(`
    select p.id, p.job_id, p.provider_ad_id, d.provider_request_id, d.evidence_sha256,
           b.unit_price_ore::text as amount, b.rate_id,
           to_char(p.first_published_at at time zone 'Europe/Stockholm','YYYY-MM') as month
    from private.advertising_publications p
    join private.blocket_delivery_revisions d on d.job_id=p.job_id and d.provider_ad_id=p.provider_ad_id
    join private.advertising_publication_prices b on b.publication_id=p.id
  `)).rows;
  await run('retryable');
  assert.ok(!state.calls.includes('POST /car'));
  const pending = scenario === 'write' ? 'outcome_unknown' : 'submitted';
  await run(pending);
  assert.deepEqual(state.review, state.sent);
  assert.equal(state.sent.price[0].amount, 250000);
  assert.deepEqual(state.sent.image_urls, [state.mediaUrl]);
  assert.equal(state.uploads, 1);
  await run(pending);
  if (scenario !== 'late') {
    assert.equal(state.timeout, 'TimeoutError');
    assert.ok(state.elapsed >= 14500);
    t.diagnostic('Provider ' + scenario + ' aborted by local adapter after ' + Math.round(state.elapsed) + ' ms');
  }
  await run(pending);
  assert.equal((await publications()).length, 0);
  assert.equal((await db.query('select count(*)::int as n from private.advertising_publications')).rows[0].n, 0);
  const markSold = () => db.query("update public.stock_items set status='sold' where id=$1", [stock]);
  const removal = (params = {}) => rpc('advertising_removals', {p_company_id: company, ...params}, owner);
  if (scenario === 'write') {
    await run('outcome_unknown');
    assert.equal(state.calls.filter(c => c === 'POST /car').length, 1);
    assert.equal(state.reads, 3);
    const delivery = await rpc('get_blocket_delivery', {p_job_id: job});
    assert.equal(delivery.providerRequestId, null);
    assert.equal(delivery.status, 'outcome_unknown');
    assert.equal((await db.query('select count(*)::int as n from private.advertising_publication_prices')).rows[0].n, 0);
    await markSold();
    assert.equal((await removal()).items[0].id, job);
    return;
  }
  let firstReceipt;
  if (scenario === 'late') {
    await markSold();
    const [early] = (await removal()).items;
    firstReceipt = {p_job_id: job, p_revision: early.revision, p_reference: 'Local first receipt', p_action: 'verified'};
    await removal({...firstReceipt, p_action: 'requested'});
    assert.equal((await removal(firstReceipt)).items[0].status, 'verified');
  }
  await run('published');
  await run('published');
  assert.equal(state.calls.filter(c => c === 'POST /car').length, 1);
  assert.equal(state.reads, 3);
  const rows = await publications();
  assert.equal(rows.length, 1);
  const line = rows[0];
  assert.equal(line.job_id, job);
  assert.equal(line.provider_ad_id, '123456');
  assert.equal(line.provider_request_id, state.receipt);
  assert.match(line.evidence_sha256, /^[a-f0-9]{64}$/);
  assert.equal(line.amount, '12575');
  assert.equal(line.rate_id, reviewed.items[0].rateId);
  if (firstReceipt) {
    await assert.rejects(removal(firstReceipt), {code: '40001'});
  } else {
    assert.equal((await quote()).items[0].chargeOre, '0');
    await markSold();
  }
  const [task] = (await removal()).items;
  assert.equal(task.id, job);
  assert.equal(task.status, 'sold');
  const confirm = action => removal({p_job_id: job, p_revision: task.revision, p_action: action,
    p_reference: 'Simulated ' + action + ' 123456'});
  await assert.rejects(confirm('verified'), {code: '40001'});
  await confirm('requested');
  const result = await confirm('verified');
  assert.equal(result.items[0].status, 'verified');
  assert.deepEqual(await confirm('verified'), result);
  assert.equal((await db.query('select count(*)::int as n from private.advertising_removal_receipts')).rows[0].n, firstReceipt ? 4 : 2);

  const billing = actor => asRole(db, 'authenticated', actor, async tx => {
    const fn = actor === owner ? 'list_advertising_billing' : 'get_platform_advertising_billing';
    return (await tx.query('select public.' + fn + '($1,$2) r', [company, line.month])).rows[0].r;
  });
  const closeId = randomUUID();
  const close = (page, partial = false) => asRole(db, 'authenticated', platform, async tx =>
    (await tx.query('select public.lock_advertising_billing_period($1,$2,$3,true,$4,$5) r',
      [company, line.month, page.reviewToken, partial, closeId])).rows[0].r);
  await assert.rejects(close(await billing(platform), true), {code: '22023'});
  // Advance only this test process and the in-memory SQL clock. Retain all immutable rows.
  const [year, month] = line.month.split('-').map(Number);
  t.mock.timers.enable({apis: ['Date'], now: Date.UTC(year, month, 2, 12)});
  const page = await billing(platform);
  assert.equal(page.coverage, 'partial');
  await assert.rejects(close(page), {code: '22023'});
  const closed = await close(page, true);
  assert.deepEqual((await close(page, true)).locked, closed.locked);
  const dealer = await billing(owner);
  assert.equal(dealer.locked.id, closed.locked.id);
  assert.equal(dealer.locked.totalOre, '12575');
  const locked = JSON.parse(closed.locked.canonicalSnapshot);
  assert.equal(locked.items.length, 1);
  assert.equal(locked.items[0].publicationId, line.id);
  assert.equal(locked.items[0].unitPriceOre, line.amount);
  assert.equal(locked.items[0].rateVersion, 2);
  assert.deepEqual(await publications(), rows);
}

// Run from the repository root with Node 24, Python 3 and pdftotext.
// KEEP_ECONOMY_FILES=1 node docs/verification/ekonomi.mjs
// The invoice, payment references and people are all local synthetic fixtures.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture, id, A, U, C, call, read, ready, configure, issuancePage, issue } from '../../tests/helpers/advertising-credit/db-fixture.mjs';
import { generateAdvertisingBillingCsv } from '../../src/lib/advertising/billing-csv.ts';
import { createSourceLoader } from '../../tests/helpers/source-loader.mjs';
import { generateAdvertisingIssuedInvoicePdf } from '../../src/lib/documents/advertising-issued-invoice-pdf.ts';
import { generateAdvertisingCreditInvoicePdf } from '../../src/lib/documents/advertising-credit-invoice-pdf.ts';

function check(result) {
  assert.equal(result.ok, true, result.message);
  return result;
}

// Stand in for the two local signed-in users and the RPC transport. The actual
// server actions, SQL functions and migrations run against the fixture database.
async function actions(db) {
  const transport = user => ({
    async rpc(name, args) {
      assert.ok(['get_platform_advertising_payment_page', 'list_advertising_payment_page',
        'register_advertising_payment', 'get_platform_advertising_credit_page',
        'issue_advertising_credit_invoice'].includes(name));
      const names = Object.keys(args);
      assert.ok(names.every(key => /^p_[a-z_]+$/.test(key)));
      const params = names.map((key, index) => key + '=>$' + (index + 1));
      const data = await call(db, 'select public.' + name + '(' + params.join(',') + ') r', Object.values(args), user);
      return { data, error: null };
    },
  });
  const loader = await createSourceLoader({
    '@/lib/platform-admin/context': {
      requirePlatformAdminContext: async () => ({ userId: A, db: transport(A) }),
      PlatformAdminError: class extends Error {},
    },
    '@/lib/contracts/context': {
      requireContractContext: async companyId => {
        assert.equal(companyId, C);
        return { companyId, userId: U, role: 'finance', db: transport(U) };
      },
    },
    '@/lib/crm/context': { CrmError: class extends Error {} },
  });
  return {
    ...loader.load('@/lib/advertising/payment-actions'),
    ...loader.load('@/lib/advertising/payment-export-actions'),
    ...loader.load('@/lib/advertising/credit-actions'),
  };
}

function readBack(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

async function verifyPdf(path, bytes, expected) {
  await writeFile(path, bytes);
  const text = readBack('pdftotext', ['-layout', path, '-']).replace(/\s+/g, ' ');
  for (const phrase of expected) assert.ok(text.includes(phrase), phrase);
  return text;
}

// Parse the actual bytes separately from the application's CSV writer. The
// accounting expectations below are calculated from the original test inputs.
const readCsv = String.raw`
import csv, hashlib, json, pathlib, sys
from decimal import Decimal
path = pathlib.Path(sys.argv[1])
expected = json.loads(sys.argv[2])
assert hashlib.sha256(path.read_bytes()).hexdigest() == expected['sha256']
with path.open('r', encoding='utf-8-sig', newline='') as stream:
    rows = list(csv.reader(stream, delimiter=';', strict=True))
split = next(i for i, row in enumerate(rows) if row and row[0] == 'Journalnummer')
meta = {row[0]:row[1:] for row in rows[:split] if row}
assert 'inte bankverifiering' in meta['Manuell avstämning av annonsfaktura'][0]
assert meta['Fakturanummer'] == [expected['invoiceNumber']]
assert meta['Kreditfakturanummer'] == [expected['creditNumber']]
assert meta['Valuta'] == ['SEK']
assert meta['Status'] == [expected['status']]
lines = rows[split+1:rows.index([], split+1)]
assert len(lines) == len(expected['payments']) == int(meta['Antal journalposter'][0])
def check_money(cells, amount):
    assert cells == [str(amount), f"{amount//100},{amount%100:02d}"], cells
    assert Decimal(cells[1].replace(',', '.')) * 100 == amount
by_id = {line[6]:line for line in lines}
assert len(by_id) == len(lines)
paid = 0
for payment in expected['payments']:
    line = by_id[payment['paymentIdentifier']]
    assert len(line) == 15 and line[3] == 'Ökning'
    assert line[7:9] == [payment['bankReference'], payment['bookedDate']]
    assert line[11] == payment['reason']
    check_money(line[4:6], int(payment['amountOre']))
    paid += int(line[4])
gross = 80040 + 80040 // 4
credit = gross if expected['creditNumber'] else 0
balance = gross - credit - paid
check_money(meta['Fakturans ursprungliga bruttobelopp'], gross)
check_money(meta['Krediterat bruttobelopp'], credit)
check_money(meta['Återstående fordran före avstämda inbetalningar'], gross-credit)
check_money(meta['Manuellt avstämda inbetalningar efter administrativa återföringar'], paid)
check_money(meta['Kvar att betala'], max(balance, 0))
check_money(meta['Överskott att hantera separat'], max(-balance, 0))
assert ['Kredit och överskott anger inte att återbetalning har skett.'] in rows
print(path.name, expected['status'], 'inbetalt', paid, 'saldo', balance, 'öre')
`;

test('independent readers reconcile issued and credited PDFs with actual admin and dealer CSV exports', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'trafexa-ekonomi-'));
  if (process.env.KEEP_ECONOMY_FILES === '1') t.diagnostic(dir);
  else t.after(() => rm(dir, { recursive: true, force: true }));
  const db = await fixture();
  t.after(() => db.close());
  const assessment = await ready(db, '80040');
  await configure(db, assessment);
  const billingPath = join(dir, '00-underlag.csv');
  const billingCsv = () => read(db, assessment.month).then(generateAdvertisingBillingCsv);
  const originalCsv = await billingCsv();
  await writeFile(billingPath, originalCsv);
  t.diagnostic(readBack('python3', ['-I', '-c', String.raw`
import csv, sys
with open(sys.argv[1], encoding='utf-8-sig', newline='') as stream:
    rows = list(csv.reader(stream, delimiter=';', strict=True))
assert ['Månad', sys.argv[2]] in rows
assert ['Valuta', 'SEK'] in rows
assert ['Blocket', '1', '80040'] in rows
assert ['Totalt', '1', '80040'] in rows
print('Låst underlag', sys.argv[2], '80040 öre exklusive moms')
`, billingPath, assessment.month]).trim());

  const issuance = await issuancePage(db, assessment);
  const { invoice } = await issue(db, issuance);
  assert.equal((await issue(db, issuance)).invoice.id, invoice.id);
  const { invoiceNumber } = invoice;
  await verifyPdf(join(dir, 'faktura.pdf'), await generateAdvertisingIssuedInvoicePdf(invoice), [
    'Fakturanummer: ' + invoiceNumber, 'Summa exklusive moms: 800,40 SEK',
    'Moms 25 %: 200,10 SEK', 'Att betala: 1 000,50 SEK',
  ]);
  await db.query("update public.memberships set role='finance' where user_id=$1", [U]);
  const api = await actions(db);
  const scope = { companyId: C, invoiceId: invoice.id };
  const page = async () => check(await api.getPlatformAdvertisingPaymentPageAction({ ...scope, beforeSequence: null })).page;
  const review = p => ({ ...scope, expectedInvoiceSourceHash: invoice.sourceHash, expectedReviewToken: p.reviewToken });
  const payment = (p, n, amountOre) => ({
    ...review(p), requestId: id(6000 + n), paymentIdentifier: 'BANK-00' + n,
    bankReference: '0012; "Öresund" ' + n, amountOre, bookedDate: p.businessDate,
    reason: 'Inbetalning enligt syntetisk testfil', reviewAcknowledged: true,
    replacesEntryId: null, expectedReplacedEntryHash: null,
  });
  async function exported(filename, status, payments, creditNumber = '') {
    const input = review(await page());
    const admin = check(await api.getPlatformAdvertisingPaymentExportAction(input)).export;
    const dealer = check(await api.getAdvertisingPaymentExportAction(input)).export;
    assert.equal(dealer.actorRole, 'finance');
    assert.equal(admin.actorRole, 'platform_admin');
    assert.equal(dealer.csv, admin.csv);
    assert.equal(dealer.sha256, admin.sha256);
    const path = join(dir, filename);
    await writeFile(path, dealer.csv);
    t.diagnostic(readBack('python3', ['-I', '-c', readCsv, path, JSON.stringify({
      status, invoiceNumber, creditNumber, payments, sha256: dealer.sha256,
    })]).trim());
  }
  async function registeredOnce(request, secondRequestId) {
    const entry = check(await api.registerAdvertisingPaymentAction(request)).entry;
    assert.equal(check(await api.registerAdvertisingPaymentAction(request)).entry.id, entry.id);
    const duplicate = await api.registerAdvertisingPaymentAction({
      ...request, ...review(await page()), requestId: secondRequestId,
    });
    assert.equal(duplicate.code, 'conflict');
  }

  await exported('01-obetald.csv', 'Obetald', []);
  const first = payment(await page(), 1, '10050');
  await registeredOnce(first, id(6101));
  await exported('02-delbetalning.csv', 'Delbetald', [first]);

  const previous = await page();
  const original = { companyId: C, originalInvoiceId: invoice.id };
  const p = check(await api.getPlatformAdvertisingCreditPageAction(original)).page;
  const creditRequest = {
    ...original, expectedOriginalSourceHash: invoice.sourceHash, expectedSeriesId: p.series.id,
    expectedSeriesReviewToken: p.series.reviewToken, expectedReviewToken: p.preview.reviewToken,
    reason: 'Felaktig faktura helkrediteras', reviewAcknowledged: true, requestId: id(6200),
  };
  const { credit } = check(await api.issueAdvertisingCreditInvoiceAction(creditRequest));
  assert.equal(check(await api.issueAdvertisingCreditInvoiceAction(creditRequest)).credit.id, credit.id);
  const text = await verifyPdf(join(dir, 'kredit.pdf'), await generateAdvertisingCreditInvoicePdf(credit), [
    'Kreditfakturanummer: ' + credit.creditNumber, 'Avser faktura: ' + invoiceNumber,
    'Krediteras exklusive moms: -800,40 SEK', 'Krediterad moms 25 %: -200,10 SEK',
    'Krediteras inklusive moms: -1 000,50 SEK',
  ]);
  assert.doesNotMatch(text, /Att betala:|Förfallodatum:|Bankgiro:/);
  assert.equal((await api.getPlatformAdvertisingPaymentExportAction(review(previous))).code, 'conflict');
  assert.equal((await api.registerAdvertisingPaymentAction(payment(previous, 3, '50'))).code, 'conflict');
  await exported('03-krediterad.csv', 'Krediterad', [first], credit.creditNumber);
  const late = payment(await page(), 2, '50');
  await registeredOnce(late, id(6102));
  await exported('04-sen-betalning.csv', 'Krediterad', [first, late], credit.creditNumber);
  assert.equal(await billingCsv(), originalCsv);
});

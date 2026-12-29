import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {generateOfferPdf} from '../../src/lib/documents/offer-pdf.ts';
import {createSourceLoader} from '../../tests/helpers/source-loader.mjs';
// Run from the project root after npm run test:setup. Only in-memory PGlite is used.
import { createDatabase, asRole } from '../../tests/crm-db/helpers.mjs';
import {
  parseStockCsv,
  suggestStockMapping,
  validateStockRows,
} from '../../src/lib/data/stock-import.mjs';
const id = (n) => 'ee170000-0000-4000-8001-' + String(n).padStart(12, '0');
const U = id(1),
  C = id(3);
const db = await createDatabase({ includeSigningArchive: false });
const run = (q, params) =>
  asRole(db, 'authenticated', U, (t) => t.query(q, params));
try {
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at)values($1,'review@example.invalid',now())",
    [U],
  );
  await db.query(
    "insert into public.companies(id,name,organisation_number,created_by)values($1,'Test','9939000001',$2)",
    [C, U],
  );
  await db.query(
    "insert into public.memberships(company_id,user_id,role)values($1,$2,'owner')",
    [C, U],
  );
  const headers =
    'Pris;Regnr;Märke;Modell;Årsmodell;Kilometer;Drivmedel;Växellåda;Inköpspris;Försäljningspris;Momsmodell';
  const car =
    '10000;ABC123;Volvo;V60;2023;25000;diesel;automat;120000;159000;standard';
  function preview(body, columns = headers) {
    const data = parseStockCsv(columns + '\n' + body);
    const mapping = suggestStockMapping(data.headers);
    assert.equal(mapping.asking_price,-1);
    assert.equal(validateStockRows(data, mapping).canImport,false);
    const chosen = data.headers.indexOf('Försäljningspris');
    mapping.asking_price = chosen;
    mapping.confirmed_asking_price = chosen;
    console.log('Vald priskolumn', data.headers[mapping.asking_price]);
    return validateStockRows(data, mapping);
  }
  const invalid = preview('\n' + car.replace('25000', 'fel'));
  assert.ok(invalid.issues.some(issue=>issue.row===3));
  console.log('Fel på fysisk rad 3',invalid.issues);
  const rotate = (text) =>
    [...text.split(';').slice(1), text.split(';')[0]].join(';');
  const control = preview(rotate(car), rotate(headers));
  console.log(
    'Omvänd kolumnordning, pris i kr',
    control.rows[0]?.asking_price_ore / 100,
  );
  const review = preview(car);
  console.log('Import tillåten', review.canImport, review.issues);
  assert.equal(control.rows[0].asking_price_ore,15900000);
  assert.equal(review.canImport,true);
  assert.equal(review.rows[0].asking_price_ore,15900000);
  if (review.canImport) {
    await run('select public.import_stock_batch($1,$2,$3)', [
      C,
      id(11),
      JSON.stringify(review.rows),
    ]);
    console.log(
      'Läst från lager i kr',
      (
        await db.query(
          'select asking_price_ore/100 as price from public.stock_items',
        )
      ).rows,
    );
  }
  await db.exec(`insert into public.vehicles(id,company_id,registration_number,make,model,model_year) values('${id(5)}','${C}','TES123','Test','Car',2024);
insert into public.stock_items(id,company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme) values('${id(6)}','${C}','${id(5)}',10000000,15000000,'unknown');
insert into public.customers(id,company_id,name) values('${id(7)}','${C}','Testkund');
insert into public.deals(id,company_id,stock_item_id,customer_id,sale_price_ore,created_by) values('${id(8)}','${C}','${id(6)}','${id(7)}',15000000,'${U}');`);
  // The chosen price must reach the deal, calculation and PDF. No public
  // document is stored or sent by this probe.
  const stock = (await db.query(`
    select s.id,s.asking_price_ore::text,s.purchase_price_ore::text
    from public.stock_items s join public.vehicles v on v.id=s.vehicle_id
    where v.registration_number='ABC123'`)).rows[0];
  await run('select public.create_deal($1,$2,$3,$4)',[C,stock.id,id(7),stock.asking_price_ore]);
  const deal=(await db.query('select id,sale_price_ore::text from public.deals where stock_item_id=$1',[stock.id])).rows[0];
  assert.equal(deal.sale_price_ore,'15900000');
  const expiry=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}).format(new Date(Date.now()+14*86400000));
  await run("select public.create_offer_version_with_trade_in($1,$2,$3,'Test', $4,true,null,null,0,$5)",[C,deal.id,id(15),expiry,deal.sale_price_ore]);
  const offer=(await db.query('select id,snapshot from public.offers where deal_id=$1',[deal.id])).rows[0];
  assert.equal(offer.snapshot.sale_price_ore,deal.sale_price_ore);
  const {calculateVehicle}=(await createSourceLoader()).load('@/lib/calculations/vehicle-calculation');
  for(const deductibleVatOre of [null,'0']){
    const result=calculateVehicle({companyId:C,stockItemId:stock.id,version:'1',
      saleGrossOre:deal.sale_price_ore,purchaseGrossOre:stock.purchase_price_ore,
      vatScheme:'standard',vatBasisConfirmed:true,purchaseVatOre:'0',
      costs:[{id:id(16),description:'Test',grossOre:'12345',deductibleVatOre}]});
    assert.equal(result.outputVatOre,offer.snapshot.vat.amount_ore);
    assert.equal(result.netResultOre,deductibleVatOre===null?null:'707655');
  }
  const bytes=await generateOfferPdf(offer.snapshot,offer.id);
  const pdf=spawnSync('pdftotext',['-layout','-','-'],{input:bytes,encoding:'utf8'});
  assert.equal(pdf.status,0);
  assert.match(pdf.stdout,/Totalpris inklusive eventuell moms: 159 000,00 SEK/);
  assert.match(pdf.stdout,/Moms: 31 800,00 SEK/);
  console.log('Affär, kalkyl, offert och PDF stämmer överens.');
  await db.query(`with v as (
    insert into public.vehicles(company_id,registration_number,make,model,model_year)
    select $1,'T'||lpad(n::text,5,'0'),'Test','Exempel',2024 from generate_series(1,501) n returning id
   ) insert into public.stock_items(company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme)
    select $1,id,10000,15000,'unknown' from v`,[C]);
  const newest=await db.query('select id from public.stock_items order by created_at desc,id desc limit 500');
  assert.ok(!newest.rows.some(row=>row.id===stock.id));
  const duplicate=await run('select public.stock_import_duplicate_registrations($1,$2) as regs',[C,['ABC123']]);
  assert.deepEqual(duplicate.rows[0].regs,['ABC123']);
  await assert.rejects(run('select public.import_stock_batch($1,$2,$3)',[C,id(17),JSON.stringify(review.rows)]),{code:'23505'});
  console.log('Dubblett utanför senaste 500 avvisad.');
  await run("select public.cancel_deal($1,$2,'draft','Test av flöde',$3)", [
    C,
    id(8),
    id(9),
  ]);
  await assert.rejects(run(
    "select public.create_finance_intake_request($1,$2,'purchase',$3,15000000,0,null,null)",
    [C, id(10), id(8)],
  ),error=>error.code==='P1014');
  assert.equal((await db.query('select * from public.finance_applications')).rows.length,0);
  console.log(
    (
      await db.query(
        'select d.status deal,f.status finance from public.deals d join public.finance_applications f on f.deal_id=d.id',
      )
    ).rows,
  );
} finally {
  await db.close();
}

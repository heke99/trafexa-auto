import { existingDataChecks } from '../helpers/existing-data-checks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, asRole } from '../company-team-db/helpers.mjs';
import { parseStockCsv, suggestStockMapping, validateStockRows } from '../../src/lib/data/stock-import.mjs';

const id=n=>'b0410000-0000-4000-8000-'+String(n).padStart(12,'0');
const company=id(1), actor=id(2), customer=id(3);

test('stock mileage limit, historical readings, selected CSV price and next deal agree',async()=>{
 const db=await createDatabase();
 const call=(sql,args)=>asRole(db,'authenticated',actor,tx=>tx.query(sql,args));
 try{
  await db.query("insert into auth.users(id,email,email_confirmed_at)values($1,'owner-stock@example.test',now())",[actor]);
  await db.query("insert into public.companies(id,name,organisation_number,created_by)values($1,'Ours','5568554884',$2)",[company,actor]);
  await db.query("insert into public.memberships(company_id,user_id,role)values($1,$2,'owner')",[company,actor]);
  await db.query("insert into public.customers(id,company_id,name)values($1,$2,'Testkund')",[customer,company]);
  // The isolated fixture represents a pre-migration vehicle. Re-enable the rule before exercising any RPC.
  await db.exec(`alter table public.vehicles disable trigger check_vehicle_mileage;
   insert into public.vehicles(company_id,registration_number,make,model,model_year,mileage_km)values('${company}','OLD101','Volvo','V60',2022,2500000);
   alter table public.vehicles enable trigger check_vehicle_mileage;`);
  const old=await db.query("update public.vehicles set model='V70',mileage_km=mileage_km where registration_number='OLD101' returning mileage_km");
  assert.equal(old.rows[0].mileage_km,2500000);
  await assert.rejects(db.query("update public.vehicles set mileage_km=2500001 where registration_number='OLD101'"),{code:'22023'});
  for(const [i,km] of [1999999,2000000,2000001].entries()){
   const manual=()=>call("select public.create_stock($1,$2,'Saab','9-3',2015,$3,'petrol','manual',10000,15000000,'standard')",[company,'MAN10'+i,km]);
   const priceCols=i===0?'Pris;Försäljningspris':'Försäljningspris;Pris';
   const prices=i===0?'10000;159000':'159000;10000';
   const parsed=parseStockCsv(`registration_number;make;model;model_year;mileage_km;fuel;gearbox;purchase_price;${priceCols};vat_scheme\nCSV10${i};Volvo;V60;2022;2000000;petrol;automatic;90000;${prices};standard`);
   const mapping=suggestStockMapping(parsed.headers);
   assert.equal(validateStockRows(parsed,mapping).canImport,false);
   mapping.asking_price=mapping.confirmed_asking_price=parsed.headers.indexOf('Försäljningspris');
   const [car]=validateStockRows(parsed,mapping).rows;
   const batch=()=>call('select public.import_stock_batch($1,$2,$3)',[company,id(10+i),JSON.stringify([{...car,mileage_km:km}])]);
   if(km>2000000){
    await assert.rejects(manual(),{code:'22023'});
    await assert.rejects(batch(),{code:'22023'});
    break;
   }
   await manual();await batch();
   const row=(await db.query('select s.id,s.asking_price_ore,v.mileage_km from public.stock_items s join public.vehicles v on v.id=s.vehicle_id where v.registration_number=$1',[car.registration_number])).rows[0];
   assert.equal(row.mileage_km,km);
   assert.equal(Number(row.asking_price_ore),15900000);
   await call('select public.create_deal($1,$2,$3,$4)',[company,row.id,customer,row.asking_price_ore]);
   const deal=await db.query('select sale_price_ore from public.deals where stock_item_id=$1',[row.id]);
   assert.equal(Number(deal.rows[0].sale_price_ore),15900000);
  }
  assert.equal((await db.query('select id from public.stock_items')).rows.length,4);
  await db.query("insert into private.demo_requests(name,email,company) select 'Person','sample@example.test','AB Test' from generate_series(1,2)");
  await db.query("insert into public.finance_applications(company_id,created_by,product,requested_amount_ore) select $1,$2,'stock',5000 from generate_series(1,2)",[company,actor]);
  await db.query("insert into public.customers(company_id,name,email) select $1,'Test','sample@example.test' from generate_series(1,2)",[company]);
  await db.query("insert into private.company_team_invitations(company_id,email,role,invited_by) values ($1,'team@example.test','admin',$2)",[company,actor]);
  await db.query("update public.stock_items set asking_price_ore=500000 where vehicle_id=(select id from public.vehicles where registration_number='CSV101')");
  const atypical={registration_number:'LOW123',make:'Volvo',model:'V60',model_year:2022,mileage_km:60000,
    fuel:'petrol',gearbox:'automatic',purchase_price_ore:9000000,asking_price_ore:1000000,vat_scheme:'standard'};
  await call('select public.import_stock_batch($1,$2,$3)',[company,id(80),JSON.stringify([atypical])]);
  const report=await existingDataChecks(db);
  for(const key of ['webbansokan_24h','finansarende_24h','kundgrupper','oppen_team','import_andrat_lagerpris','fordon_over_2000000_km']) assert.equal(report[key],1,key);
  assert.equal(report.importerade_rader_med_kvitto,3);
  assert.equal(report.import_under_inkop,1);
 }finally{await db.close()}
});

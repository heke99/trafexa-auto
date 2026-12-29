import assert from 'node:assert/strict';
import test from 'node:test';
import { database, C, CUSTOMER, U, SALE, rpc, id } from './trade-in-offer-qa/fixtures.mjs';
import {validAttempt} from '../src/components/pending-attempt.ts';

test('lead receipt is scoped, expires and intentional additional leads preserve the customer',async t=>{
 const db=await database();t.after(()=>db.close());
 const args=[C,id(880),CUSTOMER,'Andra förfrågan'];
 const lead=await rpc(db,U,'create_existing_customer_lead',args);
 assert.equal(await rpc(db,U,'create_existing_customer_lead',args),lead);
 assert.equal(await rpc(db,U,'get_lead_receipt',args.slice(0,2)),lead);
 assert.equal(await rpc(db,SALE,'get_lead_receipt',args.slice(0,2)),null);
 await assert.rejects(rpc(db,U,'create_existing_customer_lead',[...args.slice(0,3),'Andrat innehåll']),{code:'22023'});
 await assert.rejects(rpc(db,U,'create_existing_customer_lead',[C,id(881),id(829),'Fel kund']),{code:'42501'});
 assert.equal((await db.query('select * from public.customers')).rows.length,1);
 assert.equal((await db.query('select * from public.leads')).rows.length,1);
 await db.query("update private.lead_intakes set created_at=now()-interval '7 days'");
 assert.equal(await rpc(db,U,'get_lead_receipt',args.slice(0,2)),null);
 assert.equal(validAttempt({id:id(880),startedAt:Date.now()-604800000},604800000),false);
});

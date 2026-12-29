import assert from 'node:assert/strict';
import test from 'node:test';
import { database, C, DEAL, OTHERDEAL, STOCK, U, BUYER, rpc, legacyOffer, id } from './trade-in-offer-qa/fixtures.mjs';

for (const state of ['protected','expired','competing']) test('offer acceptance after reservation transition '+state, async t => {
  const db = await database();
  t.after(() => db.close());
  const offer = await legacyOffer(db);
  const review = (await rpc(db,U,'publish_offer_review',[C,DEAL,offer,id(300)])).review;
  const reserve = async (deal, interval) => {
    await db.query("update public.stock_items set status='reserved' where id=$1",[STOCK]);
    await db.query("update public.deals set status='reserved' where id=$1",[deal]);
    await db.query("insert into public.reservations(company_id,stock_item_id,deal_id,expires_at,created_by) values ($1,$2,$3,now()+$4::interval,$5)",[C,STOCK,deal,interval,U]);
  };
  await reserve(DEAL,state==='protected'?'1 hour':'-1 minute');
  await db.query('select private.expire_stock_reservations($1)',[STOCK]);
  if(state==='competing') await reserve(OTHERDEAL,'2 hours');
  const args=[review.id,review.version,'accepted','QA Customer',null,'2026-10-14',id(301)];
  const result = await rpc(db,BUYER,'respond_offer_review',args);
  assert.deepEqual(await rpc(db,BUYER,'respond_offer_review',args),result);
  assert.equal(result.review.status,'accepted');
  const {availability}=result.review;
  assert.equal(availability.stock,state==='expired'?'available':'reserved');
  assert.equal(availability.protected,state==='protected');
  assert.equal(availability.expiresAt!==null,state==='protected');
  const dealer = await rpc(db,U,'list_deal_offer_reviews',[C,DEAL]);
  assert.deepEqual(dealer.reviews[0].availability,availability);
  const {rows}=await db.query('select summary from private.customer_contacts where follow_up_status=\'pending\'');
  assert.equal(rows.length,state==='protected'?0:1);
  if(rows.length) assert.match(rows[0].summary,/QA123 accepterades utan reservation/);
  const active = await db.query("select deal_id from public.reservations where status='active'");
  assert.deepEqual(active.rows.map(r=>r.deal_id),state==='expired'?[]:[state==='competing'?OTHERDEAL:DEAL]);
});

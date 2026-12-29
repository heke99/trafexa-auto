import { gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { database, rpc, U, C, CUSTOMER, DEAL, id, legacyOffer, offerExpiry } from './trade-in-offer-qa/fixtures.mjs';

test('offer database coverage matches the shipped PDF fonts and wrapper', () => {
  const sql = readFileSync('supabase/migrations/20261118120001_offer_pdf_coverage.sql','utf8');
  const actual = new Set();
  for (const [,a,b] of sql.matchAll(/\[(\d+),(\d+)\)/g)) {
    for(let i=Number(a);i<Number(b);i++) actual.add(i);
  }
  const expected = new Set([9,10,13,8232,8233]);
  for (const name of ['EastAsian.ttf.gz','DejaVuSans.ttf']) {
    const bytes = readFileSync('assets/fonts/'+name);
    const font = fontkit.create(name.endsWith('.gz') ? gunzipSync(bytes) : bytes);
    for (const n of font.characterSet) if(n>=32) expected.add(n);
  }
  assert.deepEqual(actual, expected);
});

test('both offer RPCs reject unprintable content before freezing and allow a corrected retry', async (t) => {
  const db = await database();
  t.after(() => db.close());
  const create = terms => rpc(db,U,'create_offer_version_with_trade_in',[C,DEAL,id(770),terms,offerExpiry,true,null,null,0,20000]);
  await assert.rejects(create('Bil 🚗'),{code:'22023',detail:'villkoren U+1F697'});
  await db.query('update public.customers set name=$1 where id=$2',['Åsa 🚗',CUSTOMER]);
  await assert.rejects(legacyOffer(db),{code:'22023',detail:'kundnamnet U+1F697'});
  assert.equal((await db.query('select * from public.offers')).rows.length,0);
  await db.query('update public.customers set name=$1 where id=$2',['李明',CUSTOMER]);
  await create('Vinterdäck ingår.\n\tÖvrigt');
  const { rows } = await db.query('select snapshot from public.offers');
  assert.equal(rows.length,1);
  assert.equal(rows[0].snapshot.customer.name,'李明');
});

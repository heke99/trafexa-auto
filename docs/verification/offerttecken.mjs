// Lokal testdatabas och ordinarie PDF-rutt med en simulerad företagskontext.
import { registerHooks } from "node:module";
import {
  database,
  rpc,
  U,
  C,
  CUSTOMER,
  DEAL,
  id,
  offerExpiry,
} from "../../tests/trade-in-offer-qa/fixtures.mjs";
import { asRole } from "../../tests/crm-db/helpers.mjs";
const db = await database();
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (name === "@/lib/documents/offer-pdf")
      return {
        shortCircuit: true,
        url: new URL("../../src/lib/documents/offer-pdf.ts", import.meta.url)
          .href,
      };
    if (name === "@/lib/data/company-context")
      return {
        shortCircuit: true,
        url: "data:text/javascript,export const getActiveCompanyContext=()=>globalThis.testContext",
      };
    return next(name, ctx);
  },
});
try {
  const { GET } = await import(
    "../../src/app/api/offers/[offerId]/pdf/route.ts"
  );
  globalThis.testContext = {
    company: C,
    db: {
      from(table) {
        if (table !== "offers") throw Error("Fel tabell");
        const fields = {};
        return {
          select() {
            return this;
          },
          eq(k, v) {
            fields[k] = v;
            return this;
          },
          async maybeSingle() {
            const result = await asRole(db, "authenticated", U, (t) =>
              t.query(
                "select id,company_id,deal_id,version,snapshot from public.offers where company_id=$1 and id=$2",
                [fields.company_id, fields.id],
              ),
            );
            return { data: result.rows[0] };
          },
        };
      },
    },
  };
  let n = 0;
  for (const [name, terms] of [
    ["Åsa Öberg", "Vinterdäck ingår."],
    ["李明", "Vinterdäck ingår."],
    ["Åsa Öberg", "Vinterdäck ingår 🚗"],
    ["Åsa Öberg", "Vinterdäck ingår."],
  ]) {
    await db.query("update public.customers set name=$1 where id=$2", [
      name,
      CUSTOMER,
    ]);
    try { await rpc(db, U, "create_offer_version_with_trade_in", [
      C,
      DEAL,
      id(770 + n),
      terms,
      offerExpiry,
      true,
      null,
      null,
      n,
      20000,
    ]);
    } catch (error) {
      if (error.code !== '22023' || error.detail !== 'villkoren U+1F697' || !terms.includes('🚗')) throw error;
      console.log({sparad:false, resultat:error.detail});
      continue;
    }
    n++;
    const {
      rows: [row],
    } = await db.query(
      "select id,snapshot from public.offers where deal_id=$1 and version=$2",
      [DEAL, n],
    );
    const res = await GET(new Request("https://fixture.invalid"), {
      params: Promise.resolve({ offerId: row.id }),
    });
    console.log({
      version: n,
      sparad:
        row.snapshot.customer.name === name && row.snapshot.terms === terms,
      status: res.status,
      resultat: res.ok ? res.headers.get("Content-Type") : await res.text(),
    });
  }
} finally {
  hooks.deregister();
  delete globalThis.testContext;
  await db.close();
}

import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(new URL("../../package.json", import.meta.url)),
  { chromium, expect } = require("@playwright/test"),
  Chromium = require("@sparticuz/chromium").default,
  { webpack } = require("next/dist/compiled/webpack/webpack");
const repo = fileURLToPath(new URL("../../", import.meta.url));
let directory, browser, bundle;
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  companyId = id(1),
  actorUserId = id(2),
  vehicle = {
    make: "Volvo",
    model: "V60",
    year: 2022,
    mileageKm: 80000,
    fuel: "petrol",
    gearbox: "automatic",
    priceOre: "25000000",
    currency: "SEK",
    seller: "Andra bilfirman",
  };
before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-network-ui-"));
  bundle = resolve(directory, "fixture.js");
  await writeFile(
    resolve(directory, "entry.js"),
    `import React from '${repo}node_modules/react/index.js';import {createRoot} from '${repo}node_modules/react-dom/client.js';import{DealerNetwork}from'${repo}src/components/dealer-network.tsx';const root=createRoot(document.getElementById('root'));window.mountNetwork=props=>root.render(React.createElement(DealerNetwork,props));`,
  );
  await writeFile(
    resolve(directory, "actions.js"),
    `export const getDealerNetworkAction=(...args)=>window.fixture.read(...args);export const getDealerNetworkMoreAction=(...args)=>window.fixture.more(...args);export const mutateDealerNetworkAction=(...args)=>window.fixture.write(...args);`,
  );
  await writeFile(
    resolve(directory, "style.js"),
    'export default {network:"network"};',
  );
  const compiler = webpack({
    mode: "development",
    target: "web",
    devtool: false,
    context: repo,
    entry: resolve(directory, "entry.js"),
    output: { path: directory, filename: "fixture.js" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@/lib/dealer-network/actions$": resolve(directory, "actions.js"),
        "./dealer-network.module.css$": resolve(directory, "style.js"),
        "@": resolve(repo, "src"),
      },
      modules: [resolve(repo, "node_modules"), "node_modules"],
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: resolve(repo, "tests/helpers/contract-ui/swc-loader.cjs"),
        },
      ],
    },
  });
  await new Promise((done, reject) =>
    compiler.run((error, stats) =>
      compiler.close(() =>
        error || stats.hasErrors()
          ? reject(error || Error(stats.toString({ all: false, errors: true })))
          : done(),
      ),
    ),
  );
  browser = await chromium.launch({
    executablePath: await Chromium.executablePath(),
    args: Chromium.args.filter((x) => x !== "--single-process"),
    headless: true,
  });
});
after(async () => {
  await browser?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});
async function setup(role = "owner", demo = false, width = 390) {
  const p = await browser.newPage({ viewport: { width, height: 1100 } });
  await p.route("**/*", (route) =>
    route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
  );
  await p.goto("https://network.fixture.invalid");
  await p.addStyleTag({
    content: await readFile(resolve(repo, "src/app/globals.css"), "utf8"),
  });
  await p.addStyleTag({
    content: await readFile(
      resolve(repo, "src/components/dealer-network.module.css"),
      "utf8",
    ),
  });
  await p.evaluate(
    ({ companyId, actorUserId, role, vehicle, id }) => {
      let serial = 0;
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: () =>
          `20000000-0000-4000-8000-${String(++serial).padStart(12, "0")}`,
      });
      window.fixture = {
        calls: [],
        fail: false,
        read: async (...args) => {
          window.fixture.calls.push({ kind: "read", args });
          return {
            ok: true,
            data: {
              companyId,
              actorId: actorUserId,
              role,
              items: [{ id, version: 1, vehicle }],
              own: ["owner", "admin"].includes(role)
                ? [
                    {
                      stockId: id,
                      title: "Vår Volvo",
                      registration: "ABC123",
                      status: "available",
                      listingId: null,
                      version: 0,
                      published: false,
                      live: false,
                      source: vehicle,
                    },
                  ]
                : [],
              threads: [],
              hasMore: false,
            },
          };
        },
        write: async (...args) => {
          window.fixture.calls.push({ kind: "write", args });
          return window.fixture.fail
            ? {
                ok: false,
                code: "unavailable",
                error: "Resultatet kunde inte bekräftas.",
              }
            : { ok: true, data: { id } };
        },
      };
    },
    { companyId, actorUserId, role, vehicle, id: id(4) },
  );
  await p.addScriptTag({ path: bundle });
  await p.evaluate((props) => window.mountNetwork(props), {
    companyId,
    actorUserId,
    role,
    demo,
  });
  return p;
}
test("ny sökning med redan öppnat formulär", async () => {
  const p = await setup("sales");
  p.setDefaultTimeout(7500);
  try {
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("Visa intresse");
    await p.locator("textarea").fill("Test");
    await p.getByRole("checkbox").check();
    await p.evaluate(() => {
      let prev = window.fixture.read;
      window.fixture.read = async (...args) => {
        const r = await prev(...args);
        r.data.items[0].vehicle = {
          ...r.data.items[0].vehicle,
          seller: "Ny säljare",
        };
        r.data.items[0].id = "10000000-0000-4000-8000-000000000005";
        return r;
      };
    });
    await p.getByLabel(/Sök märke/).fill("Ny säljare");
    await click("Sök");
    await p.getByText(/Ny säljare/).waitFor();
    await expect(p.getByRole("button", { name: "Skicka intresseanmälan" })).toHaveCount(0);
    assert.equal(await p.evaluate(()=>window.fixture.calls.filter(r=>r.kind==="write").length),0);
    await click("Visa intresse");
    await expect(p.getByRole("checkbox")).not.toBeChecked();
    await p.locator("textarea").fill("Test");
    await p.getByRole("checkbox").check();
    await click("Skicka intresseanmälan");
    await expect(p.getByRole("status")).toContainText("sparad");
    assert.deepEqual(await p.evaluate(()=>window.fixture.calls.filter(r=>r.kind==="write").map(r=>r.args[2].listingId)),[id(5)]);
  } finally {
    await p.close();
  }
});

import {
  createDatabase,
  asRole,
} from "../../tests/company-team-db/helpers.mjs";
test("Svar efter borttappat kvitto och ny aktivitet i sista samtalet", async () => {
  const id = (n) => `bb171700-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const db = await createDatabase();
  const p = await setup("owner");
  p.setDefaultTimeout(9000);
  try {
    await db.query(
      "insert into auth.users(id,email,email_confirmed_at)values($1,'owner-pagination@example.test',now()),($2,'foreign-pagination@example.test',now()),($3,'finance-pagination@example.test',now())",
      [id(1), id(2), id(3)],
    );
    await db.query(
      "insert into public.companies(id,name,organisation_number,created_by)values($1,'Ours','5568554884',$3),($2,'Other','5568554884',$4)",
      [id(101), id(102), id(1), id(2)],
    );
    await db.query(
      "insert into public.memberships(company_id,user_id,role)values($1,$3,'owner'),($2,$4,'owner'),($1,$5,'finance')",
      [id(101), id(102), id(1), id(2), id(3)],
    );
    await db.query(
      "insert into public.vehicles(id,company_id,registration_number,make,model,model_year)select ('bb171700-0000-4000-8000-'||lpad((1000+n)::text,12,'0'))::uuid,$1,'REG'||n,'Volvo','V60',2022 from generate_series(1,503)n",
      [id(101)],
    );
    await db.query(
      "insert into public.stock_items(id,company_id,vehicle_id,purchase_price_ore,asking_price_ore,vat_scheme)select ('bb171700-0000-4000-8000-'||lpad((right(id::text,12)::bigint+1000)::text,12,'0'))::uuid,$1,id,10000,20000,'unknown'from public.vehicles where company_id=$1",
      [id(101)],
    );
    await db.query(
      "insert into private.dealer_network_listings(id,company_id,stock_id,source)select ('bb171700-0000-4000-8000-'||lpad((3000+n)::text,12,'0'))::uuid,$1,('bb171700-0000-4000-8000-'||lpad((2000+n)::text,12,'0'))::uuid,'{}' from generate_series(1,103)n",
      [id(101)],
    );
    await db.query(
      "insert into private.dealer_network_inquiries(id,listing_id,buyer_company_id,seller_company_id,sender_email,vehicle_title,created_at)select ('bb171700-0000-4000-8000-'||lpad((4000+n)::text,12,'0'))::uuid,('bb171700-0000-4000-8000-'||lpad((3000+n)::text,12,'0'))::uuid,$2,$1,'contact@example.test','Vehicle'||n,'2026-11-17T12:00:00Z' from generate_series(1,103)n",
      [id(101), id(102)],
    );
    const call = (fn, args, actor = id(1)) =>
      asRole(
        db,
        "authenticated",
        actor,
        async (tx) =>
          (
            await tx.query(
              `select public.${fn}(${args.map((_, i) => "$" + (i + 1)).join(",")})data`,
              args,
            )
          ).rows[0].data,
      );
    await db.exec(
      "update private.dealer_network_inquiries set created_at='2025-01-01'::timestamptz-right(id::text,4)::int*interval '1 minute'; insert into private.dealer_network_messages(inquiry_id,company_id,message,created_at) select id,buyer_company_id,'Första frågan',created_at from private.dealer_network_inquiries where vehicle_title like 'Vehicle%'",
    );
    const inbox = () => call("dealer_network_page", [id(101), "", 0]);
    const writes = [];
    await p.exposeFunction("dbPage", async () => ({
      ok: true,
      data: await inbox(),
    }));
    await p.exposeFunction("dbWrite", async (company, request, body) => {
      const result = await call("dealer_network_mutate", [
        company,
        request,
        body,
      ]);
      writes.push(request);
      if (writes.length === 1)
        return { ok: false, code: "unavailable", error: "Förlorat svar" };
      return { ok: true, data: result.receipt };
    });
    await p.evaluate(
      (props) => {
        window.fixture.read = window.dbPage;
        window.fixture.write = window.dbWrite;
        window.mountNetwork(props);
      },
      { companyId: id(101), actorUserId: id(1), role: "owner" },
    );
    const first = p.locator("article").first();
    const reply = first.locator("textarea");
    await reply.fill("Ring gärna i morgon");
    const send = () =>
      first.getByRole("button", { name: "Skicka svar" }).click();
    await send();
    await p.getByRole("button", { name: "Återförsök samma begäran" }).click();
    await expect(first.getByText(/Ring gärna i morgon/)).toBeVisible();
    await expect(reply).toBeEnabled();
    const count = async () =>
      (await inbox()).threads[0].messages.filter(
        (m) => m.text === "Ring gärna i morgon",
      ).length;
    assert.equal(writes.length,2);
    assert.equal(writes[0],writes[1]);
    assert.equal(await count(),1);
    await expect(reply).toHaveValue("");
    await expect(first.getByRole("button", { name: "Skicka svar" })).toBeDisabled();
    await call(
      "dealer_network_mutate",
      [
        id(102),
        id(8999),
        { action: "reply", inquiryId: id(4103), message: "Senaste svaret" },
      ],
      id(2),
    );
    const all = [...(await inbox()).threads];
    for (let i = 0; i < 2 && all.length < 103; i++) {
      const more = await call("dealer_network_more", [
        id(101),
        "threads",
        all.at(-1).id,
        null,
        all.map(t=>t.id),
      ]);
      all.push(...more.threads);
    }
    assert.equal(all.length,103);
    assert.equal(new Set(all.map(t=>t.id)).size,103);
    assert.ok(all[0].messages.some(m=>m.text==="Senaste svaret"));
  } finally {
    await p.close();
    await db.close();
  }
});

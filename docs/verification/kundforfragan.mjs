import { writeFile } from "node:fs/promises";
import {
  database,
  rpc,
  C,
  U,
} from "../../tests/trade-in-offer-qa/fixtures.mjs";
const bridge = `
export const findLeadCustomersAction=()=>{throw Error('Används inte')};
export const getLeadReceiptAction=()=>{throw Error('Används inte')};
export const listCustomerLeadsAction=()=>window.readRows();
export const createCustomerLeadAction=form=>window.addRow(Object.fromEntries(form));
export const updateLeadStatusAction=()=>{throw Error('Används inte')};
`;
import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  { chromium, expect } = require("@playwright/test"),
  Chromium = require("@sparticuz/chromium").default,
  { webpack } = require("next/dist/compiled/webpack/webpack");
const repo = fileURLToPath(new URL("../../", import.meta.url)),
  helpers = resolve(repo, "tests/helpers/customer-leads-ui");
let browser, directory, bundle, styles;
const errors = [],
  posts = [];
before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-leads-ui-"));
  bundle = resolve(directory, "fixture.js");
  styles = await readFile(resolve(repo, "src/app/globals.css"), "utf8");
  await writeFile(resolve(directory, "bridge.js"), bridge);
  const compiler = webpack({
    mode: "development",
    target: "web",
    devtool: false,
    context: repo,
    entry: resolve(helpers, "entry.js"),
    output: { path: directory, filename: "fixture.js" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: { "@/lib/data/lead-actions": resolve(directory, "bridge.js") },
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
          ? reject(error ?? Error(stats.toString({ all: false, errors: true })))
          : done(),
      ),
    ),
  );
  browser = await chromium.launch({
    executablePath: await Chromium.executablePath(),
    args: Chromium.args.filter((arg) => arg !== "--single-process"),
    headless: true,
  });
});
after(async () => {
  await browser?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(posts, []);
});
async function open(p) {
  await p.getByText("Kundförfrågningar", { exact: true }).click();
}
const refresh = (p) =>
  p.getByRole("button", { name: "Uppdatera listan", exact: true });
const create = (p) =>
  p.getByRole("button", { name: "Spara kundförfrågan", exact: true });
async function fill(p) {
  await p.getByLabel("Namn", { exact: true }).fill("Ny Exempelkund");
  await p.getByLabel("E-post", { exact: true }).fill("ny@example.invalid");
  await p
    .getByLabel("Ärende / anteckning", { exact: true })
    .fill("Vill köpa en kombi");
}
test("Kundförfrågan efter tappat kvitto med och utan omladdning", async () => {
  const db = await database();
  const p = await browser.newPage({ viewport: { width: 390, height: 900 } });
  p.setDefaultTimeout(7500);
  const requests = [];
  const list = async () =>
    (
      await db.query(
        "select l.id,l.status,l.subject,l.created_at as \"createdAt\",json_build_object('name',c.name,'email',c.email,'phone',c.phone,'id',c.id) as customer from public.leads l join public.customers c on l.customer_id=c.id where l.company_id=$1",
        [C],
      )
    ).rows;
  try {
    await p.exposeFunction("readRows", async () => ({
      ok: true,
      companyId: C,
      leads: await list(),
    }));
    await p.exposeFunction("addRow", async (v) => {
      const leadId = await rpc(db, U, "create_customer_lead", [
        C,
        v.submission_id,
        v.name,
        v.email,
        v.phone,
        v.subject,
      ]);
      requests.push(v.submission_id);
      if (requests.length <= 2) throw Error("Svar saknas");
      return { ok: true, leadId, message: "Sparad" };
    });
    await p.route("**/*", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: '<html lang="sv"><body><div id="root"></div></body></html>',
      }),
    );
    async function mount() {
      await p.addStyleTag({ content: styles });
      await p.addScriptTag({ path: bundle });
      await p.evaluate(
        ([companyId,userId]) => window.mountLeads({ companyId,userId,canEdit:true }),
        [C,U],
      );
      await open(p);
      await fill(p);
    }
    await p.goto("https://leads.fixture.invalid");
    await mount();
    await create(p).click();
    await expect(p.getByRole("alert")).toBeVisible();
    await create(p).click();
    await expect(create(p)).toBeEnabled();
    console.log({
      föreOmladdning: (await list()).length,
      sammaId: requests[0] === requests[1],
    });
    await p.reload();
    await mount();
    console.log(
      "Redan synliga i listan",
      (await p.getByRole("row").count()) - 1,
    );
    await create(p).click();
    await expect(p.getByText("Sparad", { exact: true })).toBeVisible();
    const rows = await list();
    assert.equal(rows.length,1);
    assert.equal(requests[2],requests[0]);
    console.log({
      efterOmladdning: rows.length,
      unikaKundkort: new Set(rows.map((r) => r.customer.id)).size,
      nyttId: requests[2] !== requests[0],
    });
  } finally {
    await p.close();
    await db.close();
  }
});

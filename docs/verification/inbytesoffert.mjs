import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url),
  { chromium, expect } = require("@playwright/test"),
  Chromium = require("@sparticuz/chromium").default,
  { webpack } = require("next/dist/compiled/webpack/webpack");
const repo = fileURLToPath(new URL("../../", import.meta.url));
let browser, directory, styles;
before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-guest-ui-"));
  styles = await readFile(resolve(repo, "src/app/globals.css"), "utf8");
  const compiler = webpack({
    mode: "development",
    target: "web",
    devtool: false,
    context: repo,
    entry: resolve(repo, "tests/helpers/guest-customer-ui/entry.js"),
    output: { path: directory, filename: "fixture.js" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@/lib/data/guest-customer-actions": resolve(
          repo,
          "tests/helpers/guest-customer-ui/actions.js",
        ),
        "@": resolve(repo, "src"),
      },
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
});
async function setup(document = offer, fixture = {}) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 1000 },
  });
  await page.route("**/*", (route) => route.abort());
  await page.setContent(`<style>${styles}</style><div id="root"></div>`);
  await page.evaluate(
    ({ document, fixture }) => {
      window.guestFixture = {
        current: document,
        reads: 0,
        calls: [],
        ...fixture,
      };
      let n = 0;
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: () => `20000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
      });
    },
    { document, fixture },
  );
  await page.addScriptTag({ path: resolve(directory, "fixture.js") });
  await page.evaluate(
    (document) => window.mountGuestDocument(document),
    document,
  );
  return page;
}
async function prepare(page) {
  await page
    .getByLabel("Ditt fullständiga namn", { exact: true })
    .fill("Anna Exempel");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Granska godkännande", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bekräfta godkännandet", exact: true }),
  ).toBeFocused();
}
async function calls(page) {
  return page.evaluate(() => window.guestFixture.calls);
}
import { spawnSync } from "node:child_process";
import { generateOfferPdf } from "../../src/lib/documents/offer-pdf.ts";
const id = "ad210000-0000-4000-8000-000000000001";
for (const [title, tradeValue, net, due] of [
  ["kunden får pengar", "17500000", "15000000", "-2500000"],
  ["jämnt byte", "15000000", "12500000", "0"],
  ["kunden betalar", "10000000", "7500000", "5000000"],
])
  test(title, async () => {
    const snapshot = {
      schema_version: 1,
      document_type: "offer",
      version: 3,
      deal_id: id,
      issued_at: new Date().toISOString(),
      valid_until: new Date(Date.now() + 7 * 86400000)
        .toISOString()
        .slice(0, 10),
      terms: "Testvillkor",
      price_basis: "gross",
      currency: "SEK",
      sale_price_ore: "12500000",
      company: { id, name: "Bilbolaget AB", organisation_number: "5568554884" },
      customer: {
        id,
        name: "Anna Exempel",
        kind: "person",
        email: "anna@example.test",
        address: null,
        phone: null,
      },
      stock: { id, vat_scheme: "standard" },
      vehicle: {
        id,
        registration_number: "ABC123",
        make: "Volvo",
        model: "V60",
        model_year: 2022,
        mileage_km: 35000,
        vin: null,
        fuel: "hybrid",
        gearbox: "automatic",
      },
      vat: {
        rate_percent: 25,
        net_price_ore: "10000000",
        amount_ore: "2500000",
      },
      trade_in: {
        id,
        registration: "INB123",
        make: "Saab",
        model: "93",
        version: 2,
        model_year: 2010,
        mileage_km: 60000,
        value_ore: tradeValue,
        debt_known: true,
        debt_ore: "2500000",
        net_trade_in_ore: net,
        amount_to_pay_ore: due,
      },
    };
    const offer = {
      kind: "offer",
      review: {
        id,
        offerVersion: 3,
        version: 4,
        status: "pending",
        recipientEmail: "anna@example.test",
        snapshot,
        responderName: null,
        reason: null,
      },
    };
    const pdf = await generateOfferPdf(snapshot, id);
    const text = spawnSync("pdftotext", ["-layout", "-", "-"], {
      input: pdf,
      encoding: "utf8",
    });
    assert.equal(text.status, 0);
    assert.match(text.stdout,/Skuld enligt inbytesunderlaget/);
    assert.match(text.stdout,/inte verifierad hos kreditgivaren/);
    console.log(
      "PDF",
      text.stdout
        .split("\n")
        .filter((l) => /Skuld enligt inbytesunderlaget|Belopp att betala:/i.test(l)),
    );
    const p = await setup(offer);
    p.setDefaultTimeout(7500);
    try {
      await p.setViewportSize({ width: 390, height: 780 });
      await prepare(p);
      const summary=p.getByRole("region",{name:"Bekräfta ditt beslut"});
      await expect(summary).toContainText("Bilpris: 125 000,00 kr");
      await expect(summary).toContainText(due==="0"?"Ingen mellanskillnad":due.startsWith("-")?"Du får 25 000,00 kr":"Du betalar 50 000,00 kr");
      console.log(
        "Inbytesruta",
        await p
          .getByRole("region", { name: "Inbyte", exact: true })
          .innerText(),
      );
      console.log(
        "Bekräftelseruta",
        await p
          .getByRole("region", { name: "Bekräfta ditt beslut" })
          .innerText(),
      );
      console.log("Skrivningar", (await calls(p)).length);
    } finally {
      await p.close();
    }
  });

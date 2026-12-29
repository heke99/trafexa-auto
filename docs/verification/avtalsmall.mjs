import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdtemp, mkdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, expect } = require("@playwright/test");
const Chromium = require("@sparticuz/chromium").default;
const { webpack } = require("next/dist/compiled/webpack/webpack");
const repo = fileURLToPath(new URL("../../", import.meta.url)),
  helpers = resolve(repo, "tests/helpers/contract-ui");
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const props = { companyId: id(1), userId: id(3), role: "owner", dealId: id(2) };
const template = {
  id: id(4),
  companyId: id(1),
  templateId: id(5),
  version: 1,
  title: "Köpevillkor",
  body: "Kund: {{customer.name}}\nFordon: {{vehicle.registration}}",
  status: "approved",
  approvalVersion: 2,
  createdAt: "2026-10-14T10:00:00Z",
  approvedAt: "2026-10-14T10:00:00Z",
  actorLabel: "Kollega",
};
const snapshot = {
  schema_version: 1,
  document_type: "offer",
  version: 3,
  deal_id: id(2),
  issued_at: "2026-10-14T10:00:00Z",
  valid_until: "2026-11-14",
  terms: "Ursprungliga accepterade villkor",
  currency: "SEK",
  price_basis: "gross",
  sale_price_ore: "12500001",
  company: {
    id: id(1),
    name: "Bilbolaget AB",
    organisation_number: "5568554884",
  },
  customer: {
    id: id(9),
    kind: "person",
    name: "Anna Exempel",
    email: "anna@example.com",
    phone: null,
    address: null,
  },
  stock: { id: id(10), vat_scheme: "standard" },
  vehicle: {
    id: id(11),
    registration_number: "ABC123",
    vin: null,
    make: "Volvo",
    model: "V60",
    model_year: 2022,
    mileage_km: 35000,
    fuel: "hybrid",
    gearbox: "automatic",
  },
  vat: { rate_percent: 25, amount_ore: "2500000", net_price_ore: "10000001" },
  trade_in: {
    id: id(12),
    version: 2,
    registration: "INB123",
    make: "Saab",
    model: "93",
    model_year: 2010,
    mileage_km: 120000,
    value_ore: "12500002",
    debt_known: true,
    debt_ore: "0",
    net_trade_in_ore: "12500002",
    amount_to_pay_ore: "-1",
  },
};
const acceptedOffer = { id: id(6), version: 3, snapshot };
const draft = {
  id: id(7),
  companyId: id(1),
  dealId: id(2),
  version: 1,
  offerId: id(6),
  offerVersion: 3,
  template: {
    id: template.id,
    templateId: template.templateId,
    version: 1,
    approvalVersion: 2,
    title: template.title,
    body: template.body,
  },
  sourceOffer: snapshot,
  createdAt: "2026-10-14T10:00:00Z",
  actorLabel: "Du",
};
let browser, directory, bundle, styles;
before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-crm-ui-"));
  bundle = resolve(directory, "fixture.js");
  styles = await readFile(resolve(repo, "src/app/globals.css"), "utf8");
  const compiler = webpack({
    mode: "development",
    target: "web",
    plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
    devtool: false,
    context: repo,
    entry: resolve(helpers, "entry.js"),
    output: { path: directory, filename: "fixture.js" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@/lib/data/customer-document-renewal-actions": resolve(
          repo,
          "tests/helpers/customer-document-renewal-ui/unavailable-actions.js",
        ),
        "@/lib/data/customer-email-actions": resolve(
          repo,
          "tests/helpers/customer-email-ui/actions.js",
        ),
        "@/lib/data/contract-signing-actions": resolve(
          repo,
          "tests/helpers/signing-ui/actions.js",
        ),
        "@/lib/data/contract-archive-integrity-actions": resolve(
          repo,
          "tests/helpers/signing-ui/actions.js",
        ),
        "@/lib/data/contract-archive-actions": resolve(
          repo,
          "tests/helpers/signing-ui/actions.js",
        ),
        "@/lib/data/contract-actions": resolve(helpers, "actions.js"),
        "@": resolve(repo, "src"),
      },
    },
    module: {
      rules: [{ test: /\.tsx?$/, use: resolve(helpers, "swc-loader.cjs") }],
    },
  });
  await new Promise((done, reject) =>
    compiler.run((err, stats) =>
      compiler.close(() =>
        err || stats.hasErrors()
          ? reject(err || Error(stats.toString({ all: false, errors: true })))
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
async function setup(overrides = {}, options = {}, width = 375) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.route("**/*", (r) => r.abort());
  await page.setContent(
    `<style>${styles}</style><div id="root" class="wrap"></div>`,
  );
  await page.evaluate(
    ({ overrides, template, acceptedOffer }) => {
      window.fixture = {
        templates: [template],
        acceptedOffer,
        drafts: [],
        calls: [],
        responses: {},
        ...overrides,
      };
      if (overrides.canvasBlocked)
        HTMLCanvasElement.prototype.getContext = () => null;
      let n = 0;
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: () => `20000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
      });
    },
    { overrides, template, acceptedOffer },
  );
  await page.addScriptTag({ path: bundle });
  await page.evaluate((p) => window.mountContracts(p), {
    ...props,
    ...options,
  });
  if (options.deal) {
    await page.locator("summary").first().click();
    if (["owner", "admin", "finance"].includes(options.role || props.role)) {
      await expect(
        page.getByRole("heading", { name: "Avtalsunderlag", exact: true }),
      ).toBeVisible();
      await expect(page.getByText("Hämtar avtalsunderlag…")).toHaveCount(0);
    }
  } else {
    await expect(
      page.getByRole("heading", {
        name: ["owner", "admin", "finance"].includes(options.role || props.role)
          ? "Företagets avtalsmallar"
          : "Avtalsmallar",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("Hämtar avtalsmallar…")).toHaveCount(0);
  }
  return page;
}
test("Läsfel under arbete med avtalsmall", async () => {
  const p = await setup({});
  try {
    await p.getByLabel("Mallnamn").fill("Nytt utkast");
    await p.getByLabel("Avtalsvillkor").fill("Egna villkor");
    const reload = p.getByRole("button", { name: "Uppdatera avtalsmallar" });
    await p.evaluate(
      () => (window.fixture.responses.templates = [{ throw: true }]),
    );
    await reload.click();
    await p.getByRole("alert").waitFor();
    console.log((await p.locator("body").innerText()).slice(0, 600));
    await reload.click();
    await p.getByLabel("Mallnamn").waitFor();
    console.log(
      "Efter nytt försök",
      JSON.stringify(await p.getByLabel("Mallnamn").inputValue()),
      JSON.stringify(await p.getByLabel("Avtalsvillkor").inputValue()),
    );
  } finally {
    await p.close();
  }
});

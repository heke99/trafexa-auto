import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium: playwright, expect } = require("@playwright/test");
const Chromium = require("@sparticuz/chromium").default;
const { webpack } = require("next/dist/compiled/webpack/webpack");
const repo = fileURLToPath(new URL("../../", import.meta.url));
const helpers = resolve(repo, "tests/helpers/advertising-ui");
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const COMPANY = id(1),
  USER = id(2),
  STOCK = id(3),
  LISTING = id(4),
  PHOTO = id(5);
const photo = (n = 5, contentType = "image/jpeg") => ({
  id: id(n),
  contentType,
  sizeBytes: 1234,
  version: 1,
  status: "active",
  createdAt: "2026-10-13T18:00:00Z",
});
const listing = (
  status = "ready",
  photos = [photo()],
  includeRegistrationNumber = true,
) => ({
  id: LISTING,
  companyId: COMPANY,
  stockId: STOCK,
  version: 3,
  status,
  createdAt: "2026-10-13T18:00:00Z",
  updatedAt: "2026-10-13T18:00:00Z",
  snapshot: {
    title: "Volvo V60 <script>alert(1)</script>",
    description: "Välskött kombi",
    priceGrossOre: "28900000",
    make: "Volvo",
    model: "V60",
    year: 2022,
    mileageKm: 48200,
    fuel: "petrol",
    transmission: "automatic",
    photos,
    includeRegistrationNumber,
    registrationNumber: includeRegistrationNumber ? "ABC123" : null,
  },
});
let browser, directory, bundle, styles;

before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-advertising-ui-"));
  bundle = resolve(directory, "fixture.js");
  styles = await readFile(resolve(repo, "src/app/globals.css"), "utf8");
  const config = {
    mode: "development",
    target: "web",
    devtool: false,
    context: repo,
    entry: resolve(helpers, "entry.js"),
    output: { path: directory, filename: "fixture.js", publicPath: "" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@/lib/advertising/payment-export-actions": resolve(
          repo,
          "tests/helpers/advertising-payment-ui/unavailable-export-actions.js",
        ),
        "@/lib/advertising/payment-actions": resolve(
          repo,
          "tests/helpers/advertising-payment-ui/unavailable-actions.js",
        ),
        "@/lib/advertising/invoice-email-actions": resolve(
          repo,
          "tests/helpers/advertising-invoice-email-ui/actions.js",
        ),
        "@/lib/advertising/invoice-email-send-actions": resolve(
          repo,
          "tests/helpers/advertising-invoice-email-ui/send-actions.js",
        ),
        "@/lib/advertising/credit-actions": resolve(
          repo,
          "tests/helpers/advertising-credit-ui/actions.js",
        ),
        "@/lib/advertising/issuance-actions": resolve(
          repo,
          "tests/helpers/advertising-issuance-ui/actions.js",
        ),
        "@/lib/advertising/financial-actions": resolve(
          repo,
          "tests/helpers/advertising-financial-ui/actions.js",
        ),
        "@/lib/advertising/invoice-actions": resolve(
          repo,
          "tests/helpers/advertising-invoice-ui/actions.js",
        ),
        "@/lib/advertising/correction-actions": resolve(
          repo,
          "tests/helpers/advertising-corrections-ui/actions.js",
        ),
        "@/lib/advertising/billing-actions": resolve(
          repo,
          "tests/helpers/advertising-billing-ui/actions.js",
        ),
        "@/lib/calculations/vehicle-calculation": resolve(
          repo,
          "src/lib/calculations/vehicle-calculation.ts",
        ),
        "@/lib/advertising/usage-actions": resolve(
          repo,
          "tests/helpers/advertising-usage-ui/actions.js",
        ),
        "@/lib/advertising/actions": resolve(helpers, "actions.js"),
        "@/components/vehicle-photo-gallery": resolve(
          repo,
          "src/components/vehicle-photo-gallery.tsx",
        ),
        "@/lib/vehicle-photos/actions": resolve(helpers, "photos.js"),
        "@/lib/vehicle-photos/types": resolve(
          repo,
          "src/lib/vehicle-photos/types.ts",
        ),
      },
    },
    plugins: [new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })],
    module: {
      rules: [{ test: /\.tsx?$/, use: resolve(helpers, "swc-loader.cjs") }],
    },
  };
  await new Promise((resolveBuild, reject) => {
    const compiler = webpack(config);
    compiler.run((error, stats) =>
      compiler.close(() => {
        if (error || stats.hasErrors())
          reject(
            error ?? new Error(stats.toString({ all: false, errors: true })),
          );
        else resolveBuild();
      }),
    );
  });
  browser = await playwright.launch({
    executablePath: await Chromium.executablePath(),
    args: Chromium.args.filter((argument) => argument !== "--single-process"),
    headless: true,
  });
});
after(async () => {
  await browser?.close();
  if (directory) await rm(directory, { recursive: true, force: true });
});

async function setup({
  strict = false,
  demo = false,
  role = "owner",
  ...overrides
} = {}) {
  const page = await browser.newPage();
  await page.route("**/*", (route) => route.abort());
  await page.setContent(
    `<style>${styles}</style><div class="wrap" id="root"></div>`,
  );
  await page.evaluate(
    ({ role, overrides }) => {
      let ids = 0;
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: () =>
          `20000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
      });
      window.fixture = {
        companyId: "10000000-0000-4000-8000-000000000001",
        userId: "10000000-0000-4000-8000-000000000002",
        role,
        stock: [
          {
            id: "10000000-0000-4000-8000-000000000003",
            make: "Volvo",
            model: "V60",
            year: 2022,
            priceGrossOre: "28900000",
            status: "available",
          },
        ],
        listings: [],
        jobs: [],
        channels: [],
        photos: [],
        listCalls: [],
        stockCalls: [],
        detailCalls: [],
        photoCalls: [],
        createCalls: [],
        saveCalls: [],
        readyCalls: [],
        sendCalls: [],
        connectionCalls: [],
        quoteCalls: [],
        listResponses: [],
        detailResponses: [],
        createResponses: [],
        saveResponses: [],
        readyResponses: [],
        sendResponses: [],
        connectionResponses: [],
        quoteResponses: [],
        prices: { blocket: "14950", wayke: "9950" },
        quoteToken: "a".repeat(64),
        alreadyPublished: [],
        ...overrides,
      };
    },
    { role, overrides },
  );
  await page.addScriptTag({ path: bundle });
  await page.evaluate((props) => window.mountAdvertisingFixture(props), {
    strict,
    demo,
    companyId: COMPANY,
    role,
    userId: USER,
  });
  await expect(
    page.getByRole("status").filter({ hasText: "Verifierar annonskontot" }),
  ).toHaveCount(0);
  return page;
}
async function chooseStock(page) {
  await page.getByLabel("Välj lagerbil").selectOption(STOCK);
  await expect(page.getByLabel("Annonstitel")).toBeVisible();
}
test("Uppdatera annonskontot med påbörjat utkast", async () => {
  const p = await setup({ photos: [photo()] });
  try {
    await p.setViewportSize({ width: 390, height: 844 });
    await chooseStock(p);
    const title = p.getByLabel("Annonstitel"),
      body = p.getByLabel("Annonsbeskrivning");
    await title.fill("Egen rubrik");
    await body.fill("Fullständig servicehistorik");
    await p.getByLabel(/Bild 1 · JPEG/).check();
    await p.getByRole("button", { name: "Uppdatera annonskonto" }).click();
    await p.waitForFunction(() => window.fixture.detailCalls.length >= 2);
    await expect(title).toBeEnabled();
    await expect(title).toHaveValue("Egen rubrik");
    await expect(body).toHaveValue("Fullständig servicehistorik");
    await expect(p.getByLabel(/Bild 1 · JPEG/)).toBeChecked();
    assert.equal(await p.evaluate(()=>window.fixture.createCalls.length+window.fixture.saveCalls.length+window.fixture.sendCalls.length),0);
  } finally {
    await p.close();
  }
});
test("Lagerpriset har ändrats efter senaste utkast", async () => {
  const saved = listing("draft");
  saved.snapshot.title = "Volvo V60";
  const p = await setup({
    stock: [
      {
        id: STOCK,
        make: "Volvo",
        model: "V60",
        year: 2022,
        priceGrossOre: "24900000",
        status: "available",
      },
    ],
    listings: [saved],
    photos: [photo()],
  });
  p.setDefaultTimeout(7500);
  try {
    await chooseStock(p);
    const price = p.getByText(/^Sparat annonspris/);
    await expect(price).toContainText("289 000,00 kr");
    await expect(p.getByText(/^Aktuellt lagerpris/)).toContainText("249 000,00 kr");
    await expect(p.getByText(/^Priset sänks/)).toContainText("40 000,00 kr");
    await p.getByLabel("Annonsbeskrivning").fill("Nyligen servad");
    const save=p.getByRole("button", { name: "Spara ny utkastversion" });
    await expect(save).toBeDisabled();
    await p.getByLabel("Använd det nya lagerpriset").check();
    await save.click();
    await expect(price).toContainText("249 000,00 kr");
    assert.deepEqual(await p.evaluate(()=>[window.fixture.listings[0].snapshot.priceGrossOre,window.fixture.saveCalls.length,window.fixture.sendCalls.length]),["24900000",1,0]);
  } finally {
    await p.close();
  }
});

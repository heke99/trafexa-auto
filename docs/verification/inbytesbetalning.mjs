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
  helpers = resolve(repo, "tests/helpers/deal-fulfilment-ui"),
  id = (n) => `fc250000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const props = { companyId: id(1), dealId: id(2), userId: id(3), role: "owner" },
  base = {
    ...props,
    actorId: id(3),
    version: 0,
    businessDate: "2026-10-15",
    source: {
      offerId: id(4),
      signingId: id(5),
      archiveId: id(6),
      amountDueOre: "12000000",
    },
    blockedReason: null,
    entries: [],
    registeredOre: "0",
    delivery: null,
    canDeliver: false,
  };
let browser, directory, bundle, styles;
before(async () => {
  directory = await mkdtemp(resolve(tmpdir(), "trafexa-fulfilment-ui-"));
  bundle = resolve(directory, "fixture.js");
  styles = await readFile(resolve(repo, "src/app/globals.css"), "utf8");
  const compiler = webpack({
    mode: "development",
    target: "web",
    devtool: false,
    context: repo,
    entry: resolve(helpers, "entry.js"),
    output: { path: directory, filename: "fixture.js" },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@/lib/deal-fulfilment/actions": resolve(helpers, "actions.js"),
      },
    },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          use: resolve(
            repo,
            "tests/helpers/deal-cancellation-ui/swc-loader.cjs",
          ),
        },
      ],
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
async function setup(
  options = {},
  pagePatch = {},
  outcomes = [],
  timezoneId = "Europe/Stockholm",
) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId,
  });
  await page.route("**/*", (r) => r.abort());
  await page.setContent(
    `<style>${styles}</style><div id="root" class="wrap"></div>`,
  );
  await page.evaluate(
    ({ record, outcomes }) => {
      window.fixture = {
        reads: [],
        calls: [],
        delivered: 0,
        page: record,
        outcomes,
      };
      let n = 0;
      Object.defineProperty(crypto, "randomUUID", {
        configurable: true,
        value: () => `fc260000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
      });
    },
    { record: { ...base, ...pagePatch }, outcomes },
  );
  await page.addScriptTag({ path: bundle });
  await page.evaluate((p) => window.mountFulfilment(p), {
    ...props,
    ...options,
  });
  return page;
}
async function open(page) {
  await page
    .getByRole("button", { name: "Betalning och leverans", exact: true })
    .click();
  await expect(
    page.getByText("Manuellt registrerat", { exact: false }),
  ).toBeVisible();
}
const trade = {
  tradeInId: id(20),
  tradeInVersion: 3,
  salePriceOre: "12000000",
  valueOre: "12500002",
  debtOre: "0",
  netCashOre: "-500002",
  customerIncomingOre: "0",
  customerPayoutOre: "500002",
  lenderPaymentOre: "0",
  acquisitionId: null,
  acquired: false,
};
function tradePage(extra = {}) {
  return {
    ...base,
    source: {
      ...base.source,
      documentHash: "a".repeat(64),
      tradeIn: trade,
      amountDueOre: "0",
    },
    settlement: {
      customerIncomingOre: "0",
      customerPayoutOre: "0",
      lenderPaymentOre: "0",
    },
    ...extra,
  };
}
test("Omläsning av betalning vid inbyte", async () => {
  const source = {
    ...tradePage().source,
    amountDueOre: "1500000",
    tradeIn: {
      ...trade,
      valueOre: "11000000",
      debtOre: "500000",
      netCashOre: "1500000",
      customerIncomingOre: "1500000",
      customerPayoutOre: "0",
      lenderPaymentOre: "500000",
    },
  };
  const p = await setup({}, tradePage({ source }));
  p.setDefaultTimeout(7500);
  try {
    await open(p);
    const category = p.getByLabel("Betalning som ska stämmas av", {
      exact: true,
    });
    const amount = p.getByLabel("Avstämt belopp, kr", { exact: true });
    const ref = p.getByLabel("Unik referens från bankunderlaget", {
      exact: true,
    });
    await amount.fill("3000");
    await ref.fill("KUND-3000");
    await p
      .getByLabel("Underlagsreferens eller notering", { exact: true })
      .fill("Inkommande från kund");
    console.log({
      före: await category.inputValue(),
      belopp: await amount.inputValue(),
      ref: await ref.inputValue(),
    });
    const entry = {
      id: id(25),
      amountOre: "1500000",
      category: "customer_incoming",
      bankReference: "ANNAN-POST",
      bookedOn: "2026-10-14",
      reversalOf: null,
      reason: "Inbetalning",
      actorLabel: "Kollega",
      recordedAt: "2026-10-15T12:00:00Z",
    };
    await p.evaluate((entry) => {
      const page = window.fixture.page;
      window.fixture.page = {
        ...page,
        version: 1,
        entries: [entry],
        registeredOre: "1500000",
        settlement: { ...page.settlement, customerIncomingOre: "1500000" },
      };
    }, entry);
    await p.getByRole("button", { name: "Läs in aktuell avstämning" }).click();
    await p.getByRole("list", { name: "Manuella betalningsposter" }).waitFor();
    console.log({
      efter: await category.inputValue(),
      belopp: await amount.inputValue(),
      ref: await ref.inputValue(),
    });
    await expect(category).toHaveValue("");
    await expect(p.getByRole("button",{name:"Granska betalning",exact:true})).toBeDisabled();
    await category.selectOption("lender_payment");
    await expect(amount).toHaveValue("");
    await expect(ref).toHaveValue("");
    assert.equal(await p.evaluate(() => window.fixture.calls.length),0);
    console.log(
      "Skrivningar",
      await p.evaluate(() => window.fixture.calls.length),
    );
  } finally {
    await p.close();
  }
});
test("Granskning av oregelbundna siffergrupper utan inbyte", async () => {
  const p = await setup();
  try {
    await open(p);
    await p.getByLabel("Inbetalt belopp, kr").fill("100 50");
    await p.getByLabel("Unik referens från bankunderlaget").fill("TEST-BELOPP");
    await p.getByLabel("Anteckning om avstämningen").fill("Test");
    await p
      .getByRole("button", { name: "Granska inbetalning", exact: true })
      .click();
    await expect(p.getByRole("alert")).toContainText("tre siffror");
    await expect(p.getByRole("region",{name:"Granska avstämning"})).toHaveCount(0);
    assert.equal(await p.evaluate(() => window.fixture.calls.length),0);
    console.log(
      "Skrivningar",
      await p.evaluate(() => window.fixture.calls.length),
    );
  } finally {
    await p.close();
  }
});

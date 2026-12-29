const { chromium } = require("@playwright/test");
const engine = require("@sparticuz/chromium").default;
(async () => {
  const b = await chromium.launch({
    executablePath: await engine.executablePath(),
    args: engine.args.filter((x) => x !== "--single-process"),
  });
  const base = "http://127.0.0.1:3110";
  for (const timezoneId of ["Europe/Stockholm", "America/New_York"]) {
    const p = await b.newPage({
      viewport: { width: 375, height: 800 },
      timezoneId,
      locale: "sv-SE",
    });
    p.setDefaultTimeout(7500);
    await p.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(base + "/")
        ? r.continue()
        : r.abort(),
    );
    const go = async (path) => {
      const r = await p.goto(base + path);
      await p.waitForTimeout(480);
      console.log(
        path,
        r.status(),
        p.url().slice(base.length),
        (await p.locator("body").innerText())
          .slice(0, 136)
          .replaceAll("\n", " "),
      );
    };
    const click = (name) => p.getByText(name, { exact: true }).first().click();
    try {
      await go("/");
      await click("Jag förstår");
      await p.locator("summary").first().click();
      await p.locator('#public-mobile-navigation a[href="#kontakt"]').click();
      console.log(
        "mobile",
        p.url(),
        await p.locator("details.mobile-nav").getAttribute("open"),
      );
      await click("Cookieinställningar");
      await click("Glöm min bekräftelse");
      await click("Jag förstår");
      await go("/demo?section=inventory");
      await p.locator("tbody button").first().click();
      console.log(
        timezoneId,
        "purchase",
        (await p.getByRole("dialog").innerText()).match(
          /Inköpsdatum\s+\S+/,
        )?.[0],
      );
      await p.keyboard.press("Escape");
      if (timezoneId === "Europe/Stockholm") {
        for (const url of [
          "/my-offers",
          "/my-contracts?contract=10000000-0000-4000-8000-000000000022",
          "/onboarding",
          "/invitations",
          "/account-pending",
          "/activate-account",
          "/reset-password",
          "/customer-document",
          "/pdf-document/10000000-0000-4000-8000-000000000022",
          "/admin",
          "/settings#settings-store",
        ]) {
          await go(url);
          if (url.startsWith("/my-contracts")) {
            console.log(
              "next",
              await p.locator("input[name=next]").first().inputValue(),
            );
            await click("Glömt lösenordet?");
            await p.waitForTimeout(600);
            console.log("reset", p.url());
          }
        }
      }
    } catch (e) {
      process.exitCode = 1;
      console.log(e.message.slice(0, 450));
    } finally {
      await p.close();
    }
  }
  await b.close();
})();

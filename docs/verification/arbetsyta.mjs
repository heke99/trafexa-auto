import assert from 'node:assert/strict';
import { startHarness, expect } from '../../tests/helpers/register-ui/runtime.mjs';
import { startHarness as finance } from '../../tests/helpers/finance-request-ui/runtime.mjs';
import {
  snapshot,
  deal,
  registerPage,
} from '../../tests/helpers/register-ui/fixtures.mjs';
const s = snapshot({ size: 4, role: 'owner' });
const h = await startHarness();
for (const width of [390, 1440])
  for (const [section, label, key, value] of [
    ['inventory', 'Lägg till bil', 'registration_number', 'ABC123'],
    ['customers', 'Lägg till kund', 'name', 'Testkund'],
    ['finance', 'Anmäl finansbehov', 'requested_amount', '25000'],
  ]) {
    const p = await h.page(width);
    try {
      await p.evaluate((props) => window.mountWorkspace(props), {
        snapshot: s,
        section,
        demo: false,
      });
      const btn = p.getByRole('button', { name: label, exact: true }),
        input = p.getByRole('dialog').locator('[name=' + key + ']');
      await btn.click();
      await input.fill(value);
      p.once('dialog',modal=>modal.dismiss());
      await p.keyboard.press('Escape');
      await expect(input).toHaveValue(value);
      console.log(
        width,
        section,
        'after ESC',
        JSON.stringify(await input.inputValue()),
      );
    } catch (e) {
      process.exitCode = 1;
      console.log(e.message.slice(0, 200));
    } finally {
      await p.close();
    }
  }
const customerPage = await h.page(390);
try {
  const data = snapshot({ size: 4 });
  data.customers[0].notes = 'Ring vid lunch';
  const result = registerPage({
    kind: 'customers',
    rows: data.customers,
    total: 4,
    filtered: 4,
    counts: { all: 4, person: 2, business: 2 },
  });
  await customerPage.evaluate(
    ({ data, result }) => {
      window.fixture.defaults.register = result;
      window.fixture.profile = data.customers[0];
      window.mountWorkspace({
        snapshot: data,
        section: 'customers',
        demo: false,
      });
    },
    { data, result },
  );
  await customerPage
    .getByRole('button', { name: data.customers[0].name, exact: true })
    .click();
  await customerPage.getByRole('dialog').waitFor();
  await expect(customerPage.getByText('Ring vid lunch',{exact:true})).toBeVisible();
  console.log(
    'Anteckning syns i lista eller kunddialog',
    (await customerPage.locator('body').innerText()).includes('Ring vid lunch'),
  );
} finally {
  await customerPage.close();
  await h.close();
}
const f = await finance();
for (const mode of ['refresh', 'cancel', 'control', 'cancelled']) {
  const p = await f.page(390);
  try {
    const mount = () =>
      p.evaluate(
        (s) =>
          window.mountFinance({
            snapshot: s,
            companyId: s.organization.id,
            demo: false,
          }),
        s,
      );
    const row = deal(42);
    if (mode === 'cancelled') row.status = 'cancelled';
    const data = registerPage({ kind: 'deals', rows: [row], total: 1 });
    await p.evaluate((data) => {
      window.fixture.responses.register = [data, data, data];
    }, data);
    await mount();
    const btn = (name) => p.getByRole('button', { name, exact: true });
    await btn('Välj affär').click();
    const choose = btn('Välj ' + row.stockItem.vehicles.registration_number);
    if(mode==='cancelled'){
      await expect(choose).toBeDisabled();
      await expect(p.locator('[name=deal_id]')).toHaveValue('');
      assert.equal(await p.evaluate(()=>window.fixture.writes.length),0);
      console.log(mode,'Stoppad i väljaren');
      continue;
    }
    await choose.click();
    await p.locator('[name=requested_amount]').fill('150000');
    console.log(mode, 'before', await p.locator('[name=deal_id]').inputValue());
    if (mode === 'refresh') await mount();
    if (mode === 'cancel') {
      await p.getByRole('searchbox').fill('Volvo');
      await btn('Sök').click();
      await btn('Stäng affärsväljaren').click();
    }
    await btn('Skicka intresseanmälan').click();
    await p.waitForFunction(() => window.fixture.writes.length > 0);
    assert.equal(await p.evaluate(()=>window.fixture.writes[0].input.dealId),row.id);
    assert.equal(await p.evaluate(()=>window.fixture.writes[0].input.requestedAmount),'150000');
    console.log(
      mode,
      await p.evaluate(() => {
        const { dealId, requestedAmount } = window.fixture.writes[0].input;
        return { dealId, requestedAmount };
      }),
    );
  } catch (e) {
    process.exitCode = 1;
    console.log(e.message.slice(0, 240));
  } finally {
    await p.close();
  }
}
await f.close();

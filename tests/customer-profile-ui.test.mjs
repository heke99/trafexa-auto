import assert from 'node:assert/strict';
import test from 'node:test';
import {startHarness,expect} from './helpers/register-ui/runtime.mjs';
import {snapshot,registerPage} from './helpers/register-ui/fixtures.mjs';

test('customer card shows internal note, previews edits, catches stale data and reopens the saved version',async t=>{
  const harness=await startHarness();
  t.after(()=>harness.close());
  const page=await harness.page(390);
  t.after(()=>page.close());
  const data=snapshot({size:4});
  const result=registerPage({kind:'customers',rows:data.customers,total:4,filtered:4,counts:{all:4,person:2,business:2}});
  await page.evaluate(({data,result})=>{
    window.fixture.defaults.register=result;
    window.fixture.profile={...data.customers[0],notes:'Ring vid lunch'};
    window.mountWorkspace({snapshot:data,section:'customers',demo:false});
  },{data,result});
  const open=page.getByRole('button',{name:data.customers[0].name,exact:true});
  await open.click();
  await expect(page.getByText('Ring vid lunch',{exact:true})).toBeVisible();
  for(const stale of [true,false]){
    await page.getByRole('button',{name:'Rätta kunduppgifter'}).click();
    await page.getByLabel('Intern anteckning').fill('Återkom på torsdag');
    await page.getByRole('button',{name:'Granska ändringar'}).click();
    await expect(page.getByText(/→ Återkom på torsdag/)).toBeVisible();
    let prompted=false;
    page.once('dialog',async dialog=>{prompted=true;await dialog.dismiss();});
    await page.keyboard.press('Escape');
    await expect(page.getByText(/→ Återkom på torsdag/)).toBeVisible();
    assert.equal(prompted,true);
    if(stale)await page.evaluate(()=>Object.assign(window.fixture.profile,{notes:'Nyare anteckning',version:2}));
    await page.getByRole('button',{name:'Spara ändringar'}).click();
    if(stale){
      await expect(page.getByText('Kundkortet har ändrats.')).toBeVisible();
      await page.getByRole('button',{name:'Kasta utkast och hämta senaste versionen'}).click();
      await expect(page.getByText('Nyare anteckning',{exact:true})).toBeVisible();
    }
  }
  await expect(page.getByText('Kundkortet har uppdaterats.')).toBeVisible();
  await page.keyboard.press('Escape');
  await open.click();
  await expect(page.getByText('Återkom på torsdag',{exact:true})).toBeVisible();
  assert.equal(await page.evaluate(()=>window.fixture.profile.version),3);
});

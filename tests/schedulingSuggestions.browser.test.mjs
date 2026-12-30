import test from 'node:test';
import assert from 'node:assert/strict';
import {base,browserSkip,launchBrowser} from './browser-helper.mjs';
const istDate = (offset) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 86_400_000));
const date = istDate(30);
const noAvailabilityDate = istDate(31);

test('Smart scheduling shows empty and successful search results, fills the draft and saves only on confirmation', {skip:browserSkip,timeout:60000}, async()=>{
  const browser=await launchBrowser();
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(`${base}/preview?suggestionDate=${date}#/proposals?proposal=10000000-0000-4000-8000-000000000001`);
    await page.getByRole('heading',{name:'Find a suitable venue'}).waitFor();
    await page.getByLabel('Search from (IST)').fill(noAvailabilityDate);
    await page.getByRole('button',{name:'Find available slots'}).click();
    await page.getByText('No suitable slots found',{exact:true}).waitFor();
    await page.getByLabel('Search from (IST)').fill(date);
    await page.getByRole('button',{name:'Find available slots'}).click();
    await page.getByText('Fixture Alternative Hall',{exact:true}).waitFor();
    await page.getByText('Projector · Sound system',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Use this slot'}).click();
    assert.equal(await page.getByLabel('Venue',{exact:true}).inputValue(),'Fixture Alternative Hall');
    assert.equal(await page.getByLabel('Start date and time (IST)').inputValue(),`${date}T14:00`);
    assert.equal(await page.getByLabel('End date and time (IST)').inputValue(),`${date}T17:00`);
    assert.equal(await page.getByRole('button',{name:'Save logistics'}).isEnabled(),true);
    await page.getByLabel('Review status').selectOption('approved');
    assert.equal(await page.getByRole('button',{name:'Save decision'}).isDisabled(),true,'unsaved logistics must be saved before approval');
    assert.equal(await page.getByText('Event logistics updated.',{exact:true}).count(),0);
    assert.equal(await page.locator('.review-summary').getByText('SJT 101',{exact:true}).count(),1,'Selecting a suggestion alone must not mutate the saved proposal');
    await page.getByRole('button',{name:'Save logistics'}).click();
    await page.getByText('Event logistics updated.',{exact:true}).waitFor();
    await page.locator('.review-summary').getByText('Fixture Alternative Hall',{exact:true}).waitFor();
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no mobile overflow');
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
});

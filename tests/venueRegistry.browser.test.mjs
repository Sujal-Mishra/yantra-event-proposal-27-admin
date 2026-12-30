import test from 'node:test';
import assert from 'node:assert/strict';
import {base,browserSkip,launchBrowser} from './browser-helper.mjs';
test('venue registry: isolated creation, capacity, dated opening hours and mobile navigation',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 try{
  const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/preview?registry=none#/venues');
  await page.getByRole('heading',{name:'Venue management'}).waitFor();
  await page.getByText('No venues registered yet').waitFor();
  await page.getByRole('button',{name:'Add venue'}).click();
  await page.getByLabel('Venue name',{exact:true}).fill('Fixture Workshop Room');
  await page.getByLabel('Building / location').fill('Fixture building');
  await page.getByLabel('Actual seating capacity').fill('125');
  await page.getByLabel('Equipment (one item per line)').fill('Projector\nSound system');
  await page.getByRole('button',{name:'Save venue details'}).click();
  await page.getByText('Venue saved.',{exact:true}).waitFor();
  await page.getByRole('heading',{name:'Edit Fixture Workshop Room'}).waitFor();
  assert.equal(await page.getByLabel('Actual seating capacity').inputValue(),'125');
  await page.getByLabel('Availability date (IST)').fill('2099-02-15');
  await page.getByRole('heading',{name:'Opening hours · 2099-02-15'}).waitFor();
  await page.getByRole('button',{name:'Add interval'}).click();
  await page.getByLabel('Interval 1 start (IST)').fill('2099-02-15T09:00');
  await page.getByLabel('Interval 1 end (IST)').fill('2099-02-15T17:00');
  await page.getByRole('button',{name:'Save availability'}).click();
  await page.getByText('Availability saved.',{exact:true}).waitFor();
  await page.getByText('1 availability interval(s)',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Interval 1 start (IST)').inputValue(),'2099-02-15T09:00');
  await page.getByLabel('Actual seating capacity').fill('130');
  await page.getByRole('button',{name:'Save venue details'}).click();
  await page.getByText('Venue saved.',{exact:true}).waitFor();
  await page.getByLabel('Availability date (IST)').fill('2099-02-16');
  await page.getByText('No opening hours on selected date').waitFor();
  await page.getByLabel('Availability date (IST)').fill('2099-02-15');
  await page.getByText('1 availability interval(s)',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Actual seating capacity').inputValue(),'130');
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'registry does not overflow mobile');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Schedule',exact:true}).click();
  await page.getByLabel('Event date (IST)').fill('2099-02-15');
  await page.locator('.venue-label').getByText('Fixture Workshop Room',{exact:true}).waitFor();
  assert.equal(await page.getByText('130 seats · Fixture building',{exact:true}).count(),1);
  await page.locator('.venue-available-range').waitFor();
  assert.equal(await page.locator('.venue-available-range').count(),1);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'schedule remains responsive');
  assert.deepEqual(errors,[]);
 }finally{await context.close();await browser.close()}
});

test('Manage venue immediately reveals and focuses the editor from a six-card directory',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 try{
  const page=await browser.newPage({viewport:{width:1440,height:860}}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/preview?venueDirectory=demo#/venues');
  await page.getByText('6 registered · 6 active',{exact:true}).waitFor();
  for(const [width,height,room] of [[1440,860,1],[390,844,6]]){
   await page.setViewportSize({width,height});
   const name='Fixture Directory Room '+room, button=page.getByRole('button',{name:'Manage '+name});
   await button.click();
   await page.waitForFunction(expected=>{
    const heading=document.getElementById('registry-edit-title');
    const rect=heading?.getBoundingClientRect();
    const header=document.querySelector('.topbar')?.getBoundingClientRect();
    return heading?.textContent==='Edit '+expected&&document.activeElement===heading&&rect&&rect.top>=(header?.bottom??0)&&rect.bottom<=innerHeight;
   },name);
   assert.equal(await button.getAttribute('aria-expanded'),'true');
   assert.equal(await page.getByLabel('Venue name',{exact:true}).inputValue(),name);
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.waitForFunction(expected=>document.activeElement?.getAttribute('aria-label')==='Manage '+expected, name);
   assert.equal(await page.locator('#registry-editor').count(),0);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

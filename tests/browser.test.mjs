import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {base,browserSkip,launchBrowser} from './browser-helper.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const istDate=offset=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+offset*86400000));
const baseDate=istDate(30),prevDate=istDate(29),nextDate=istDate(31);
test('admin portal against isolated synthetic API: gate, totals, filters, conflict, logistics, rank, history and mobile',{skip:browserSkip,timeout:120000},async()=>{
  const browser=await launchBrowser();
 const output=path.join(root,'screenshots');
 await mkdir(output,{recursive:true});
 let context;
 try {
  context=await browser.newContext({viewport:{width:1440,height:1000}});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/preview?role=denied#/proposals?proposal=10000000-0000-4000-8000-000000000001');
  await page.getByRole('heading',{name:'Access restricted.'}).waitFor();
  assert.equal(await page.getByText('Neural Buildathon',{exact:true}).count(),0);
  await page.goto(base+'/preview?session=none');
  await page.getByRole('heading',{name:'Welcome, organizer.'}).waitFor();
  await page.screenshot({path:path.join(output,'login-desktop.png')});
  await page.getByRole('button',{name:'Continue with Google'}).click();
  await page.getByRole('button',{name:'Total proposals: 18. View proposals.'}).waitFor();
  await page.screenshot({path:path.join(output,'overview-desktop.png'),fullPage:true});
  await page.getByRole('button',{name:'Proposals',exact:true}).click();
  await page.getByText('Page 1 of 2',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.getByText('Page 2 of 2',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await page.getByText('Page 1 of 2',{exact:true}).waitFor();
  await page.getByRole('combobox',{name:'Filter by status'}).selectOption('pending');
  await page.getByRole('searchbox',{name:'Search proposals'}).fill('Neural Buildathon');
  await page.getByRole('button',{name:'Open Neural Buildathon'}).waitFor();
  await page.getByRole('button',{name:'Open Neural Buildathon'}).click();
  await page.getByRole('heading',{name:'Neural Buildathon',exact:true}).waitFor();
  assert.ok(page.url().includes('proposal='),'proposal has a bookmarkable address');
  await page.getByRole('button',{name:'Back to proposals'}).click();
  assert.equal(await page.getByRole('searchbox',{name:'Search proposals'}).inputValue(),'Neural Buildathon');
  assert.equal(await page.getByRole('combobox',{name:'Filter by status'}).inputValue(),'pending');
  await page.getByRole('button',{name:'Open Neural Buildathon'}).click();
  await page.getByRole('heading',{name:'Neural Buildathon',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Attachments'}).waitFor();
  await page.locator('section[aria-labelledby="attachments-title"]').getByText('sample-budget.pdf',{exact:true}).waitFor();
  const [attachment]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download',exact:true}).click()]);
  assert.equal(attachment.suggestedFilename(),'sample-budget.pdf');
  assert.equal(await attachment.failure(),null);
  await page.getByLabel('Review status').selectOption('rejected');
  assert.equal(await page.getByRole('button',{name:'Save decision'}).isDisabled(),true);
  await page.getByLabel(/Reviewer note/).fill('Synthetic review note.');
  assert.equal(await page.getByRole('button',{name:'Save decision'}).isEnabled(),true);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.getByRole('button',{name:'Back to proposals'}).click();
  assert.equal(await page.getByLabel(/Reviewer note/).inputValue(),'Synthetic review note.');
  await page.getByLabel('Review status').selectOption('approved');
  await page.getByRole('button',{name:'Save decision'}).click();
  await page.getByRole('heading',{name:'Venue conflict detected'}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Override and approve'}).isDisabled(),true);
  await page.screenshot({path:path.join(output,'venue-conflict-desktop.png'),fullPage:true});
  await page.getByRole('checkbox',{name:/confirm this venue conflict override/}).check();
  await page.getByRole('button',{name:'Override and approve'}).click();
  await page.getByText('Review decision saved.',{exact:true}).waitFor();
  await page.getByLabel('Venue',{exact:true}).fill('Demo Hall 12');
  await page.getByRole('button',{name:'Save logistics'}).click();
  await page.getByText('Event logistics updated.',{exact:true}).waitFor();
  await page.getByLabel('Featured rank',{exact:true}).fill('0');
  await page.getByRole('button',{name:'Save featured rank'}).click();
  await page.getByText('Featured rank updated.',{exact:true}).waitFor();
  await page.getByRole('heading',{name:'Audit history'}).waitFor();
  await page.getByText('Review decision changed',{exact:true}).waitFor();
  await page.getByText('Logistics updated',{exact:true}).waitFor();
  await page.getByText('Featured rank changed',{exact:true}).waitFor();
  await page.getByText('Attachment changed',{exact:true}).waitFor();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.join(output,'proposal-desktop.png'),fullPage:true});
  assert.ok(await page.locator('.proposal-logo').evaluate(el=>el.getBoundingClientRect().width<=80),'compact logo card');
  await page.getByRole('button',{name:'Schedule',exact:true}).click();
  await page.getByRole('heading',{name:'Schedule',exact:true}).waitFor();
  await page.getByRole('region',{name:'Scrollable venue timeline'}).getByText('Demo Hall 12',{exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('button',{name:'Overview',exact:true}).click();
  await page.getByRole('heading',{name:'Overview'}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.join(output,'overview-mobile.png'),fullPage:true});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no page-wide mobile overflow');
  await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('button',{name:'Proposals',exact:true}).click();
  await page.getByRole('heading',{name:'Proposals',exact:true}).waitFor();
  await page.locator('.data-table tbody tr').first().waitFor();
  assert.ok(await page.locator('.data-table tbody').evaluate(el=>getComputedStyle(el).display==='grid'),'mobile list adapts into readable cards');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no mobile list horizontal overflow');
  await page.getByText('More filters',{exact:true}).click();
  await page.getByRole('combobox',{name:'Filter by event type'}).selectOption('hackathon');
  await page.getByText('Active',{exact:true}).waitFor();
  await page.getByRole('heading',{name:'5 proposals',exact:true}).waitFor();
  await page.getByRole('button',{name:'Clear filters'}).click();
  await page.getByText('Page 1 of 2',{exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'proposals-mobile.png'),fullPage:true});
  assert.deepEqual(errors,[]);
 } finally {await context?.close();await browser.close()}
});

test('Super Admin UI alone can grant and revoke access against isolated fixtures',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 try{
   const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(base+'/preview#/access');
   await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Admin access',exact:true}).count(),0);
   await page.goto(base+'/preview?role=super#/access');
   await page.getByRole('heading',{name:'Admin access',exact:true}).waitFor();
   await page.getByText('Super Admin · Protected',{exact:false}).waitFor();
   await page.getByLabel('Institutional email').fill('new-admin@vit.ac.in');
   await page.getByRole('button',{name:'Grant admin access'}).click();
   await page.getByText('Admin access granted.',{exact:true}).waitFor();
   await page.getByText('Granted: new-admin@vit.ac.in',{exact:true}).waitFor();
   page.once('dialog',d=>d.dismiss());
   await page.getByRole('button',{name:'Revoke',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Restore',exact:true}).count(),0);
   page.once('dialog',d=>d.accept());
   await page.getByRole('button',{name:'Revoke',exact:true}).click();
   await page.getByText('Admin access revoked.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Restore',exact:true}).waitFor();
   await page.getByText('Revoked: new-admin@vit.ac.in',{exact:true}).waitFor();
   await page.getByLabel('Institutional email').fill('draft@vit.ac.in');
   await page.getByRole('button',{name:'Restore',exact:true}).click();
   await page.getByText('Admin access granted.',{exact:true}).waitFor();
   assert.equal(await page.getByLabel('Institutional email').inputValue(),'draft@vit.ac.in');
   await page.setViewportSize({width:390,height:844});
   await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

test('venue planner renders eight bookings, exact capacity, clashes, date and filters on desktop and mobile',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 const output=path.join(root,'screenshots');await mkdir(output,{recursive:true});
 try{
   const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.goto(base+'/preview?timeline=demo#/schedule');
   await page.getByRole('heading',{name:'Schedule',exact:true}).waitFor();
   await page.locator('.venue-booking').first().waitFor();
   assert.equal(await page.locator('.venue-booking').count(),8);
   assert.equal(await page.locator('.venue-booking.is-clash').count(),2);
   assert.equal(await page.locator('.venue-grid-row').count(),4);
   await page.screenshot({path:path.join(output,'venue-planner-desktop.png'),fullPage:true});
   await page.getByLabel('Filter schedule by venue').selectOption('sjt 101');
   assert.equal(await page.locator('.venue-booking').count(),3);
   await page.getByLabel('Filter schedule by event type').selectOption('tech_competition');
   assert.equal(await page.locator('.venue-booking').count(),1);
   assert.equal(await page.locator('.venue-booking.is-clash').count(),1,'clashes remain visible when their counterpart is filtered');
   await page.getByLabel('Filter schedule by event type').selectOption('');
   await page.getByLabel('Filter schedule by venue').selectOption('');
   await page.getByLabel('Time window').selectOption('custom');
   await page.getByLabel('Window start').selectOption('840');
   await page.getByLabel('Window end').selectOption('1080');
   assert.equal(await page.locator('.venue-booking').count(),4);
   await page.getByLabel('Time window').selectOption('focus');
   await page.getByRole('button',{name:'Next day'}).click();
   await page.waitForFunction(()=>document.querySelectorAll('.venue-booking').length===0);
   await page.getByRole('button',{name:'Previous day'}).click();
   await page.locator('.venue-booking').first().waitFor();
   assert.equal(await page.locator('.venue-booking').count(),8);
   await page.getByRole('button',{name:/Open Robotics Arena/}).click();
   await page.getByRole('heading',{name:'Robotics Arena',exact:true}).waitFor();
   await page.getByRole('button',{name:'Back to schedule'}).click();
   await page.locator('.venue-booking').first().waitFor();
   await page.setViewportSize({width:390,height:844});
   await page.waitForFunction(()=>document.querySelector('.sidebar').getBoundingClientRect().right<=1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'only timeline scrolls horizontally');
   await page.screenshot({path:path.join(output,'venue-planner-mobile.png'),fullPage:true});
   await page.getByRole('button',{name:'Upcoming list'}).click();
   await page.getByRole('button',{name:'Venue timeline'}).waitFor();
   await page.getByRole('button',{name:'Venue timeline'}).click();
   await page.locator('.venue-booking').first().waitFor();
   assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

test('right-click smart scheduling on a conflicting Gantt booking moves only its venue',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/preview?timeline=demo&quickVenue=1#/schedule');
  const cloud=page.getByRole('button',{name:/Open Cloud Quest/});
  await cloud.waitFor();
  assert.equal(await page.locator('.venue-booking.is-clash').count(),2);
  await cloud.click({button:'right'});
  const dialog=page.getByRole('dialog',{name:'Change venue'});
  await dialog.waitFor();
  await dialog.getByText('Fixture Same-time Hall',{exact:true}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Confirm venue change'}).isDisabled(),true);
  await dialog.getByRole('radio').check();
  assert.equal(await page.locator('.venue-booking.is-clash').count(),2,'selecting a room must not apply it');
  await dialog.getByRole('button',{name:'Confirm venue change'}).click();
  await page.getByText('Cloud Quest moved to Fixture Same-time Hall. Event timing unchanged.',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelectorAll('.venue-booking.is-clash').length===0&&document.querySelectorAll('.venue-booking').length===8);
  const movedRow=page.locator('.venue-grid-row').filter({has:page.getByText('Fixture Same-time Hall',{exact:true})});
  assert.equal(await movedRow.getByRole('button',{name:/Open Cloud Quest.*11:00.*14:00/}).count(),1);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Smart scheduling for Cloud Quest'}).click();
  await dialog.getByText('No conflict-free venue at the existing time.',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

test('analytics renders server aggregates, controls date range, handles unknown utilization and mobile',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/preview?analytics=demo#/analytics');
  await page.getByRole('heading',{name:'Analytics',exact:true}).waitFor();
  const metrics=page.locator('.analytics-metric');
  await metrics.first().waitFor();
  assert.deepEqual(await metrics.locator('strong').allTextContents(),['3','2','180','50%']);
  await page.getByRole('heading',{name:'Proposals by club / chapter'}).waitFor();
  assert.equal(await page.getByText('Fixture Computing Club',{exact:true}).count(),1);
  assert.equal(await page.getByText('Technical',{exact:true}).count(),1);
  const venue=page.getByRole('row').filter({hasText:'Fixture Closed Analytics Hall'});
  await venue.getByText('No hours configured',{exact:true}).waitFor();
  await page.getByLabel('From (IST)').fill(nextDate);
  await page.getByLabel('To (IST)').fill(prevDate);
  await page.getByRole('button',{name:'Apply date range'}).click();
  await page.getByText('From must be on or before To.',{exact:true}).waitFor();
  await page.getByLabel('To (IST)').fill(nextDate);
  await page.getByRole('button',{name:'Apply date range'}).click();
  await page.waitForFunction(()=>document.querySelector('.analytics-metric strong')?.textContent==='0');
  assert.deepEqual(await metrics.locator('strong').allTextContents(),['0','0','0','—']);
  await page.getByLabel('From (IST)').fill(baseDate);
  await page.getByRole('button',{name:'7 days',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.analytics-metric strong')?.textContent==='3');
  assert.equal(await page.locator('.analytics-day').count(),7);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'analytics stays within mobile viewport');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});


test('archived rooms are excluded from schedule inventory while timing-locked events stay non-movable',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview?timeline=demo&archived=1&lockedEvent=1#/schedule');
    await page.getByRole('heading',{name:'Schedule',exact:true}).waitFor();
    await page.locator('.venue-booking').first().waitFor();
    assert.equal(await page.locator('.venue-label').filter({hasText:'Fixture Archived Hall'}).count(),0);
    const locked=page.getByRole('button',{name:'Timing locked'});
    assert.equal(await locked.count()>=1,true);
    assert.equal(await locked.first().isDisabled(),true);
    assert.equal(await page.getByRole('button',{name:'Smart scheduling for Robotics Arena'}).count(),0);
    await page.getByRole('button',{name:'Venues',exact:true}).click();
    await page.getByRole('heading',{name:'Venue management'}).waitFor();
    await page.getByLabel('Search venues').fill('Fixture Archived Hall');
    await page.getByText('Fixture Archived Hall',{exact:true}).waitFor();
    await page.getByText('Archived',{exact:true}).waitFor();
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
test('a status decision on a changed proposal reloads the latest values instead of saving stale input',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview?staleDecision=1#/proposals?proposal=10000000-0000-4000-8000-000000000001');
    await page.getByRole('heading',{name:'Neural Buildathon',exact:true}).waitFor();
    await page.getByLabel('Review status').selectOption('approved');
    await page.getByRole('button',{name:'Save decision'}).click();
    await page.getByText(/The latest values were reloaded/).waitFor();
    assert.equal(await page.getByLabel('Review status').inputValue(),'under_consideration');
    assert.equal(await page.getByLabel(/Reviewer note/).inputValue(),'Another reviewer updated this proposal.');
    assert.equal(await page.getByText('Review decision saved.',{exact:true}).count(),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
test('analytics shows unambiguous root validation and retryable busy errors',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview?analytics=demo&analyticsError=busy#/analytics');
    await page.getByRole('heading',{name:'Analytics',exact:true}).waitFor();
    await page.getByText('The database is busy. Please retry in a moment.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Retry',exact:true}).waitFor();
    await page.goto(base+'/preview?analytics=demo&analyticsError=form#/analytics');
    await page.getByRole('heading',{name:'Analytics',exact:true}).waitFor();
    await page.getByText('Unrecognized analytics query',{exact:true}).waitFor();
    assert.equal(await page.getByText(/ form:/).count(),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});


test('venue availability conflicts list the blocking approved bookings',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview#/venues');
    await page.getByRole('heading',{name:'Venue management'}).waitFor();
    await page.getByLabel('Search venues').fill('SJT 101');
    await page.getByRole('button',{name:'Manage SJT 101'}).click();
    await page.getByLabel('Opening hours date (IST)').first().fill(baseDate);
    await page.getByLabel('Interval 1 end (IST)').fill(baseDate+'T11:00');
    await page.getByRole('button',{name:'Save availability'}).click();
    await page.getByText('This change conflicts with 1 approved booking. Review the listed bookings and coverage.',{exact:true}).waitFor();
    const alert=page.getByRole('alert').filter({hasText:'Robotics Arena'});
    await alert.getByText('Robotics Arena',{exact:true}).waitFor();
    await alert.getByText(/expected/).waitFor();
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});


test('route-provided status is not treated as an active filter until changed',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview#/proposals?status=pending');
    await page.getByRole('heading',{name:'Proposals',exact:true}).waitFor();
    await page.locator('.data-table tbody tr').first().waitFor();
    assert.equal(await page.getByRole('button',{name:'Clear filters'}).isDisabled(),true);
    await page.getByRole('combobox',{name:'Filter by status'}).selectOption('approved');
    assert.equal(await page.getByRole('button',{name:'Clear filters'}).isEnabled(),true);
    await page.getByRole('button',{name:'Clear filters'}).click();
    assert.equal(await page.getByRole('combobox',{name:'Filter by status'}).inputValue(),'pending');
    assert.equal(await page.getByRole('button',{name:'Clear filters'}).isDisabled(),true);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
test('non-super administrators are redirected away from a directly opened access route',{skip:browserSkip,timeout:60000},async()=>{
  const browser=await launchBrowser();
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+'/preview');
    await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();
    await page.evaluate(()=>{window.location.hash='#/access';});
    await page.waitForFunction(()=>window.location.hash==='#/overview');
    await page.getByRole('heading',{name:'Overview',exact:true}).waitFor();
    assert.equal(await page.getByText('This page requires Super Admin access.').count(),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});

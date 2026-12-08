import {expect,join,jobBand,lookProblems,openLeadsBarTab,ownName,press,test,type Page} from './fixtures.js';
// Intent: the Jumping Zone's first piece. Join asks which zone, and the header, role band, Home and a lead's switch follow it; running is unchanged.
const zoneGroup=(page:Page)=>page.getByRole('radiogroup',{name:'Which zone?',exact:true});
const pickZone=(page:Page,zone:'Running'|'Jumping')=>press(zoneGroup(page).getByRole('radio',{name:new RegExp(`^${zone}`)}));
const header=(page:Page)=>page.getByRole('banner');
const jumpingCards=(page:Page)=>page.getByRole('article');
const jumpingPurple='rgb(199, 125, 250)';
test('Join offers Running and Jumping, and a Jumping join lands on the Jumping Zone with no job question, as Recorder, and the 12 events',async({page},info)=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{level:1,name:'Join the Running Zone'})).toBeVisible();
  await expect(zoneGroup(page).getByRole('radio')).toHaveText([/^Running/,/^Jumping/]);
  await expect(zoneGroup(page).getByRole('radio',{name:/^Running/})).toHaveAttribute('aria-checked','true');
  await pickZone(page,'Jumping');
  await expect(page.getByRole('heading',{level:1,name:'Join the Jumping Zone'})).toBeVisible();
  // Recorder is the only job, so Join asks no job question (asked by the zone's owner: one option needs no choice).
  await expect(page.getByRole('radiogroup',{name:"What's your job today?"})).toHaveCount(0);
  // One job, so nothing to switch: Join does not say "switch job".
  await expect(page.getByText('Zone lead? Type your lead code as the password.',{exact:true})).toBeVisible();
  await expect(page.getByText(/switch job/i)).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('join-jumping.png')});
  await join(page,ownName('Jumping recorder'));
  await expect(header(page)).toContainText('Jumping Zone');
  // The zone is new: every Jumping screen says it is in beta.
  await expect(page.locator('.rz-betaband')).toHaveText('BetaJumping Zone is in beta. Tell a lead if something looks wrong.');
  // Recorder is the zone's only job, so a volunteer's band says it but offers no Change job button.
  const band=page.locator('.rz-jobband');
  await expect(band).toHaveText('Your role is Recorder');
  await expect(page.getByRole('button',{name:/Change job$/})).toHaveCount(0);
  expect(await band.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(jumpingPurple);
  await expect(jumpingCards(page)).toHaveCount(12);
  await expect(page.getByRole('article',{name:'Speed Bounce · Girl Cubs'})).toContainText('Number of jumps');
  await expect(page.getByRole('article',{name:'Long Jump · Boy Scouts'})).toContainText('Distance in cm');
  await expect(page.getByRole('article',{name:'High Jump · Girl Scouts'})).toContainText('Highest cleared height');
  await expect(page.getByRole('heading',{level:2})).toHaveText(['Speed Bounce','Long Jump','High Jump']);
  // A recorder is not a lead: no event codes, no lead bar, none of the running Home.
  await expect(page.locator('.rz-code-tag')).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Event type'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'New race'})).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('jumping-home-recorder.png')});
});
test('Running joins as before: the Running Zone, Start line, Finish line and Timer, and no jumping event on Races',async({page})=>{
  await page.goto('/');
  await join(page,ownName('Running as before'),{job:'Start line'});
  await expect(header(page)).toContainText('Running Zone');
  await expect(page.locator('.rz-betaband')).toHaveCount(0);
  await expect(jobBand(page,'Start line')).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Event type'})).toBeVisible();
  await expect(page.getByRole('button',{name:'New race'})).toBeVisible();
  await press(jobBand(page,'Start line'));
  await expect(page.getByRole('radiogroup',{name:"What's your job today?"}).getByRole('radio')).toHaveText([/^Start line/,/^Finish line/,/^Timer/]);
  // Zone is a lead's switch only.
  await expect(zoneGroup(page)).toHaveCount(0);
  await expect(page.getByText(/Speed Bounce|Long Jump|High Jump/)).toHaveCount(0);
});
test('a lead switches zone from the job sheet: header, band and Home follow at once, the lead stays Zone lead, and the phone remembers the zone',async({openPhone},info)=>{
  const {page}=await openPhone(ownName('Zone lead'),{lead:true});
  await expect(header(page)).toContainText('Running Zone');
  await press(jobBand(page,'Zone lead'));
  await expect(zoneGroup(page).getByRole('radio',{name:/^Running/})).toHaveAttribute('aria-checked','true');
  await page.screenshot({path:info.outputPath('lead-job-sheet.png')});
  await pickZone(page,'Jumping');
  await expect(header(page)).toContainText('Jumping Zone');
  await expect(jobBand(page,'Zone lead')).toBeVisible();
  await expect(jumpingCards(page)).toHaveCount(12);
  await expect(page.locator('.rz-code-tag')).toHaveText(Array.from({length:12},(_,index)=>`J${index+1}`));
  await expect(page.getByRole('navigation',{name:'Event type'})).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('jumping-home-lead.png')});
  await page.reload();
  await expect(header(page)).toContainText('Jumping Zone');
  await expect(jumpingCards(page)).toHaveCount(12);
  // The lead's other screens stay reachable from the jumping zone.
  await openLeadsBarTab(page,'Day setup');
  await expect(page.getByRole('heading',{level:1,name:'Day setup'})).toBeVisible();
  await page.goBack();
  // A lead working as Recorder still reaches the lead's screens, with no job question and no lead code asked again.
  await press(jobBand(page,'Zone lead'));
  await press(page.getByRole('radiogroup',{name:"What's your job today?"}).getByRole('radio',{name:/^Recorder/}));
  await expect(jobBand(page,'Recorder')).toBeVisible();
  await openLeadsBarTab(page,'Day setup');
  await expect(page.getByRole('heading',{level:1,name:'Day setup'})).toBeVisible();
  await page.goBack();
  await press(jobBand(page,'Recorder'));
  await pickZone(page,'Running');
  await expect(header(page)).toContainText('Running Zone');
  await expect(page.getByRole('navigation',{name:'Event type'})).toBeVisible();
});
test('a phone remembers its zone after a log out: Join offers Jumping again, and Running leaves nothing behind',async({page})=>{
  const name=ownName('Zone memory');
  await page.goto('/');
  await pickZone(page,'Jumping');await join(page,name);
  await expect(header(page)).toContainText('Jumping Zone');
  await page.getByRole('button',{name:`${name}: Log out`,exact:true}).click();
  await page.getByRole('menuitem',{name:'Log out'}).click();
  await expect(page.getByRole('heading',{level:1,name:/^Join the Jumping Zone$|^Someone else\? Join$/})).toBeVisible();
  await expect(zoneGroup(page).getByRole('radio',{name:/^Jumping/})).toHaveAttribute('aria-checked','true');
  // Back to Running: the next join keeps nothing.
  await pickZone(page,'Running');await join(page,ownName('Zone memory two'),{job:'Start line'});
  // The job band shows only once the join has finished; the Join page's header already reads Running.
  await expect(jobBand(page,'Start line')).toBeVisible();
  // Running left nothing behind: after a Running log out Join offers Running again.
  await page.getByRole('button',{name:/: Log out$/}).click();
  await page.getByRole('menuitem',{name:'Log out'}).click();
  await expect(page.getByRole('heading',{level:1,name:/^Join the Running Zone$|^Someone else\? Join$/})).toBeVisible();
  await expect(zoneGroup(page).getByRole('radio',{name:/^Running/})).toHaveAttribute('aria-checked','true');
});

// Intent: in the jumping zone a lead sees and manages jumps only: the bar says Jumps, a typed running address opens Jumps Home, and Day setup has no running Events row.
test('a jumping lead\'s bar says Jumps, typed running addresses open Jumps, and Day setup lists no running events',async({openPhone},info)=>{
  const {page}=await openPhone(ownName('Jumps lead'),{lead:true});
  const bar=page.getByRole('navigation',{name:'Lead screens',exact:true});
  await expect(bar.getByRole('button')).toHaveText(['Races','Results','Day setup']);
  await press(jobBand(page,'Zone lead'));
  await pickZone(page,'Jumping');
  await expect(bar.getByRole('button')).toHaveText(['Jumps','Results','Day setup']);
  await expect(bar.getByRole('button',{name:'Jumps',exact:true})).toHaveAttribute('aria-current','page');
  await expect(bar.getByRole('button',{name:'Jumps',exact:true}).locator('svg.rz-icon')).toHaveCount(1);
  await page.screenshot({path:info.outputPath('jumps-bar.png')});
  for(const address of ['/results/R1/races/x','/results/R1/confirm-the-medals','/results/R1/ties/x','/day/events/new']) {
    await page.goto(address);
    await expect(jumpingCards(page)).toHaveCount(12);
    await expect(bar.getByRole('button',{name:'Jumps',exact:true})).toHaveAttribute('aria-current','page');
  }
  await openLeadsBarTab(page,'Day setup');
  await expect(page.getByRole('heading',{level:1,name:'Day setup'})).toBeVisible();
  // Events lists the jumping zone's 12 events only: no running event, no format chip, no Add an event.
  await press(page.getByRole('button',{name:/^Events/}));
  await expect(page.getByRole('heading',{level:1,name:'Events',exact:true})).toBeVisible();
  await expect(page.getByRole('list',{name:'Events'}).getByRole('listitem')).toHaveCount(12);
  await expect(page.getByRole('list',{name:'Events'}).getByText('J1 · Number of jumps',{exact:false})).toBeVisible();
  await expect(page.getByRole('button',{name:/Timed|Heats then final/})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Add an event'})).toHaveCount(0);
  await page.screenshot({path:info.outputPath('jumps-events.png')});
  await page.goBack();
  await expect(page.getByRole('button',{name:/^This day/})).toBeVisible();
  await page.screenshot({path:info.outputPath('jumps-day-setup.png')});
  // The running zone keeps its Races tab and Events row.
  await page.goto('/');
  await press(jobBand(page,'Zone lead'));await pickZone(page,'Running');
  await expect(bar.getByRole('button')).toHaveText(['Races','Results','Day setup']);
  await openLeadsBarTab(page,'Day setup');
  await expect(page.getByRole('button',{name:/^Events/})).toBeVisible();
});

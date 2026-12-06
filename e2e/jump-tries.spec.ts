import {expect,join,jobBand,lookProblems,ownName,ownWristbands,press,test,type Page} from './fixtures.js';
// Intent: the Jumping Zone's tries screen (Speed Bounce and Long Jump). A recorder types a wristband then each of 2 tries (a value or Foul);
// the best try ranks highest first with a live top 3; a warning waits for Fix or Keep; a lead corrects a try, and another phone follows live.
// Every spec shares one test day, so each test records its own children (ownWristbands) into Long Jump, Girl Cubs, and says only what holds with other tests' children there.
const longJump='Long Jump · Girl Cubs';
const live={timeout:3000};
async function joinJumping(page:Page,name:string) {
  await page.goto('/');
  await press(page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await join(page,name);
  await expect(page.getByRole('banner')).toContainText('Jumping Zone');
}
const openTries=async(page:Page)=>{
  await press(page.getByRole('article',{name:longJump,exact:true}).getByRole('button',{name:'Record tries'}));
  await expect(page.getByRole('heading',{level:1,name:longJump})).toBeVisible();
};
const typeBand=async(page:Page,wristband:number)=>{
  await page.getByLabel('Wristband number',{exact:true}).fill(String(wristband));
  await press(page.getByRole('button',{name:'Next',exact:true}));
};
const prompt=(page:Page)=>page.getByRole('heading',{level:2}).filter({hasText:/try \d of 2|Wristband number\?/});
/** Types one try's value and saves it as "Save try n". */
async function saveTry(page:Page,n:1|2,value:number) {
  await page.getByLabel('Distance in cm',{exact:true}).fill(String(value));
  await press(page.getByRole('button',{name:`Save try ${n}`,exact:true}));
}
const recorded=(page:Page,wristband:number)=>page.getByRole('list',{name:'Recorded',exact:true}).getByRole('listitem').filter({hasText:new RegExp(`^${wristband}`)});
test('a recorder types a wristband then each try; the saved line gives the best and place, the child joins the live top 3, and the screen is back on the next wristband',async({page},info)=>{
  const band=await ownWristbands('Girl Cubs',1);
  await joinJumping(page,ownName('Recorder tries'));
  await openTries(page);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('tries-start.png')});
  await typeBand(page,band(1));
  await expect(prompt(page)).toHaveText(`${band(1)}: try 1 of 2`);
  await saveTry(page,1,600);
  await expect(prompt(page)).toHaveText(`${band(1)}: try 2 of 2`);
  await expect(page.getByRole('list',{name:`${band(1)}'s tries`})).toHaveText('Try 1: 600 cm');
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('tries-second-try.png')});
  await saveTry(page,2,598);
  // 600 cm is the longest a Long Jump usually is, so this child leads the board whatever else this test day holds.
  await expect(page.getByRole('status').filter({hasText:/saved\. Best 600 cm, \d+(st|nd|rd|th)/})).toContainText(`${band(1)} saved. Best 600 cm`);
  await expect(prompt(page)).toHaveText('Wristband number?');
  const top=page.getByRole('list',{name:'Top 3 by best try',exact:true});
  await expect(top.getByRole('listitem').filter({hasText:String(band(1))})).toContainText('Try 1: 600 cm · Try 2: 598 cm');
  await expect(recorded(page,band(1))).toContainText('600 cm');
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('tries-saved-top3.png')});
});
test('a wrong-section wristband and an unusual value each wait for Fix or Keep; Foul uses up a try; two fouls leave No mark',async({page},info)=>{
  const wrong=await ownWristbands('Boy Cubs',1),own=await ownWristbands('Girl Cubs',1);
  await joinJumping(page,ownName('Recorder warnings'));
  await openTries(page);
  // Boy Cubs' wristband in the Girl Cubs event: Fix number keeps the digits to edit, Keep goes on to try 1 and remembers the warning.
  await typeBand(page,wrong(1));
  const callout=page.getByRole('alert').filter({hasText:'Girl Cubs wristbands are 2000 to 2999'});
  await expect(callout).toContainText(`${wrong(1)} is not a Girl Cubs number.`);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('tries-wrong-section.png')});
  await press(callout.getByRole('button',{name:'Fix number'}));
  await expect(callout).toHaveCount(0);
  await expect(page.getByLabel('Wristband number',{exact:true})).toHaveValue(String(wrong(1)));
  await page.getByLabel('Wristband number',{exact:true}).fill(String(own(1)));
  await press(page.getByRole('button',{name:'Next',exact:true}));
  await expect(prompt(page)).toHaveText(`${own(1)}: try 1 of 2`);
  // An unusual value: Long Jump under 40 cm.
  await page.getByLabel('Distance in cm',{exact:true}).fill('12');
  await press(page.getByRole('button',{name:'Save try 1',exact:true}));
  const unusual=page.getByRole('alert').filter({hasText:'12 cm is unusual for Long Jump'});
  await expect(unusual).toContainText('It is usually 40 to 600 cm.');
  await press(unusual.getByRole('button',{name:'Fix value'}));
  await expect(page.getByLabel('Distance in cm',{exact:true})).toHaveValue('12');
  await saveTry(page,1,120);
  await expect(prompt(page)).toHaveText(`${own(1)}: try 2 of 2`);
  await press(page.getByRole('button',{name:'Foul',exact:true}));
  await expect(page.getByRole('status').filter({hasText:`${own(1)} saved. Best 120 cm`})).toBeVisible();
  await expect(recorded(page,own(1))).toContainText('120 cm');
  await expect(recorded(page,own(1))).toContainText('Foul');
  // Two fouls: No mark, no place.
  const none=await ownWristbands('Girl Cubs',1);
  await typeBand(page,none(1));
  await press(page.getByRole('button',{name:'Foul',exact:true}));
  await expect(prompt(page)).toHaveText(`${none(1)}: try 2 of 2`);
  await press(page.getByRole('button',{name:'Foul',exact:true}));
  await expect(page.getByRole('status').filter({hasText:`${none(1)} saved. No mark`})).toBeVisible();
  await expect(recorded(page,none(1))).toContainText('No mark');
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('tries-recorded.png')});
  // A child with both tries in is refused when typed again: only Fix number.
  await typeBand(page,none(1));
  const both=page.getByRole('alert').filter({hasText:`${none(1)} already has both tries`});
  await expect(both).toBeVisible();
  await expect(both.getByRole('button')).toHaveText(['Fix number']);
});
test('another phone follows live and carries on with try 2 of a child typed again; a lead corrects a try and a Foul, and both phones see it',async({browser,openPhone},info)=>{
  const band=await ownWristbands('Girl Cubs',1);
  const first=await browser.newContext({...test.info().project.use}),second=await first.browser()!.newContext({...test.info().project.use});
  try {
    const a=await first.newPage(),b=await second.newPage();
    await joinJumping(a,ownName('Recorder A'));await joinJumping(b,ownName('Recorder B'));
    await openTries(a);await openTries(b);
    await typeBand(a,band(1));await saveTry(a,1,300);
    await expect(recorded(b,band(1))).toContainText('300 cm',live);
    // Phone B types the same wristband: it carries on with try 2, not a second try 1.
    await typeBand(b,band(1));
    await expect(prompt(b)).toHaveText(`${band(1)}: try 2 of 2`);
    await saveTry(b,2,310);
    await expect(recorded(a,band(1))).toContainText('310 cm',live);
    // A lead on another phone switches to the Jumping Zone and corrects the child.
    const lead=await openPhone(ownName('Lead corrects'),{lead:true});
    await press(jobBand(lead.page,'Zone lead'));
    await press(lead.page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
    await openTries(lead.page);
    const row=lead.page.getByRole('button',{name:new RegExp(`^${band(1)}, .*Correct$`)});
    await press(row);
    const sheet=lead.page.getByRole('dialog',{name:`Correct ${band(1)}`});
    await expect(sheet.getByLabel('Try 1 · Distance in cm')).toHaveValue('300');
    await sheet.getByLabel('Try 1 · Distance in cm').fill('305');
    await press(sheet.getByRole('button',{name:'Foul'}).nth(1));
    await sheet.getByLabel('Why? (optional)').fill('Misheard');
    expect(await lookProblems(lead.page)).toEqual([]);
    await lead.page.screenshot({path:info.outputPath('tries-lead-correct.png')});
    await press(sheet.getByRole('button',{name:'Save',exact:true}));
    await expect(sheet).toHaveCount(0);
    await expect(lead.page.getByRole('button',{name:new RegExp(`^${band(1)}, .*Correct$`)})).toContainText('305 cm');
    await expect(recorded(a,band(1))).toContainText('305 cm',live);
    await expect(recorded(a,band(1))).toContainText('Foul');
    await expect(recorded(b,band(1))).not.toContainText('310 cm',live);
  } finally {await second.close();await first.close();}
});
test('a recorder has no correct buttons, and High Jump has its own button, not Record tries',async({page})=>{
  await joinJumping(page,ownName('Recorder read only'));
  await expect(page.getByRole('article',{name:'High Jump · Boy Scouts',exact:true}).getByRole('button',{name:'Record tries'})).toHaveCount(0);
  await openTries(page);
  await expect(page.getByRole('button',{name:/Correct$/})).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('article',{name:longJump,exact:true})).toBeVisible();
});

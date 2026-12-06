import {backToRaces,expect,join,lookProblems,openRace,ownCode,ownEvent,ownName,test,writeCheckIn,racesListStream} from './fixtures.js';

test('a lead screen seen before opens at once with what it showed last, and a first open shows the spinner over Opening',async({openPhone,request})=>{
  const code=await ownCode(),name=ownName('At once');
  await ownEvent(request,code,name,'Girl Cubs','timed');
  const {page,token}=await openPhone(ownName('At once lead'),{lead:true});
  await writeCheckIn(request,token,code,[2941]);
  const bar=page.getByRole('navigation',{name:'Lead screens'}),tab=(label:string)=>bar.getByRole('button',{name:label,exact:true});
  const card=page.getByRole('button').filter({has:page.locator('.rz-code-tag',{hasText:new RegExp(`^${code}$`)})});
  const opening=page.getByRole('status').filter({hasText:'Opening…'});
  // The first open of Results, its read held back: the spinner over "Opening…", in the middle of the screen.
  let release!:()=>void;let held=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/lead/results',async route=>{await held;await route.continue();});
  await tab('Results').click();
  await expect(opening).toBeVisible();
  await expect(opening.locator('.rz-spinner')).toBeVisible();
  const line=(await opening.boundingBox())!,screen=page.viewportSize()!;
  expect(Math.abs(line.x+line.width/2-screen.width/2)).toBeLessThan(2);
  expect(line.y).toBeGreaterThan(screen.height/4);
  expect(await lookProblems(page)).toEqual([]);
  release();
  await expect(card).toBeVisible();
  const updated=await page.locator('.rz-refresh').textContent();
  // Seen once: from Races it opens at once with the same cards and the time they arrived, while the new read is held.
  await tab('Races').click();
  // Races has shown the race before it is left, so that is what it remembers.
  const raceCard=page.getByRole('article',{name:`${name} · Girl Cubs`,exact:true});
  await expect(raceCard).toBeVisible();
  held=new Promise<void>(resolve=>{release=resolve;});
  await tab('Results').click();
  await expect(card).toBeVisible();
  await expect(opening).toHaveCount(0);
  await expect(page.locator('.rz-refresh')).toHaveText(updated!);
  // Races too, with its stream held.
  await page.route(racesListStream,()=>{});
  await tab('Races').click();
  await expect(raceCard).toBeVisible();
  release();
});

test('what a phone showed last goes with Log out: the next person sees Opening, not the last person\'s races',async({openPhone,request})=>{
  const code=await ownCode(),name=ownName('At once gone');
  await ownEvent(request,code,name,'Girl Cubs','timed');
  const person=ownName('At once first'),{page,token}=await openPhone(person);
  await writeCheckIn(request,token,code,[2942]);
  const card=page.getByRole('article',{name:`${name} · Girl Cubs`,exact:true});
  await expect(card).toBeVisible();
  await page.getByRole('button',{name:`${person}: Log out`,exact:true}).click();
  await page.getByRole('menuitem',{name:'Log out',exact:true}).click();
  await expect(page.getByLabel('Full name',{exact:true})).toBeVisible();
  await page.route(racesListStream,()=>{});
  await join(page,ownName('At once second'),{job:'Timer'});
  await expect(page.getByRole('status').filter({hasText:'Opening…'})).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('a race seen before opens at once with what it showed last, and the stream brings in what changed meanwhile',async({openPhone,request})=>{
  const code=await ownCode(),name=ownName('Race at once');
  await ownEvent(request,code,name,'Girl Cubs','timed');
  const {page,token}=await openPhone(ownName('Race at once Finish'),{job:'finish'});
  await writeCheckIn(request,token,code,[2951]);
  const runners=page.getByRole('list',{name:'Runners not yet placed'}).getByRole('button');
  await openRace(page,name);
  await expect(runners).toHaveText(['2951']);
  await backToRaces(page);
  // The race's stream is held, as a slow link holds it: the race still opens with its runner, under no Opening line.
  let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/live/races/*',async route=>{await held;await route.continue();});
  await openRace(page,name);
  await expect(runners).toHaveText(['2951']);
  await expect(page.getByRole('status').filter({hasText:'Opening…'})).toHaveCount(0);
  // Another phone checked a runner in meanwhile: it shows once the stream answers.
  await writeCheckIn(request,token,code,[2951,2952]);
  release();
  await expect(runners).toHaveText(['2951','2952']);
  expect(await lookProblems(page)).toEqual([]);
});

test('opening the app starts the races stream beside the home read, not after it, and the stream is opened once',async({openPhone,request})=>{
  const code=await ownCode(),name=ownName('Stream beside home');
  await ownEvent(request,code,name,'Girl Cubs','timed');
  const {page,token}=await openPhone(ownName('Stream beside home lead'),{lead:true});
  await writeCheckIn(request,token,code,[2961]);
  const card=page.getByRole('article',{name:`${name} · Girl Cubs`,exact:true});
  await expect(card).toBeVisible();
  let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/home*',async route=>{await held;await route.continue();});
  let streams=0;
  page.on('request',request=>{if(racesListStream(request.url())) streams++;});
  const sent=page.waitForRequest(request=>racesListStream(request.url()),{timeout:3000});
  await page.clock.install();
  await page.reload();
  // The stream's request is out while home is still held.
  await sent;
  release();
  await expect(card).toBeVisible();
  await expect(page.locator('.rz-refresh')).toHaveText(/Updated at \d/);
  // Past the time an untaken stream is kept (8 s): the stream taken stays open, with no lost-connection note and no second stream.
  await page.clock.runFor(9000);
  await expect(page.getByText('Connection lost - trying again',{exact:true})).toHaveCount(0);
  expect(streams).toBe(1);
});

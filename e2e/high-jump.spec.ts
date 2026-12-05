import pg from 'pg';
import {expect,jobBand,join,lookProblems,ownName,ownWristbands,press,signInThroughApi,test,type Page} from './fixtures.js';
// Intent: High Jump is recorded bar by bar (the captain's answer to question 2): a recorder sets the bar, marks each try Cleared or Failed,
// the app puts a child out after 2 fails in a row and raises the bar once everyone still in has cleared it. The best cleared height counts.
const eventTitle='High Jump · Boy Scouts';
/** The shared day has one Boy Scouts High Jump (J11) for every project's run: each starts it afresh. A route would never clear a bar, so setup goes to the database. */
async function freshBar() {
  const db=new pg.Client({connectionString:process.env.E2E_TEST_DATABASE_URL});await db.connect();
  try {await db.query("DELETE FROM high_jump_bars WHERE event_id IN (SELECT id FROM events WHERE code='J11')");await db.query("DELETE FROM high_jump_tries WHERE event_id IN (SELECT id FROM events WHERE code='J11')");}
  finally {await db.end();}
}
const child=(page:Page,wristband:number)=>page.getByRole('listitem',{name:new RegExp(`^${wristband}: `)});
const mark=(page:Page,wristband:number,cleared:boolean,bar:number)=>press(page.getByRole('button',{name:`${wristband} ${cleared?'cleared':'failed'} ${bar} cm`,exact:true}));
async function newChild(page:Page,wristband:number,cleared:boolean,bar:number) {
  await page.getByLabel('Wristband number',{exact:true}).fill(String(wristband));
  await press(page.getByRole('button',{name:`${cleared?'Cleared':'Failed'} ${bar} cm`,exact:true}));
  await expect(child(page,wristband)).toBeVisible();
}
test('a recorder runs a High Jump bar by bar: set the bar, mark tries, a child is out after 2 fails in a row, the bar goes up when everyone in has cleared it',async({page,context},info)=>{
  await freshBar();
  const number=await ownWristbands('Boy Scouts',3),[a,b,c]=[number(1),number(2),number(3)];
  await page.goto('/');
  await press(page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await join(page,ownName('High jump recorder'));
  await press(page.getByRole('button',{name:`Record ${eventTitle}`,exact:true}));
  await expect(page.getByRole('heading',{level:1,name:eventTitle})).toBeVisible();
  // No bar yet: only the starting height is asked for.
  await expect(page.getByLabel('Wristband number',{exact:true})).toHaveCount(0);
  await page.getByLabel('Starting bar (cm)',{exact:true}).fill('110');
  await press(page.getByRole('button',{name:'Set the bar',exact:true}));
  await expect(page.getByText('Bar 110 cm')).toBeVisible();
  // Each child's first try is typed with their number; the three clear 110.
  for(const wristband of [a,b,c]) await newChild(page,wristband,true,110);
  await expect(child(page,a)).toHaveAccessibleName(`${a}: Cleared 110 cm`);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('high-jump-all-cleared.png')});
  await press(page.getByRole('button',{name:'Raise the bar to 115 cm',exact:true}));
  await expect(page.getByText('Bar 115 cm')).toBeVisible();
  await expect(child(page,a)).toHaveAccessibleName(`${a}: Next at 115 cm`);
  // The bar does not go up while anyone in is still to jump: Raise is not offered.
  await expect(page.getByRole('button',{name:/^Raise the bar/})).toHaveCount(0);
  await mark(page,a,true,115);
  await mark(page,b,false,115);
  await expect(child(page,b)).toHaveAccessibleName(`${b}: One more try at 115 cm`);
  await mark(page,b,false,115);
  // Two fails in a row: out with the best height cleared, no marks offered, and the order follows the best height.
  await expect(child(page,b)).toHaveAccessibleName(`${b}: Out · best 110 cm`);
  await expect(page.getByRole('button',{name:`${b} cleared 115 cm`})).toHaveCount(0);
  await mark(page,c,false,115);
  // A wrong tap is taken back.
  await press(page.getByRole('button',{name:`Take back ${c}'s last try`,exact:true}));
  await expect(child(page,c)).toHaveAccessibleName(`${c}: Next at 115 cm`);
  await mark(page,c,true,115);
  await press(page.getByRole('button',{name:'Raise the bar to 120 cm',exact:true}));
  await mark(page,a,false,120);
  await mark(page,a,false,120);
  await mark(page,c,true,120);
  await expect.poll(()=>page.getByRole('list',{name:'Children on the bar'}).getByRole('listitem').evaluateAll(rows=>rows.map(row=>row.getAttribute('aria-label')))).toEqual([`${c}: Cleared 120 cm`,`${a}: Out · best 115 cm`,`${b}: Out · best 110 cm`]);
  expect(await lookProblems(page)).toEqual([]);
  await page.screenshot({path:info.outputPath('high-jump-ladder.png')});
  // Another phone of the same recorder sees the same bar and marks without a reload.
  const other=await context.newPage();
  await other.goto(`/jumping/J11`);
  await expect(other.getByText('Bar 120 cm')).toBeVisible();
  await press(page.getByRole('button',{name:'Raise the bar to 125 cm',exact:true}));
  await mark(page,c,false,125);
  await expect(other.getByText('Bar 125 cm')).toBeVisible();
  await expect(child(other,c)).toHaveAccessibleName(`${c}: One more try at 125 cm`);
});
test('a wristband from another section is warned about with Fix number and Keep, and Keep records it',async({page})=>{
  await freshBar();
  const girl=(await ownWristbands('Girl Scouts',1))(1);
  await page.goto('/');
  await press(page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await join(page,ownName('High jump warning'));
  await press(page.getByRole('button',{name:`Record ${eventTitle}`,exact:true}));
  await page.getByLabel('Starting bar (cm)',{exact:true}).fill('100');
  await press(page.getByRole('button',{name:'Set the bar',exact:true}));
  await page.getByLabel('Wristband number',{exact:true}).fill(String(girl));
  await press(page.getByRole('button',{name:'Cleared 100 cm',exact:true}));
  await expect(page.getByRole('alert')).toContainText(`${girl} is not a Boy Scouts number`);
  expect(await lookProblems(page)).toEqual([]);
  await press(page.getByRole('button',{name:'Fix number',exact:true}));
  await expect(child(page,girl)).toHaveCount(0);
  await press(page.getByRole('button',{name:'Cleared 100 cm',exact:true}));
  await press(page.getByRole('button',{name:'Keep',exact:true}));
  await expect(child(page,girl)).toHaveAccessibleName(`${girl}: Cleared 100 cm`);
});
test("a lead changes a High Jump try: a wrong fail becomes a clear, with a comment, and the child is in again",async({request,openPhone},info)=>{
  await freshBar();
  const number=await ownWristbands('Boy Scouts',1),a=number(1),headers=(token:string)=>({authorization:`Bearer ${token}`});
  const recorder=await signInThroughApi(request,ownName('High jump fixer recorder'));
  const post=async(path:string,data:object)=>expect((await request.post(`/api/jumping/J11/high-jump/${path}`,{headers:headers(recorder),data})).ok()).toBe(true);
  await post('bar',{height:105});await post('mark',{wristband:a,cleared:false});await post('mark',{wristband:a,cleared:false});
  const lead=await openPhone(ownName('High jump fixer'),{lead:true});
  await press(jobBand(lead.page,'Zone lead'));
  await press(lead.page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await lead.page.goto('/jumping/J11');
  await expect(child(lead.page,a)).toHaveAccessibleName(`${a}: Out · no height cleared`);
  await press(lead.page.getByRole('button',{name:`Change ${a}'s tries`,exact:true}));
  const sheet=lead.page.getByRole('dialog');
  await press(sheet.getByRole('button',{name:'Make try 2 at 105 cm cleared',exact:true}));
  const save=sheet.getByRole('button',{name:'Save',exact:true});
  await expect(save).toBeDisabled();
  await sheet.getByLabel('Comment').fill('Second try was a clear');
  expect(await lookProblems(lead.page)).toEqual([]);
  await lead.page.screenshot({path:info.outputPath('high-jump-change.png')});
  await press(save);
  await expect(child(lead.page,a)).toHaveAccessibleName(`${a}: Cleared 105 cm`);
});

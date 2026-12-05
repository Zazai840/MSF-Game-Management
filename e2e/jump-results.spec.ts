import {expect,jobBand,lookProblems,openLeadsBarTab,ownName,ownWristbands,press,signInThroughApi,test} from './fixtures.js';
// Intent: a lead checks a jumping event's results, settles the tie that touches a medal place, confirms the medals and marks them Added, and a second lead sees it.
// Every spec shares one test day, so each project works its own Long Jump event, and each pass (--repeat-each) beats the last pass's best so its tie is always for 1st.
const events={iPhone:['J5','Boy Beavers'],Android:['J6','Girl Beavers'],desktop:['J7','Boy Cubs']} as const;
test('a lead settles a tie for 1st, confirms the medals and marks them Added; another lead sees the Day export line and the mark',async({request,openPhone},info)=>{
  const [code,section]=events[info.project.name as keyof typeof events],title=`Long Jump · ${section}`;
  const band=await ownWristbands(section,2),best=400+10*info.repeatEachIndex,a=band(1),b=band(2);
  const lead=await openPhone(ownName('Lead settles'),{lead:true}),second=await openPhone(ownName('Second lead'),{lead:true});
  const headers=(token:string)=>({authorization:`Bearer ${token}`});
  // A pass that ran before left its medals confirmed: reopen them so this pass starts with the tie to settle.
  const before=await (await request.get(`/api/lead/jumping/events/${code}/results`,{headers:headers(lead.token)})).json();
  if(before.results.completed) expect((await request.post(`/api/lead/jumping/events/${code}/reopen-medals`,{headers:headers(lead.token),data:{comment:'Next pass'}})).ok()).toBe(true);
  const recorder=await signInThroughApi(request,ownName('Recorder results'));
  for(const wristband of [a,b]) expect((await request.post(`/api/jumping/${code}/tries`,{headers:headers(recorder),data:{wristband,try:1,value:best}})).ok()).toBe(true);
  await press(jobBand(lead.page,'Zone lead'));
  await press(lead.page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await openLeadsBarTab(lead.page,'Results');
  const card=lead.page.getByRole('region',{name:'Action required'}).getByRole('button').filter({hasText:title});
  await expect(card).toContainText('1 tie to settle');
  expect(await lookProblems(lead.page)).toEqual([]);
  await lead.page.screenshot({path:info.outputPath('jump-results-list.png')});
  await press(card);
  await expect(lead.page.getByRole('heading',{level:1,name:title})).toBeVisible();
  const tie=lead.page.getByRole('region',{name:'Tie for 1st'});
  await expect(tie).toContainText(`${a}, ${b} both reached ${best} cm`);
  // Confirming waits for the tie.
  await expect(lead.page.getByRole('button',{name:'Confirm the medals',exact:true})).toHaveAttribute('aria-disabled','true');
  expect(await lookProblems(lead.page)).toEqual([]);
  await lead.page.screenshot({path:info.outputPath('jump-results-tie.png')});
  // Drag-free: the arrow keys on a handle move its row, so the second child takes 1st.
  await tie.getByRole('button',{name:`Move ${b}`}).focus();await lead.page.keyboard.press('ArrowUp');
  await tie.getByLabel('Comment',{exact:true}).fill('Jump-off');
  await press(tie.getByRole('button',{name:'Save tie',exact:true}));
  await expect(tie).toHaveCount(0);
  const places=lead.page.getByRole('list',{name:'Places',exact:true});
  await expect(places.getByRole('listitem').filter({has:lead.page.locator('.rz-lead-row__num',{hasText:new RegExp(`^${b}$`)})})).toContainText('1st');
  await expect(lead.page.locator('.rz-export-line').filter({hasText:'Medals would be'})).toContainText(`1st ${b} · 2nd ${a}`);
  await press(lead.page.getByRole('button',{name:'Confirm the medals',exact:true}));
  await expect(lead.page.locator('.rz-export-line').filter({hasText:'Day export'})).toContainText(`1st ${b} · 2nd ${a}`);
  await press(lead.page.getByRole('button',{name:'Mark as added',exact:true}));
  await expect(lead.page.getByText(/^Added by/)).toBeVisible();
  expect(await lookProblems(lead.page)).toEqual([]);
  await lead.page.screenshot({path:info.outputPath('jump-results-confirmed.png')});
  // Another lead's phone shows the same medals and mark, and the event under Added.
  await press(jobBand(second.page,'Zone lead'));
  await press(second.page.getByRole('radiogroup',{name:'Which zone?',exact:true}).getByRole('radio',{name:/^Jumping/}));
  await openLeadsBarTab(second.page,'Results');
  await expect(second.page.getByRole('region',{name:'Added'}).getByRole('button').filter({hasText:title})).toContainText(`1st ${b} · 2nd ${a}`);
});

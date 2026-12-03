import {back,expect,lookProblems,openLeadsBarTab,ownCode,ownEvent,ownName,ownWristbands,press,recordRace,resultsCard,test,type Page} from './fixtures.js';
/**
 * The scoring team's Added mark (plan piece 5): a lead marks an event's confirmed medals Added on Results; another
 * lead's phone shows who added them on the event, and the Results list moves the event from To add to Added, within a poll; Take off Added mark reverses it.
 */
const owner=()=>process.env.E2E_OWNER_TOKEN!;
const under=(page:Page,heading:string)=>page.locator('section',{has:page.getByRole('heading',{name:heading,exact:true})});
test('one lead marks confirmed medals Added and another lead\'s Results shows who added them until Take off Added mark',async({request,openPhone},info)=>{
  const name=ownName('Added mark'),code=await ownCode(),w=await ownWristbands('Girl Cubs',2);
  await ownEvent(request,code,name,'Girl Cubs','timed');
  await recordRace(request,owner(),code,[w(1),w(2)],[1100,1200]);
  const confirmed=await request.post(`/api/lead/events/${code}/complete-stage`,{headers:{authorization:`Bearer ${owner()}`},data:{stage:'event'}});
  expect(confirmed.ok()).toBe(true);
  const first=(await openPhone(ownName('Added first'),{lead:true})).page,second=(await openPhone(ownName('Added second'),{lead:true})).page;
  for(const page of [first,second]) {await openLeadsBarTab(page,'Results');await press(resultsCard(page,code));}
  const mark=first.getByRole('button',{name:'Mark as added',exact:true});
  await expect(second.getByRole('button',{name:'Mark as added',exact:true})).toBeVisible();
  expect(await lookProblems(first)).toEqual([]);
  await first.screenshot({path:info.outputPath('added-before.png'),fullPage:true});
  await press(mark);
  await expect(first.getByRole('button',{name:'Take off Added mark',exact:true})).toBeVisible();
  // The second phone reads it on its next poll, without touching anything.
  await expect(second.getByRole('button',{name:'Take off Added mark',exact:true})).toBeVisible({timeout:15000});
  await expect(second.locator('.rz-export-line',{hasText:/^Added by Added first/})).toBeVisible();
  expect(await lookProblems(second)).toEqual([]);
  await second.screenshot({path:info.outputPath('added-after.png'),fullPage:true});
  // Back on the Results list the event sits under Added, not To add.
  await back(second,'Results');
  await expect(under(second,'Added').filter({hasText:name})).toHaveCount(1);
  await expect(under(second,'To add').filter({hasText:name})).toHaveCount(0);
  await press(resultsCard(second,code));
  await press(second.getByRole('button',{name:'Take off Added mark',exact:true}));
  await expect(first.getByRole('button',{name:'Mark as added',exact:true})).toBeVisible({timeout:15000});
  // Marked, then the medals are reopened and confirmed again unchanged: the event reads Changed since added, under To add.
  const lead={headers:{authorization:`Bearer ${owner()}`}};
  await press(first.getByRole('button',{name:'Mark as added',exact:true}));
  await expect(first.getByRole('button',{name:'Take off Added mark',exact:true})).toBeVisible();
  expect((await request.post(`/api/lead/events/${code}/reopen-stage`,{...lead,data:{stage:'event',comment:'Look again'}})).ok()).toBe(true);
  expect((await request.post(`/api/lead/events/${code}/complete-stage`,{...lead,data:{stage:'event'}})).ok()).toBe(true);
  await expect(first.getByText('Changed since added',{exact:true})).toBeVisible({timeout:15000});
  await expect(first.getByRole('button',{name:'Mark as added',exact:true})).toBeVisible();
  expect(await lookProblems(first)).toEqual([]);
  await first.screenshot({path:info.outputPath('added-changed.png'),fullPage:true});
  await back(first,'Results');
  await expect(under(first,'To add').filter({hasText:name})).toHaveCount(1);
  await expect(under(first,'Added').filter({hasText:name})).toHaveCount(0);
});

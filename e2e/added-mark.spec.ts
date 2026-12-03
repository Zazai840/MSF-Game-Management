import {expect,lookProblems,openLeadsBarTab,ownCode,ownEvent,ownName,ownWristbands,press,recordRace,resultsCard,test} from './fixtures.js';
/**
 * The scoring team's Added mark (plan piece 5): a lead marks an event's confirmed medals Added on Results; another
 * lead's phone shows the tag on the event and on its Results card within a poll, and Not added takes it off.
 */
const owner=()=>process.env.E2E_OWNER_TOKEN!;
test('one lead marks confirmed medals Added and another lead\'s Results shows the tag until Not added',async({request,openPhone},info)=>{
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
  await expect(first.getByRole('button',{name:'Not added',exact:true})).toBeVisible();
  // The second phone reads it on its next poll, without touching anything.
  await expect(second.getByRole('button',{name:'Not added',exact:true})).toBeVisible({timeout:15000});
  await expect(second.locator('.rz-added .rz-tag',{hasText:'Added'})).toBeVisible();
  expect(await lookProblems(second)).toEqual([]);
  await second.screenshot({path:info.outputPath('added-after.png'),fullPage:true});
  await press(second.getByRole('button',{name:'Not added',exact:true}));
  await expect(first.getByRole('button',{name:'Mark as added',exact:true})).toBeVisible({timeout:15000});
});

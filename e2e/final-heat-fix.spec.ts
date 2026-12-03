import {eventTab,expect,expectToast,lookProblems,makeFinal,openLeadsBarTab,ownCode,ownEvent,ownName,ownWristbands,press,recordRace,resultsCard,test} from './fixtures.js';
/** Plan piece 1: a heat fix that moves the fastest 6 reaches the made final, until its finishing order is recorded. */
test('a disqualification in a heat shows on the Final tab who leaves and joins; Update the line-up brings the line-up in step and writes an audit note',async({openPhone},info)=>{
  const code=await ownCode(),name=ownName('Heat fix'),n=await ownWristbands('Boy Cubs',7);
  await ownEvent((await openPhone(ownName('Heat fix setup'),{lead:true})).page.request,code,name,'Boy Cubs');
  const lead=await openPhone(ownName('Heat fix lead'),{lead:true}),{page,token}=lead;
  const heat=await recordRace(page.request,token,code,[1,2,3,4,5,6,7].map(n),[900,1000,1100,1200,1300,1400,1500]);
  await makeFinal(page,name,'Boy Cubs');
  await openLeadsBarTab(page,'Results');await press(resultsCard(page,code));await eventTab(page,'Final');
  const callout=page.getByRole('status').filter({hasText:'A heat fix changed the line-up.'});
  await expect(callout).toHaveCount(0);
  const second=heat.parts.runners.value!.find(runner=>'wristband' in runner && runner.wristband===n(2))!;
  expect((await page.request.post(`/api/lead/races/${heat.id}/runners/${second.id}/disqualify`,{headers:{authorization:`Bearer ${token}`},data:{reason:'Out of lane',comment:''}})).ok()).toBe(true);
  await expect(callout).toContainText(`${n(2)} leaves the line-up; ${n(7)} joins`,{timeout:8000});
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('callout.png'),fullPage:true});
  await press(callout.getByRole('button',{name:'Update the line-up',exact:true}));
  await expectToast(page,'Line-up updated');
  await expect(callout).toHaveCount(0);
  await page.getByText('Line-up, fastest first',{exact:true}).click();
  const rows=page.getByRole('list',{name:'Line-up, fastest first'}).getByRole('listitem');
  await expect(rows).toHaveText([1,3,4,5,6,7].map((band,index)=>new RegExp(`${['1st','2nd','3rd','4th','5th','6th'][index]} fastest · ${n(band)}`)));
  await page.screenshot({path:info.outputPath('updated.png'),fullPage:true});
  await eventTab(page,'Notes');
  await expect(page.getByRole('list',{name:'Audit notes'})).toContainText(`updated the Final's line-up after a heat fix: ${n(2)} leaves the line-up; ${n(7)} joins`);
});

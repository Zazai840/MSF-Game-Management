import {expect,flowRace,lookProblems,ownCode,ownEvent,ownName,racesListStream,test} from './fixtures.js';

// The skeleton plan: Races opens as one skeleton, hidden for 300 ms, whose first card lands where the real first card does.
test('Races opens as a skeleton that waits 300 ms, has no spinner, and leaves the first card where it was',async({openPhone,request})=>{
  const code=await ownCode(),name=ownName('Skeleton');
  await ownEvent(request,code,name,'Girl Cubs','timed');
  const {page,token}=await openPhone(ownName('Skeleton volunteer'));
  await flowRace(request,token,code);
  let release!:()=>void;const held=new Promise<void>(resolve=>release=resolve);
  await page.route(url=>racesListStream(url),async route=>{await held;await route.continue();});
  await page.reload();
  const skeleton=page.locator('.rz-skeleton');
  await expect(skeleton.locator('.rz-racecard')).toHaveCount(3);
  // The Races skeleton carries on the app-start wait, so its delay is what is left of 300 ms, never more.
  const delay=await skeleton.evaluate(element=>parseFloat(element.style.animationDelay));
  expect(delay).toBeLessThanOrEqual(300);
  await expect(skeleton).toHaveCSS('opacity','1');
  await expect(page.locator('.rz-spinner')).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  const before=(await skeleton.locator('.rz-racecard').first().boundingBox())!;
  release();
  await expect(skeleton).toHaveCount(0);
  const first=page.locator('.rz-racecard').first();
  await expect(first).toBeVisible();
  expect((await first.boundingBox())!.y).toBe(before.y);
});

test('reduced motion keeps the skeleton and stops its pulse',async({openPhone})=>{
  const {page}=await openPhone(ownName('Skeleton still'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(url=>racesListStream(url),()=>{});
  await page.reload();
  await expect(page.locator('.rz-skeleton .rz-skeleton__bar').first()).toHaveCSS('animation-name','none');
});

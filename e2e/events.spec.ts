import {ownName,ownCode,ownEvent,ownWristbands,recordRace,openLeadsBarTab,becomeLead,expect,expectToast,join,lookProblems,press,test,back,type Page} from './fixtures.js';
const headers=()=>({authorization:`Bearer ${process.env.E2E_OWNER_TOKEN}`});
/** An event's row on Events, found by the code that starts its second line. */
const row=(page:Page,code:string)=>page.getByRole('list',{name:'Events'}).getByRole('button',{name:new RegExp(` ${code} · `)});
const heading=(page:Page,name:string)=>page.getByRole('banner').getByRole('heading',{level:1,name,exact:true});
const docked=(page:Page)=>page.getByRole('contentinfo');

test('a lead opens Events from Day setup, renames an event on its own screen and switches it off and on, each with its toast',async({page},info)=>{
  const code=await ownCode(),name=ownName('Events sprint'),renamed=ownName('Events dash');
  await ownEvent(page.request,code,name,'Girl Cubs','timed','hurdles');
  await page.goto('/');
  await join(page,ownName('Events lead'),{job:'Start line'});
  // The owner password in the job sheet makes the phone a lead. A wrong code's refusal is shown in look.spec and proved in
  // the API tests: the server slows wrong codes from one address, which every e2e phone shares.
  await becomeLead(page,'e2e-owner-fixture');
  await openLeadsBarTab(page,'Day setup');
  // The Events row names only how many events there are: there is no list to confirm.
  await expect(page.getByRole('button',{name:/^Events \d+ events$/})).toBeVisible();
  await press(page.getByRole('button',{name:/^Events \d+ events$/}));
  await expect(page).toHaveURL(/\/day\/events$/);
  await expect(heading(page,'Events')).toBeVisible();
  await expect(page.getByText(/confirm/i)).toHaveCount(0);

  // A row per event: its title as on Races ("60m · Girl Cubs"), then its code and Races or Hurdles; its format is the chip under it.
  const event=row(page,code),sheet=page.getByRole('dialog',{name:`${name} · Girl Cubs`,exact:true});
  await expect(event.getByText(`${name} · Girl Cubs`,{exact:true})).toBeVisible();
  await expect(event.getByText(`${code} · Hurdles`,{exact:true})).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByText(/Updated at \d\d:\d\d:\d\d/)).toBeVisible();
  // Add an event stays at the end of the list.
  expect(await page.getByRole('main').getByRole('button').last().textContent()).toBe('Add an event');
  await event.scrollIntoViewIfNeeded();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('events.png')});

  // A tap opens a sheet named after the event with Rename and Switch off; the phone's Back closes it and stays on Events.
  await press(event);
  await expect(sheet.getByRole('button',{name:'Rename',exact:true})).toBeVisible();
  await expect(sheet.getByRole('button',{name:'Switch off',exact:true})).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('event-sheet.png')});
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(/\/day\/events$/);await expect(heading(page,'Events')).toBeVisible();

  // Rename opens its own screen with a docked Save, then goes back to Events with the sheet closed.
  await press(event);await press(sheet.getByRole('button',{name:'Rename',exact:true}));
  await expect(page).toHaveURL(new RegExp(`/day/events/${code}/rename$`));
  await expect(heading(page,`Rename ${code}`)).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button',{name:'Back to Events',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:`New name for ${code}?`,exact:true})).toBeVisible();
  await expect(page.getByText('Races, Results and the Day export show the new name.',{exact:true})).toBeVisible();
  const field=page.getByLabel('Event name',{exact:true});
  await expect(field).toHaveValue(name);await expect(field).not.toBeFocused();
  await expect(docked(page)).toContainText('Change the name to save.');
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('rename.png'),fullPage:true});
  await field.fill(renamed);
  await expect(docked(page)).not.toContainText('Change the name to save.');
  await press(docked(page).getByRole('button',{name:'Save name',exact:true}));
  await expectToast(page,`Name saved · ${code}`);
  await expect(page).toHaveURL(/\/day\/events$/);
  await expect(heading(page,'Events')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(event.getByText(`${renamed} · Girl Cubs`,{exact:true})).toBeVisible();

  // Switch off and on save at once and close the sheet; the row says "Switched off".
  const renamedSheet=page.getByRole('dialog',{name:`${renamed} · Girl Cubs`,exact:true});
  await press(event);await press(renamedSheet.getByRole('button',{name:'Switch off',exact:true}));
  await expectToast(page,`${code} switched off`);
  await expect(renamedSheet).toHaveCount(0);
  await expect(event.getByText(`${code} · Hurdles · Switched off`,{exact:true})).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('switched-off.png')});
  await press(event);
  await expect(renamedSheet.getByRole('button',{name:'Switch off',exact:true})).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  await press(renamedSheet.getByRole('button',{name:'Switch on',exact:true}));
  await expectToast(page,`${code} switched on`);
  await expect(renamedSheet).toHaveCount(0);
  await expect(event).not.toContainText('Switched off');
  // A reload stays on Events.
  await page.reload();await expect(heading(page,'Events')).toBeVisible();
  await back(page,'Day setup');
  await expect(heading(page,'Day setup')).toBeVisible();
});

test('a lead adds an event on its own screen: the docked Add event says what is missing, then the new event has its row',async({page},info)=>{
  const code=await ownCode(),name=ownName('Added sprint');
  await page.addInitScript(token=>localStorage.setItem('msf:token',token),process.env.E2E_OWNER_TOKEN!);
  await page.goto('/day/events');
  await expect(heading(page,'Events')).toBeVisible();
  await press(page.getByRole('button',{name:'Add an event',exact:true}));
  await expect(page).toHaveURL(/\/day\/events\/new$/);
  await expect(heading(page,'Add an event')).toBeVisible();
  await expect(page.getByRole('banner').getByRole('button',{name:'Back to Events',exact:true})).toBeVisible();
  const add=docked(page).getByRole('button',{name:'Add event',exact:true});
  await expect(docked(page)).toContainText('Type the event code first.');
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('add-an-event.png'),fullPage:true});
  await page.getByLabel('Event code',{exact:true}).fill(code);
  await expect(docked(page)).toContainText('Type the event name first.');
  await page.getByLabel('Event name',{exact:true}).fill(name);
  await expect(docked(page)).toContainText('Choose the section first.');
  await press(page.getByRole('group',{name:'Section'}).getByRole('button',{name:'Boy Scouts',exact:true}));
  await expect(docked(page)).toContainText('Choose Races or Hurdles first.');
  await press(page.getByRole('group',{name:'Races or Hurdles'}).getByRole('button',{name:'Races',exact:true}));
  await expect(docked(page)).toContainText('Choose the format first.');
  await press(page.getByRole('group',{name:'Format'}).getByRole('button',{name:'Heats then final',exact:true}));
  await expect(page.getByRole('group',{name:'Format'}).getByRole('button',{name:'Heats then final',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(docked(page).getByText(/first\.$/)).toHaveCount(0);
  expect(await lookProblems(page)).toEqual([]);
  await press(add);
  await expectToast(page,`Event added · ${code}`);
  await expect(page).toHaveURL(/\/day\/events$/);
  const event=row(page,code);
  await expect(event.getByText(`${name} · Boy Scouts`,{exact:true})).toBeVisible();
  await expect(event.getByText(`${code} · Races`,{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:`Heats then final · ${name} · Boy Scouts`,exact:true})).toBeVisible();

  // A code already in the programme is refused on the Add an event screen, which keeps what was typed.
  await press(page.getByRole('button',{name:'Add an event',exact:true}));
  await page.getByLabel('Event code',{exact:true}).fill(code);
  await page.getByLabel('Event name',{exact:true}).fill(name);
  await press(page.getByRole('button',{name:'Boy Scouts',exact:true}));
  await press(page.getByRole('group',{name:'Races or Hurdles'}).getByRole('button',{name:'Races',exact:true}));
  await press(page.getByRole('button',{name:'Timed',exact:true}));
  await press(add);
  await expect(page.getByRole('alert')).toHaveText(`Not saved - try again. An event already uses ${code}`);
  await expect(heading(page,'Add an event')).toBeVisible();
  await expect(page.getByLabel('Event code',{exact:true})).toHaveValue(code);
  expect(await lookProblems(page)).toEqual([]);
});

test('a lead switches an event between Heats then final and Timed in two taps: its chip, then the confirm sheet; once the final is made the chip is locked',async({page},info)=>{
  const code=await ownCode(),locked=await ownCode(),name=ownName('Format sprint'),lockedName=ownName('Format final');
  const title=`${name} · Girl Cubs`,child=await ownWristbands('Girl Cubs',4),token=process.env.E2E_OWNER_TOKEN!;
  await ownEvent(page.request,code,name);await ownEvent(page.request,locked,lockedName);
  await recordRace(page.request,token,code,[child(1),child(2)],[950,1000]);
  await recordRace(page.request,token,locked,[child(3),child(4)],[960,990]);
  expect((await page.request.post('/api/races',{headers:headers(),data:{eventCode:locked,kind:'final'}})).ok()).toBe(true);
  await page.addInitScript(value=>localStorage.setItem('msf:token',value),token);
  await page.goto('/day/events');

  // Tap 1: the format chip under the event's name. The row itself keeps opening Rename and Switch off.
  const chip=(format:string)=>page.getByRole('button',{name:`${format} · ${title}`,exact:true}),sheet=page.getByRole('dialog',{name:title,exact:true});
  await expect(row(page,code).getByText(`${code} · Races`,{exact:true})).toBeVisible();
  await press(chip('Heats then final'));
  await expect(sheet.getByText('Heat 1 keeps its times.',{exact:true})).toBeVisible();
  await expect(sheet.getByRole('list',{name:'Now'}).getByRole('listitem')).toHaveText(['Heats','Final','Final\'s top 3']);
  await expect(sheet.getByRole('list',{name:'After'}).getByRole('listitem')).toHaveText(['Heats','3 fastest times']);
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('format-confirm.png')});
  // Tap 2: the switch, with its toast; the chip then names the new format.
  await press(sheet.getByRole('button',{name:'Switch to Timed',exact:true}));
  await expectToast(page,`${title} is now Timed`);
  await expect(sheet).toHaveCount(0);
  await expect(chip('Timed')).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('format-switched.png')});
  // Back again, or Cancel to leave it.
  await press(chip('Timed'));
  await press(sheet.getByRole('button',{name:'Cancel',exact:true}));
  await expect(sheet).toHaveCount(0);await expect(chip('Timed')).toBeVisible();
  await press(chip('Timed'));await press(sheet.getByRole('button',{name:'Switch to Heats then final',exact:true}));
  await expectToast(page,`${title} is now Heats then final`);

  // With its final made, the chip shows a lock and its sheet sends the lead to Results.
  const lockedSheet=page.getByRole('dialog',{name:'The final is made',exact:true});
  await press(page.getByRole('button',{name:`Heats then final · ${lockedName} · Girl Cubs`,exact:true}));
  await expect(lockedSheet.getByText('Reopen the heats in Results to change it.',{exact:true})).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('format-locked.png')});
  await press(lockedSheet.getByRole('button',{name:'Open Results',exact:true}));
  await expect(page).toHaveURL(new RegExp(`/results/${locked}`));
});

// Confirming would switch every event of the shared test day, so the spec stops at Cancel; tests/event-format.test.ts proves the save.
test('Events offers one control to switch all events to Timed or back to Heats then final: it opens a confirm sheet that Cancel closes without saving',async({page},info)=>{
  const code=await ownCode(),name=ownName('All timed');
  await ownEvent(page.request,code,name);
  await page.addInitScript(value=>localStorage.setItem('msf:token',value),process.env.E2E_OWNER_TOKEN!);
  await page.goto('/day/events');
  const sheet=page.getByRole('dialog',{name:'Switch all events to Timed',exact:true});
  await press(page.getByRole('button',{name:'Switch all to Timed',exact:true}));
  await expect(sheet.getByText(/events will have no heats/)).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('format-all.png')});
  await press(sheet.getByRole('button',{name:'Cancel',exact:true}));
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button',{name:`Heats then final · ${name} · Girl Cubs`,exact:true})).toBeVisible();
  // The reverse is offered beside it (the shared day always holds timed events).
  const back=page.getByRole('dialog',{name:'Switch all events to Heats then final',exact:true});
  await press(page.getByRole('button',{name:'Switch all to Heats',exact:true}));
  await expect(back.getByText(/events will have heats then a final/)).toBeVisible();
  expect(await lookProblems(page)).toEqual([]);
  await press(back.getByRole('button',{name:'Cancel',exact:true}));
  await expect(back).toHaveCount(0);
});
test('a refused Switch off says Not saved in the event\'s sheet, which stays open',async({page},info)=>{
  const code=await ownCode(),name=ownName('Refused sprint');
  await ownEvent(page.request,code,name,'Girl Cubs','timed');
  await page.addInitScript(token=>localStorage.setItem('msf:token',token),process.env.E2E_OWNER_TOKEN!);
  await page.goto('/day/events');
  await page.route(`**/api/day/events/${code}/enabled`,route=>route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({message:'Event list changed'})}));
  const sheet=page.getByRole('dialog',{name:`${name} · Girl Cubs`,exact:true}),off=sheet.getByRole('button',{name:'Switch off',exact:true});
  await press(row(page,code));await press(off);
  await expect(sheet.getByRole('alert')).toHaveText('Not saved - try again. Event list changed');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(row(page,code)).not.toContainText('Switched off');
  expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('not-saved.png')});
  // A sheet opened again starts without the refusal.
  await press(sheet.getByLabel('Close',{exact:true}));await press(row(page,code));
  await expect(off).toBeVisible();await expect(page.getByRole('alert')).toHaveCount(0);
  // The next save that gets through closes the sheet.
  await page.unroute(`**/api/day/events/${code}/enabled`);
  await press(off);
  await expectToast(page,`${code} switched off`);
  await expect(sheet).toHaveCount(0);await expect(page.getByRole('alert')).toHaveCount(0);
  expect((await(await page.request.get('/api/day',{headers:headers()})).json()).events.find((event:{code:string})=>event.code===code).enabled).toBe(false);
});

import {back,confirmTheMedals,medalPlaces,expectToast,eventTab,ownCode,ownName,ownWristbands,flowRace,backToRaces,chipTexts,makeFinal,lookProblems,recordRace,openLeadsBarTab,becomeLead,expect,join,test,live,openRace,ownEvent,deleteCurrentRace,press,pullToRefresh,type Page,flowPost,resultsCard,saveFinal} from './fixtures.js';
async function signInAs(page:Page,name:string,lead=false) {
 await page.goto('/');await join(page,name,{job:'Start line'});
 if(lead) {await becomeLead(page);}
}
const attendance=(page:Page)=>page.getByRole('list',{name:'Who is here'}).getByRole('listitem');
const mark=(page:Page,wristband:number,which:'Here'|'Absent')=>page.getByRole('button',{name:`${wristband}: ${which}`,exact:true});
const here=(page:Page,wristband:number)=>mark(page,wristband,'Here');
/** A finalist's row as it reads: "1st fastest" then the wristband. */
const seed=(place:string,wristband:number)=>new RegExp(`${place} fastest\\s*${wristband}`);
/** Each finalist's lit mark, in line-up order: Here, Absent, or none (not marked). */
async function marks(page:Page) {
 return attendance(page).evaluateAll(rows=>rows.map(row=>row.querySelector('button[aria-pressed="true"]')?.textContent??'none'));
}
/** The check-sheet buttons on the event's tab showing. */
/** Opens the Heats tab's closed More, which holds Reopen heats and Results without a final. */
const openMore=(page:Page)=>press(page.locator('details:not([open]) > summary',{hasText:/^More$/}));
// Hidden ones too: Reopen heats and Results without a final are under the closed More.
const stageButtons=(page:Page)=>page.locator('main').getByRole('button',{name:/^(Confirm the medals|Results without a final|Reopen \w+)$/,includeHidden:true});
/** The rows of the Final tab's "Line-up, fastest first", opened. */
async function lineUp(page:Page) {
 const rows=page.getByRole('list',{name:'Line-up, fastest first'}).getByRole('listitem');
 if(!await rows.first().isVisible()) await page.getByText('Line-up, fastest first',{exact:true}).click();
 return rows;
}
const runnerButtons=(page:Page)=>page.getByRole('list',{name:'Runners not yet placed'}).getByRole('button');
/**
 * Heats recorded through the API (the race flow's heats have their own tests), the final made with "+ Final" on Races
 * when asked, then the lead opens the event's results.
 */
async function heatsToFinal(page:Page,code:string,name:string,heats:Array<[number[],number[]]>,lead:string,final=false) {
 await ownEvent(page.request,code,name,'Boy Cubs');
 const races=[];for(const [runners,times] of heats) races.push(await recordRace(page.request,process.env.E2E_OWNER_TOKEN!,code,runners,times));
 await signInAs(page,lead,true);if(final) await makeFinal(page,name,'Boy Cubs');await openLeadsBarTab(page,'Results');await press(resultsCard(page,code));
 return races;
}
test('a final in the race flow: Absent takes a runner off the finish line live, a lead\'s call-up appears live, and the final has no times',async({page,openPhone},info)=>{
 test.setTimeout(60000);
 const code=await ownCode(),name=ownName('Final here'),n=await ownWristbands('Boy Cubs',8);
 await heatsToFinal(page,code,name,[[[n(11),n(12),n(13),n(14),n(15),n(16)],[900,1000,1100,1200,1300,1400]],[[n(17),n(18)],[1150,1250]]],ownName('Final lead'),true);
 await eventTab(page,'Final');await expect(page.getByText("The final's order appears here once its finishing order is saved.",{exact:true})).toBeVisible();
 await expect(await lineUp(page)).toHaveText([`1st fastest · ${n(11)}`,`2nd fastest · ${n(12)}`,`3rd fastest · ${n(13)}`,`4th fastest · ${n(17)}`,`5th fastest · ${n(14)}`,`6th fastest · ${n(18)}`]);
 const sam=(await openPhone(ownName('Sam final'))).page,priya=(await openPhone(ownName('Priya final'),{job:'finish'})).page;
 await openRace(sam,name,'Boy Cubs','Final');await openRace(priya,name,'Boy Cubs','Final');
 // Heats are complete, so no phone offers another heat, on the race or on its card.
 await expect(sam.getByRole('button',{name:/^Add heat/})).toHaveCount(0);
 await sam.getByRole('button',{name:'Back to Races',exact:true}).click();
 const samCard=sam.getByRole('article',{name:`${name} · Boy Cubs`});
 await expect(samCard.getByRole('button',{name:/^Add heat/})).toHaveCount(0);
 // The card names the final apart from the heats, in the start line's words.
 await expect(samCard.locator('.rz-racecard__status')).toHaveText('The final: check who is here · Heats 1 and 2 done');
 await openRace(sam,name,'Boy Cubs','Final');
 // A final has two steps: who is here, and the finishing order.
 await expect(sam.getByRole('tablist',{name:'Final progress'}).getByRole('tab')).toHaveCount(2);
 await expect(sam.getByRole('heading',{level:2,name:'Who is here?'})).toBeVisible();
 await expect(attendance(sam)).toHaveText([seed('1st',n(11)),seed('2nd',n(12)),seed('3rd',n(13)),seed('4th',n(17)),seed('5th',n(14)),seed('6th',n(18))]);
 // Nobody is marked yet, so the finish line has nobody to place; each one marked Here joins it live.
 await expect(runnerButtons(priya)).toHaveCount(0);
 for(const number of [n(11),n(12),n(13),n(17),n(14),n(18)]) await here(sam,number).click();
 // The taps save one at a time, in order: the finish line's two seconds start once the last is saved.
 await expect(here(sam,n(18))).toHaveAttribute('aria-pressed','true');
 await expect(runnerButtons(priya)).toHaveCount(6,live);
 await mark(sam,n(12),'Absent').click();
 await expect(mark(sam,n(12),'Absent')).toHaveAttribute('aria-pressed','true');
 await expect(here(sam,n(12))).toHaveAttribute('aria-pressed','false');
 await expect(runnerButtons(priya).filter({hasText:String(n(12))})).toHaveCount(0,live);
 await expect(priya.locator('.rz-prompt__meta')).toContainText('5 runners',live);
 // The start line is offered the next-ranked runner too; here the lead calls up from the Final tab.
 await expect(sam.getByRole('button',{name:`Call up next fastest: ${n(15)} (7th)`,exact:true})).toBeVisible(live);
 // A lead's call-up for the absent seed appears live, Here at once: the finish line has them with no second tap.
 await pullToRefresh(page);await page.getByRole('button',{name:`Call up next fastest: ${n(15)} (7th)`,exact:true}).click();
 // The call-up saves at once: the toast, then the line-up names it and the seed it replaces stays Absent.
 await expectToast(page,`${n(15)} called up`);
 await expect(await lineUp(page)).toContainText([`2nd fastest · ${n(12)} · Absent · no final place`,`Called up from heat rank 7 · ${n(15)}`]);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-tab-call-up.png'),fullPage:true});
 await eventTab(page,'Notes');await expect(page.getByRole('list',{name:'Audit notes'})).toContainText(`called up ${n(15)}`);await eventTab(page,'Final');
 await expect(here(sam,n(15))).toHaveAttribute('aria-pressed','true',live);
 await expect(attendance(sam).filter({hasText:String(n(15))})).toContainText('Called up');
 await expect(sam.getByRole('button',{name:/^Call up next fastest/})).toHaveCount(0);
 await expect(runnerButtons(priya).filter({hasText:String(n(15))})).toHaveCount(1,live);
 expect(await lookProblems(sam)).toEqual([]);await sam.screenshot({path:info.outputPath('final-here-absent.png'),fullPage:true});
 for(const [number,place] of [[n(15),'1st'],[n(11),'2nd'],[n(17),'3rd'],[n(13),'4th'],[n(18),'5th'],[n(14),'6th']] as const) await priya.getByRole('button',{name:`${number} came ${place}`,exact:true}).click();
 await expect(priya.getByRole('heading',{level:2,name:'Check the order'})).toBeVisible();
 expect(await lookProblems(priya)).toEqual([]);await priya.screenshot({path:info.outputPath('final-finishing-order.png'),fullPage:true});
 // Both steps done: the final saves itself, with no times.
 await priya.getByRole('button',{name:'Save the order',exact:true}).click();
 await sam.getByRole('button',{name:"That's everyone",exact:true}).click();
 await expect(sam.locator('.rz-toast')).toContainText('Runners saved');
 await expect(samCard.locator('.rz-racecard__status')).toHaveText('Heats 1 and 2 and the final done',live);
 await pullToRefresh(page);
 // The final's order, medal places on gold stars and no times; a row opens the runner sheet.
 const final=page.getByRole('list',{name:'Final leaderboard'});
 await expect(final.getByRole('button')).toHaveText([`1${n(15)}`,`2${n(11)}`,`3${n(17)}`,`4th${n(13)}`,`5th${n(18)}`,`6th${n(14)}`]);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-tab-order.png'),fullPage:true});
 // With an order, the event now opens on Final.
 await back(page,'Results');await press(resultsCard(page,code));
 await expect(page).toHaveURL(new RegExp(`/results/${code}/final$`));await expect(final.getByRole('button')).toHaveCount(6);
 // No Day export line until the medals are confirmed; then it names what the export's row holds, and Reopen final takes the button's place.
 await expect(page.getByText(/^Day export/)).toHaveCount(0);
 await page.getByRole('button',{name:'Confirm the medals',exact:true}).click();await expect(medalPlaces(page).first()).toContainText(String(n(15)));await confirmTheMedals(page);
 await expect(page.getByText(`Day export 1st ${n(15)} · 2nd ${n(11)} · 3rd ${n(17)}`,{exact:true})).toBeVisible();
 await expect(stageButtons(page)).toHaveText(['Reopen final']);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-complete.png'),fullPage:true});
 await openRace(priya,name,'Boy Cubs','Final');
 await expect(priya.getByRole('status').filter({hasText:'Boy Cubs final is finished. Ask a lead to change this race.'})).toBeVisible();
 // The final has run, so Reopen heats no longer applies: the Heats tab does not offer it, and its address says why.
 await eventTab(page,'Heats');await expect(stageButtons(page)).toHaveCount(0);
 await page.goto(`/results/${code}/reopen-heats`);
 await expect(page.getByText('The final has started. Heats cannot be reopened.',{exact:true})).toBeVisible();await expect(page.getByRole('contentinfo').getByRole('button')).toHaveCount(0);
 await expect(page.getByRole('banner').getByRole('heading',{level:1,name:'Reopen heats',exact:true})).toBeVisible();
 await back(page,`${name} · Boy Cubs`);await expect(final).toContainText(String(n(15)));
});
test('the start line and the lead call up the next fastest at the final\'s check-in: Here at once, offered only while a seed is free and a ranked runner is left; a final\'s finish line has no + Runner not on the list',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Call up here'),n=await ownWristbands('Boy Cubs',8);
 await ownEvent(request,code,name,'Boy Cubs');
 // 11 to 16 are the six fastest; 17 is 7th and 18 is 8th.
 for(const [runners,times] of [[[n(11),n(12),n(13),n(14),n(15),n(16)],[900,1000,1100,1200,1300,1400]],[[n(17),n(18)],[1500,1600]]]) await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,runners,times);
 const sam=await openPhone(ownName('Sam call up')),priya=await openPhone(ownName('Priya call up'),{job:'finish'}),lead=await openPhone(ownName('Lena call up'),{lead:true});
 const finalId=(await flowPost(request,lead.token,'/api/races',{eventCode:code,kind:'final'})).race.id;
 for(const phone of [sam,priya,lead]) await phone.page.goto(`/races/${finalId}`);
 const callUp=(page:Page)=>page.getByRole('button',{name:/^Call up next fastest/});
 // Nobody is Absent: there is no seed to fill, so no call-up.
 await expect(sam.page.getByRole('heading',{level:2,name:'Who is here?'})).toBeVisible();
 await expect(callUp(sam.page)).toHaveCount(0);
 await press(mark(sam.page,n(12),'Absent'));
 await expect(callUp(sam.page)).toHaveText(`Call up next fastest: ${n(17)} (7th)`);
 expect(await lookProblems(sam.page)).toEqual([]);await sam.page.screenshot({path:info.outputPath('final-check-in-call-up.png'),fullPage:true});
 // The start line calls up: the runner is in the line-up, Here with no second tap, and the finish line has them.
 await press(callUp(sam.page));
 await expectToast(sam.page,`${n(17)} called up`);
 await expect(here(sam.page,n(17))).toHaveAttribute('aria-pressed','true');
 await expect(attendance(sam.page).filter({hasText:String(n(17))})).toContainText('Called up');
 await expect(callUp(sam.page)).toHaveCount(0);
 await expect(runnerButtons(priya.page)).toHaveText([String(n(17))],live);
 // The lead has the same call-up on the final's Race screen.
 await press(mark(lead.page,n(13),'Absent'));
 await press(lead.page.getByRole('button',{name:`Call up next fastest: ${n(18)} (8th)`,exact:true}));
 await expectToast(lead.page,`${n(18)} called up`);
 await expect(here(lead.page,n(18))).toHaveAttribute('aria-pressed','true');
 await expect(here(sam.page,n(18))).toHaveAttribute('aria-pressed','true',live);
 expect(await lookProblems(lead.page)).toEqual([]);
 // No ranked runner is left, so another Absent offers nothing: the final runs short.
 await press(mark(lead.page,n(14),'Absent'));
 await expect(mark(lead.page,n(14),'Absent')).toHaveAttribute('aria-pressed','true');
 await expect(callUp(lead.page)).toHaveCount(0);
 // The finish line of a final has no "+ Runner not on the list": a runner is added at the start line.
 await expect(priya.page.getByRole('button',{name:'+ Runner not on the list',exact:true})).toHaveCount(0);
 await expect(attendance(sam.page)).toHaveCount(8);
});
test('the start line replaces a finalist by a tap on their wristband: the number, its warning, then Why the change?; the old runner stays Absent and the new one is Added and Here; an added runner\'s number is corrected in place',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Replace here'),n=await ownWristbands('Boy Cubs',9);
 await ownEvent(request,code,name,'Boy Cubs');
 await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(11),n(12),n(13),n(14),n(15),n(16)],[900,1000,1100,1200,1300,1400]);
 const sam=await openPhone(ownName('Sam replace')),lead=await openPhone(ownName('Lena replace'),{lead:true});
 const finalId=(await flowPost(request,lead.token,'/api/races',{eventCode:code,kind:'final'})).race.id;
 const page=sam.page,why=page.getByRole('dialog',{name:'Why the change?',exact:true}),box=page.getByLabel(/^New number for/);
 const pencil=(wristband:number)=>page.getByRole('button',{name:`${wristband}, Replace`,exact:true});
 const save=()=>press(page.getByRole('contentinfo').getByRole('button',{name:'Save',exact:true}));
 await page.goto(`/races/${finalId}`);
 // All 6 Here but the last, not marked: no free place is needed.
 for(const number of [n(11),n(12),n(13),n(14),n(15)]) await press(here(page,number));
 await expect(here(page,n(15))).toHaveAttribute('aria-pressed','true');
 await press(pencil(n(13)));
 await expect(page.getByRole('heading',{level:2,name:`Replace ${n(13)}`})).toBeVisible();
 await expect(box).toHaveValue(String(n(13)));
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-replace-box.png'),fullPage:true});
 await box.fill(String(n(17)));await save();
 await expect(why.locator('.rz-choice')).toHaveText(['Did not want to run','Hurt','Not found','Wrong number','Other']);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-replace-reason.png'),fullPage:true});
 // Cancel saves nothing: the box keeps the number typed.
 await press(why.getByRole('button',{name:'Cancel',exact:true}));
 await expect(why).toHaveCount(0);await expect(box).toHaveValue(String(n(17)));
 await save();await press(why.getByRole('button',{name:'Hurt',exact:true}));await press(why.getByRole('button',{name:'Save',exact:true}));
 await expect(page.locator('p.rz-note[role=status]')).toHaveText(`Replaced ${n(13)} with ${n(17)}`);
 await expect(mark(page,n(13),'Absent')).toHaveAttribute('aria-pressed','true');
 await expect(pencil(n(13))).toHaveCount(0);
 await expect(attendance(page).last()).toHaveText(new RegExp(`^Added\\s*${n(17)}`));
 await expect(here(page,n(17))).toHaveAttribute('aria-pressed','true');
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-replaced.png'),fullPage:true});
 // A number already in this race is refused; Fix number, then Cancel.
 await press(pencil(n(11)));await box.fill(String(n(13)));await save();
 await expect(page.getByRole('alert')).toContainText(`${n(13)} is already in this race`);
 await press(page.getByRole('button',{name:'Fix number',exact:true}));await press(page.getByRole('button',{name:'Cancel',exact:true}));
 // A runner not marked, with a warning: Keep comes first, then the reason.
 await press(pencil(n(16)));await box.fill('6000');await save();
 await press(page.getByRole('alert').getByRole('button',{name:'Keep',exact:true}));
 await press(why.getByRole('button',{name:'Not found',exact:true}));await press(why.getByRole('button',{name:'Save',exact:true}));
 await expect(mark(page,n(16),'Absent')).toHaveAttribute('aria-pressed','true');
 // An added runner's typing error, corrected the same way with Wrong number: the number changes in place.
 await press(pencil(n(17)));await expect(box).toBeInViewport();
 await expect(page.getByRole('heading',{level:2,name:`Correct ${n(17)}`})).toBeVisible();
 await expect(page.getByText('Type the right number and tap Save.',{exact:true})).toBeVisible();
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-correct-box.png'),fullPage:true});
 await box.fill(String(n(18)));await save();
 await press(why.getByRole('button',{name:'Wrong number',exact:true}));await press(why.getByRole('button',{name:'Save',exact:true}));
 await expect(page.locator('p.rz-note[role=status]')).toHaveText(`Corrected ${n(17)} to ${n(18)}`);
 await expect(attendance(page)).toHaveText([seed('1st',n(11)),seed('2nd',n(12)),seed('3rd',n(13)),seed('4th',n(14)),seed('5th',n(15)),seed('6th',n(16)),new RegExp(`^Added\\s*${n(18)}`),/^Added\s*6000/]);
 expect(await marks(page)).toEqual(['Here','Here','Absent','Here','Here','Absent','Here','Here']);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-corrected.png'),fullPage:true});
 // The lead reads each reason on the event's Notes tab.
 await lead.page.goto(`/results/${code}/notes`);
 const notes=lead.page.getByRole('list',{name:'Audit notes'});
 for(const line of [`replaced ${n(13)} with ${n(17)} (Final) - Hurt`,`replaced ${n(16)} with 6000 (Final) - Not found`,`corrected ${n(17)} to ${n(18)} (Final) - Wrong number`]) await expect(notes).toContainText(line);
});
test('only a lead\'s + Final makes the final from the fastest, after a confirm; Reopen heats removes the unrun final and + Final makes it again from the corrected heats',async({page,openPhone},info)=>{
 const code=await ownCode(),name=ownName('Short sprint'),n=await ownWristbands('Boy Cubs',3);
 const [heat]=await heatsToFinal(page,code,name,[[[n(41),n(42)],[900,1000]]],ownName('Short final lead'));
 await expect(page.getByRole('list',{name:'Provisional leaderboard'}).getByText('Qualifying line',{exact:true})).toBeVisible();
 // Results offers no Heats complete: "+ Final" on Races is the one way to make the final.
 await expect(stageButtons(page)).toHaveText(['Results without a final']);
 await expect(page.getByRole('button',{name:'Heats complete',exact:true})).toHaveCount(0);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('results-no-heats-complete.png'),fullPage:true});
 // A volunteer is not offered the final: the card says who makes it.
 const sam=await openPhone(ownName('Short final phone'));
 const card=sam.page.getByRole('article',{name:`${name} · Boy Cubs`});
 await expect(card.locator('.rz-racecard__status')).toHaveText('Heat 1 done');
 await expect(card.getByText('A lead makes the final once every heat has run.',{exact:true})).toBeVisible();
 await expect(card.getByRole('button',{name:/final/i})).toHaveCount(0);
 // A lead makes it from the card, after a confirm with the heat count; Not yet changes nothing.
 const lena=(await openPhone(ownName('Short final card lead'),{lead:true})).page;
 const leadCard=lena.getByRole('article',{name:`${name} · Boy Cubs`});
 await expect(leadCard.locator('.rz-racecard__status')).toHaveText('All heats saved · make the final');
 // The card is in Action required with its own Make the final button, and the Results tab counts it (MSG2-5 piece 3).
 await expect(lena.locator('h2:text-is("Action required") ~ article').filter({has:lena.getByText(name)})).toHaveCount(1);
 await expect(lena.getByRole('navigation',{name:'Lead screens'}).locator('.rz-tab-count')).toHaveAttribute('data-count',/^[1-9]\d*$/);
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('heats-done-prompt.png'),fullPage:true});
 await expect(leadCard.getByRole('button',{name:'Make the final',exact:true})).toBeVisible();
 const plusFinal=leadCard.getByRole('button',{name:'Create the final from the fastest 6',exact:true});
 await press(plusFinal);
 const confirm=lena.getByRole('dialog',{name:'Have all Boy Cubs heats run?',exact:true});
 await expect(confirm.locator('.rz-sheet__text')).toHaveText('1 heat saved. The final takes the fastest 6, and no more heats can be added.');
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('make-the-final.png'),fullPage:true});
 await confirm.getByRole('button',{name:'Not yet',exact:true}).click();
 await expect(confirm).toHaveCount(0);
 await expect(leadCard.getByRole('button',{name:'Add heat 2',exact:true})).toBeVisible();
 await expect(leadCard.getByRole('button',{name:/^Final[, ]/})).toHaveCount(0);
 await plusFinal.click();await confirm.getByRole('button',{name:'Make the final',exact:true}).click();
 await expect(lena.getByRole('heading',{level:1,name:`${name} · Boy Cubs`,exact:true})).toBeVisible();
 await expect(lena.getByRole('tablist',{name:'Final steps'})).toBeVisible();
 // Once the final is made nobody is offered another heat, and the volunteer opens the final from the card.
 await expect(card.getByRole('button',{name:/^Add heat/})).toHaveCount(0,live);
 await expect(card.getByText('A lead makes the final once every heat has run.',{exact:true})).toHaveCount(0);
 await openRace(sam.page,name,'Boy Cubs','Final');
 await expect(sam.page.getByRole('heading',{level:2,name:'Who is here?'})).toBeVisible();
 await expect(attendance(sam.page)).toHaveText([seed('1st',n(41)),seed('2nd',n(42))]);
 const headers={authorization:`Bearer ${process.env.E2E_OWNER_TOKEN}`};
 await pullToRefresh(page);
 // Reopen heats, a plain button under the Heats tab's closed More, opens its own screen with #249's warning and a required comment.
 await expect(page.getByRole('button',{name:'Reopen heats',exact:true})).toBeHidden();await openMore(page);
 await press(page.getByRole('button',{name:'Reopen heats',exact:true}));
 await expect(page).toHaveURL(new RegExp(`/results/${code}/reopen-heats$`));
 await expect(page.getByRole('banner').getByRole('heading',{level:1,name:'Reopen heats',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{level:2,name:'Reopen the heats?',exact:true})).toBeVisible();
 await expect(page.getByText('The final has not run. It is removed. Make it again with + Final on Races after every heat has run.',{exact:true})).toBeVisible();
 const reopen=page.getByRole('contentinfo').getByRole('button',{name:'Reopen heats',exact:true});
 await expect(page.getByRole('contentinfo').locator('.rz-footer__reason')).toHaveText('Write a comment first.');
 await page.getByLabel('Comment',{exact:true}).fill('Corrected heat timer');
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('reopen-heats.png'),fullPage:true});
 await press(reopen);
 await expectToast(page,`Heats reopened`);await expect(page).toHaveURL(new RegExp(`/results/${code}/heats$`));
 // The unrun final is gone with its line-up, not into Deleted races; the reopen and its reason stay in the notes.
 await expect(stageButtons(page)).toHaveText(['Results without a final']);
 await eventTab(page,'Final');await expect(page.getByText('The final\'s order appears here once its finishing order is saved.',{exact:true})).toBeVisible();
 await eventTab(page,'Heats');await expect(page.getByRole('heading',{name:'Deleted races',exact:true})).toHaveCount(0);
 await eventTab(page,'Notes');await expect(page.getByRole('list',{name:'Audit notes'}).getByRole('listitem').last()).toContainText('reopened Heats complete - Corrected heat timer');
 // Both phones open on the removed final go back to Races, saying so. The card is as for an event with no final: no F
 // chip, "+" right after the last heat, and "+ Final" back as every heat is saved.
 for(const phone of [lena,sam.page]) await expect(phone.getByRole('status').filter({hasText:'A lead removed Boy Cubs Final'})).toBeVisible(live);
 await expect.poll(()=>chipTexts(leadCard),live).toEqual(['H1','Add heat 2','+ Final']);
 await expect(card.getByText('A lead makes the final once every heat has run.',{exact:true})).toBeVisible(live);
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('card-after-reopen.png'),fullPage:true});
 await page.request.post(`/api/lead/races/${heat.id}/times`,{headers,data:{baseVersion:1,places:[1000,900],acceptOutOfOrder:true}});
 await makeFinal(lena,name,'Boy Cubs');
 // The new final is "Final", from the corrected heat: the old 2nd fastest is now 1st fastest, and nobody is marked yet.
 await openRace(sam.page,name,'Boy Cubs','Final');
 await expect(attendance(sam.page)).toHaveText([seed('1st',n(42)),seed('2nd',n(41))],live);
 expect(await marks(sam.page)).toEqual(['none','none']);
 expect(await lookProblems(sam.page)).toEqual([]);await sam.page.screenshot({path:info.outputPath('final-rebuilt.png'),fullPage:true});
 // Everyone Here, then a lead corrects a finalist's number: the lead's line-up names the number that ran the heats.
 const {race}=await flowRace(page.request,process.env.E2E_OWNER_TOKEN!,code);
 expect((await page.request.post(`/api/races/${race.id}/absent`,{headers,data:{raceId:race.id,version:race.parts.runners.version,here:race.final!.entries.map(entry=>entry.finalEntryId),absent:[]}})).ok()).toBe(true);
 const corrected=race.final!.entries.find(entry=>entry.wristband===n(41))!;
 expect((await page.request.post(`/api/lead/races/${race.id}/runners/${corrected.finalEntryId}/correct-number`,{headers,data:{expectedWristband:n(41),wristband:n(43),keepWarnings:true,reason:{reason:'Wrong number',text:null}}})).ok()).toBe(true);
 await eventTab(page,'Final');await pullToRefresh(page);
 // Until the final's order is saved, the row shows the correction's audit note under it.
 const row=(await lineUp(page)).filter({hasText:String(n(43))});
 await expect(row).toContainText(`2nd fastest · ${n(43)} · ran the heats as ${n(41)}`);
 await expect(row.getByRole('group',{name:`Notes on ${n(43)}`,exact:true})).toContainText(`corrected ${n(41)} to ${n(43)} (Final) - Wrong number`);
});
test('with a final back while heats can still be added, "+" sits right after the last heat and before F',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Plus before final'),n=await ownWristbands('Boy Cubs',2);
 await ownEvent(request,code,name,'Boy Cubs');
 await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(1),n(2)],[900,1000]);
 const headers={authorization:`Bearer ${process.env.E2E_OWNER_TOKEN}`};
 const made=await request.post('/api/races',{headers,data:{eventCode:code,kind:'final'}});expect(made.ok()).toBe(true);
 const final=(await made.json()).race.id as string;
 // The final goes to Deleted races, the heats are reopened, and the final is restored: a final while heats are open.
 expect((await request.post(`/api/lead/races/${final}/delete`,{headers,data:{permanent:false}})).ok()).toBe(true);
 expect((await request.post(`/api/lead/events/${code}/reopen-stage`,{headers,data:{stage:'heats',comment:'One more heat'}})).ok()).toBe(true);
 expect((await request.post(`/api/lead/races/${final}/restore`,{headers,data:{}})).ok()).toBe(true);
 const lena=(await openPhone(ownName('Plus before final lead'),{lead:true})).page;
 const card=lena.getByRole('article',{name:`${name} · Boy Cubs`});
 await expect.poll(()=>chipTexts(card),live).toEqual(['H1','Add heat 2','F']);
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('plus-before-final.png'),fullPage:true});
 await deleteCurrentRace(request,code);
});
test('a lead\'s + Final is greyed with why the final cannot be made yet, the reason opens that heat\'s race page, and accepting the time frees it',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Final reason'),n=await ownWristbands('Boy Cubs',2);
 await ownEvent(request,code,name,'Boy Cubs');
 // Heat 1 is saved with a wrong time kept: 2nd place faster than 1st.
 await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(1),n(2)],[1000,900]);
 const lena=(await openPhone(ownName('Final reason lead'),{lead:true})).page;
 const card=lena.getByRole('article',{name:`${name} · Boy Cubs`});
 const plusFinal=card.getByRole('button',{name:'Create the final from the fastest 6',exact:true});
 await expect(plusFinal).toHaveAttribute('aria-disabled','true');
 // Tapping the greyed chip anyway opens nothing. The click goes to the chip itself: a forced tap at its place can land on New race, fixed over a long Races list.
 await plusFinal.dispatchEvent('click');
 await expect(lena.getByRole('dialog')).toHaveCount(0);
 // The card says why as its problem button; the line under the chips is for New race's sheet and the Race screen.
 await expect(card.getByRole('button',{name:'Check Heat 1 · 1 time',exact:true})).toBeVisible();
 await expect(card.getByRole('button',{name:'Heat 1 has a time to check first',exact:true})).toHaveCount(0);
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('final-reason-card.png'),fullPage:true});
 // New race never offers the final the server would refuse: Final is greyed, with the reason under it, which opens that heat's race page too.
 await lena.getByRole('button',{name:'New race',exact:true}).click();
 const sheet=lena.getByRole('dialog',{name:'New race'});
 await sheet.getByRole('button',{name,exact:true}).click();await sheet.getByRole('button',{name:`Boy Cubs ${code}`,exact:true}).click();
 await expect(sheet.getByRole('button',{name:'Final',exact:true})).toBeDisabled();
 await expect(sheet.getByText('Boy Cubs already has heat 1.',{exact:true})).toBeVisible();
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('final-reason-sheet.png')});
 const reason=sheet.getByRole('button',{name:'Heat 1 has a time to check first',exact:true});
 // Its warning icon is navy, an approved colour pair on the card and on paper (accessibility.md).
 await expect(reason.locator('.rz-icon')).toHaveCSS('color','rgb(30, 43, 81)');
 await press(reason);
 const opened=async()=>{
  await expect(lena.getByRole('banner').getByRole('heading',{level:1,name:'Heat 1',exact:true})).toBeVisible();
  await expect(lena.getByRole('alert').filter({hasText:'A time looks wrong'})).toBeVisible();
 };
 await opened();
 // The card's problem button opens the same race page.
 await backToRaces(lena);
 await press(card.getByRole('button',{name:'Check Heat 1 · 1 time',exact:true}));
 await opened();
 expect(await lookProblems(lena)).toEqual([]);await lena.screenshot({path:info.outputPath('final-reason-race.png'),fullPage:true});
 // The lead accepts the time on the race page: back on Races "+ Final" is tappable again, and opens the confirm.
 await lena.getByRole('button',{name:"It's right",exact:true}).click();
 await expect(lena.getByRole('alert').filter({hasText:'A time looks wrong'})).toHaveCount(0);
 await backToRaces(lena);
 await expect(card.getByRole('button',{name:'Check Heat 1 · 1 time',exact:true})).toHaveCount(0,live);
 await expect(plusFinal).not.toHaveAttribute('aria-disabled','true');
 await press(plusFinal);
 await expect(lena.getByRole('dialog',{name:'Have all Boy Cubs heats run?',exact:true})).toBeVisible();
});
test('a final\'s check-in starts with nobody marked; That\'s everyone asks before recording the unmarked absent, the finish line has only those Here, and a second phone sees the same marks',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Final read'),n=await ownWristbands('Boy Cubs',4);
 await ownEvent(request,code,name,'Boy Cubs');
 await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(51),n(52),n(53),n(54)],[900,1000,1100,1200]);
 await flowPost(request,process.env.E2E_OWNER_TOKEN!,'/api/races',{eventCode:code,kind:'final'});
 const sam=(await openPhone(ownName('Sam read'))).page,jo=(await openPhone(ownName('Jo read'))).page,priya=(await openPhone(ownName('Priya read'),{job:'finish'})).page;
 await openRace(sam,name,'Boy Cubs','Final');await openRace(jo,name,'Boy Cubs','Final');await openRace(priya,name,'Boy Cubs','Final');
 // Nobody is marked at the start: each row has Here and Absent, neither lit, and That's everyone waits for someone Here.
 expect(await marks(sam)).toEqual(['none','none','none','none']);
 await expect(sam.locator('.rz-prompt__meta')).toHaveText('Final · 0 of 4 here · 4 not marked');
 await expect(sam.getByRole('button',{name:"That's everyone",exact:true})).toBeDisabled();
 expect(await lookProblems(sam)).toEqual([]);await sam.screenshot({path:info.outputPath('final-nobody-marked.png'),fullPage:true});
 // One tap on Here per finalist, from either phone; tapping a lit mark again unmarks it.
 // Each write is at the version its phone saw, so each phone waits to see the other's mark before its own.
 await here(sam,n(51)).click();
 await expect.poll(()=>marks(jo),live).toEqual(['Here','none','none','none']);
 await here(jo,n(52)).click();
 await expect.poll(()=>marks(sam),live).toEqual(['Here','Here','none','none']);
 await mark(sam,n(53),'Absent').click();
 await expect.poll(()=>marks(jo),live).toEqual(['Here','Here','Absent','none']);
 await mark(jo,n(53),'Absent').click();
 await expect.poll(()=>marks(sam),live).toEqual(['Here','Here','none','none']);
 await expect(sam.locator('.rz-prompt__meta')).toHaveText('Final · 2 of 4 here · 2 not marked');
 // That's everyone with anyone unmarked asks first; Go back changes nothing.
 await sam.getByRole('button',{name:"That's everyone",exact:true}).click();
 const ask=sam.getByRole('alert').filter({hasText:'not marked'});
 await expect(ask).toHaveText(`${n(53)} and ${n(54)} are not marked. Record them absent?Go backRecord them absent`);
 // The question is in view above the footer, each button label on one line.
 const footerTop=(await sam.locator('.rz-footer').boundingBox())!.y;
 for(const name of ['Record them absent','Go back']) {
  const button=(await ask.getByRole('button',{name,exact:true}).boundingBox())!;
  expect(button.y+button.height).toBeLessThanOrEqual(footerTop);expect(button.height).toBeLessThan(60);
 }
 expect(await lookProblems(sam)).toEqual([]);await sam.screenshot({path:info.outputPath('final-not-marked.png'),fullPage:true});
 await ask.getByRole('button',{name:'Go back',exact:true}).click();
 await expect(ask).toHaveCount(0);
 expect(await marks(sam)).toEqual(['Here','Here','none','none']);
 await sam.getByRole('button',{name:"That's everyone",exact:true}).click();
 await ask.getByRole('button',{name:'Record them absent',exact:true}).click();
 await expect.poll(()=>marks(jo),live).toEqual(['Here','Here','Absent','Absent']);
 await expect(sam.locator('.rz-toast')).toContainText('Runners saved');
 // The finish line places only those Here.
 await expect(runnerButtons(priya)).toHaveText([new RegExp(String(n(51))),new RegExp(String(n(52)))],live);
 expect(await lookProblems(jo)).toEqual([]);await jo.screenshot({path:info.outputPath('final-attendance.png'),fullPage:true});
 await deleteCurrentRace(request,code);
});
test('a phone open on a race a lead removes goes back to Races with a short line: a final removed by Reopen heats, a heat deleted permanently',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Gone race'),n=await ownWristbands('Boy Cubs',2),lead={headers:{authorization:`Bearer ${process.env.E2E_OWNER_TOKEN}`}};
 await ownEvent(request,code,name,'Boy Cubs');
 const heat=await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(1),n(2)],[900,1000]);
 await flowPost(request,process.env.E2E_OWNER_TOKEN!,'/api/races',{eventCode:code,kind:'final'});
 const {page}=await openPhone(ownName('Gone phone'));
 await openRace(page,name,'Boy Cubs','Final');
 expect((await request.post(`/api/lead/events/${code}/reopen-stage`,{...lead,data:{stage:'heats',comment:'Late timer correction'}})).ok()).toBe(true);
 await expect(page.getByRole('navigation',{name:'Event type'})).toBeVisible(live);
 await expect(page.getByRole('status').filter({hasText:'A lead removed Boy Cubs Final'})).toBeVisible();
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('race-gone.png'),fullPage:true});
 await openRace(page,name,'Boy Cubs','H1');
 expect((await request.post(`/api/lead/races/${heat.id}/delete`,{...lead,data:{permanent:true}})).ok()).toBe(true);
 await expect(page.getByRole('status').filter({hasText:'A lead removed Boy Cubs Heat 1'})).toBeVisible(live);
 await expect(page.getByRole('navigation',{name:'Event type'})).toBeVisible();
});
test('a Here tap that lands just as the tap before it starts to save waits its turn: no save is refused, and every runner tapped is Here',async({page,openPhone})=>{
 const code=await ownCode(),name=ownName('Final quick taps'),n=await ownWristbands('Boy Cubs',6);
 await heatsToFinal(page,code,name,[[[n(1),n(2),n(3),n(4),n(5),n(6)],[900,1000,1100,1200,1300,1400]]],ownName('Final quick taps lead'),true);
 const sam=(await openPhone(ownName('Sam quick taps'))).page;
 await openRace(sam,name,'Boy Cubs','Final');
 await expect(here(sam,n(1))).toBeVisible();
 const refused:number[]=[];
 sam.on('response',response=>{if(response.url().endsWith('/absent') && !response.ok()) refused.push(response.status());});
 // The first save is held until the second tap waits behind it; the third tap lands the moment the second's save sets
 // off, before the screen has drawn that a save is on its way.
 let release=()=>{};
 const held=new Promise<void>(resolve=>{release=resolve;});
 await sam.route('**/absent',async route=>{await held;await route.continue();},{times:1});
 await sam.evaluate(third=>{
  const send=window.fetch;let saves=0;
  window.fetch=(...request)=>{
   const answer=send(...request);
   if(String(request[0]).endsWith('/absent') && ++saves===2) document.querySelector<HTMLButtonElement>(`button[aria-label="${third}"]`)!.click();
   return answer;
  };
 },`${n(3)}: Here`);
 await here(sam,n(1)).click();await here(sam,n(2)).click();release();
 await expect(sam.locator('.rz-prompt__meta')).toHaveText('Final · 3 of 6 here · 3 not marked');
 expect(refused).toEqual([]);
});
test('a lead\'s Correct number on a final runner asks Why the change? and the reason shows in the runner\'s Notes and on the Notes tab',async({openPhone,request},info)=>{
 const code=await ownCode(),name=ownName('Number why'),n=await ownWristbands('Girl Cubs',3),lead=ownName('Number why lead');
 await ownEvent(request,code,name);
 await recordRace(request,process.env.E2E_OWNER_TOKEN!,code,[n(1),n(2)],[1100,1200]);
 await saveFinal(request,code,[n(2),n(1)]);
 const {page}=await openPhone(lead,{lead:true});
 await openLeadsBarTab(page,'Results');await press(resultsCard(page,code));await eventTab(page,'Final');
 const runner=(wristband:number)=>page.getByRole('list',{name:'Final leaderboard'}).getByRole('button',{name:new RegExp(`^Runner ${wristband} · `)});
 await press(runner(n(1)));
 await press(page.getByRole('dialog',{name:`Runner ${n(1)}`,exact:true}).getByRole('button',{name:'Correct number',exact:true}));
 const input=page.getByLabel('New wristband number',{exact:true});
 await input.fill(String(n(3)));await input.press('Enter');
 // The number is settled first, then "Why the change?", with Wrong number in the list.
 const why=page.getByRole('dialog',{name:'Why the change?',exact:true}),save=why.getByRole('button',{name:'Save',exact:true});
 await expect(why.locator('.rz-choice')).toHaveText(['Did not want to run','Hurt','Not found','Wrong number','Other']);
 await expect(save).toBeDisabled();
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-correct-number-reason.png'),fullPage:true});
 // Cancel saves nothing: the screen keeps the number typed.
 await press(why.getByRole('button',{name:'Cancel',exact:true}));
 await expect(why).toHaveCount(0);await expect(input).toHaveValue(String(n(3)));
 await press(page.getByRole('contentinfo').getByRole('button',{name:'Save number',exact:true}));
 await press(why.getByRole('button',{name:'Wrong number',exact:true}));await press(save);
 await expectToast(page,`Number saved · ${n(3)}`);
 // The runner's Notes and the event's Notes tab end with the reason.
 const line=`${lead} corrected ${n(1)} to ${n(3)} (Final) - Wrong number`;
 await press(runner(n(3)));
 const sheet=page.getByRole('dialog',{name:`Runner ${n(3)}`,exact:true});
 await expect(sheet.getByRole('list',{name:'Notes',exact:true})).toContainText(line);
 expect(await lookProblems(page)).toEqual([]);await page.screenshot({path:info.outputPath('final-correct-number-notes.png'),fullPage:true});
 await press(sheet.getByRole('button',{name:'Close',exact:true}));
 await eventTab(page,'Notes');await expect(page.getByRole('list',{name:'Audit notes'})).toContainText(line);
});

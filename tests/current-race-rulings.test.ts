import { afterEach,expect,test } from 'vitest';
import { isRunner } from '../src/shared/races.js';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../src/server/app.js';
import { signInOwner } from './support/sign-in.js';
import { raceSetup } from './support/races.js';
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
afterEach(async()=>{await app?.close();});
/** R1 (heats) with Heat 1 saved by Jo, who holds every job; Aisha is a lead. */
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'current-owner',resetTestDay:true});
  const people=await signInOwner(app,'current-owner','Owner');
  const jo=(await people.volunteer('Jo')).token,lead=(await people.volunteer('Aisha')).token;await call(lead,'/api/become-lead',{code:people.day.leadCode});
  const setup=raceSetup(app),heat1=await setup.record(jo,'R1',[1001,1002,1003],[1000,1100,1200]);
  const revision=async()=>(await call(people.owner.token,'/api/day')).json().revision;
  return {jo,lead,setup,heat1,revision,screen:(code='R1')=>setup.screen(jo,code)};
}
test('a re-run becomes the current race with its check-in pre-filled and Order and Times empty, and the empty next heat comes back once it is saved',async()=>{
  const {jo,lead,setup,heat1,screen}=await start();
  expect((await screen()).race).toMatchObject({id:null,number:2});
  const rerun=await call(lead,`/api/lead/races/${heat1.id}/re-run`,{comment:'False start'});expect(rerun.statusCode,rerun.body).toBe(200);
  const current=(await screen()).race;
  // The re-run keeps the number of the race it replaces.
  expect(current).toMatchObject({id:rerun.json().newRaceId,number:1,state:'in progress',parts:{finish:{value:null},times:{value:null}}});
  expect(current.parts.runners.value!.filter(isRunner).map(runner=>runner.wristband)).toEqual([1001,1002,1003]);
  // The check-in holder can change the pre-filled list.
  expect((await setup.checkIn(jo,'R1',[1001,1002])).parts.runners.value!.filter(isRunner).map(runner=>runner.wristband)).toEqual([1001,1002]);
  await setup.order(jo,'R1',[1002,1001]);await setup.times(jo,'R1',[1000,1100]);await setup.submit(jo,'R1');
  expect((await screen()).race).toMatchObject({id:null,number:2});
});
test('deleting the newest heat frees its number: delete an unsaved Heat 2 and Heat 2 shows next; Restore brings Heat 2 back as the current race, entries as they were',async()=>{
  const {jo,lead,setup,screen}=await start();
  const heat2=await setup.checkIn(jo,'R1',[1004,1005]);await setup.order(jo,'R1',[1005]);
  expect((await call(lead,`/api/lead/races/${heat2.id}/delete`,{permanent:false})).statusCode).toBe(200);
  expect((await screen()).race).toMatchObject({id:null,number:2});
  const restored=await call(lead,`/api/lead/races/${heat2.id}/restore`,{});expect(restored.statusCode,restored.body).toBe(200);
  const current=(await screen()).race;
  expect(current).toMatchObject({id:heat2.id,number:2,state:'in progress'});
  expect(current.parts.runners.value!.filter(isRunner).map(runner=>runner.wristband)).toEqual([1004,1005]);
  expect(current.parts.finish.value?.order).toEqual([current.parts.runners.value![1].id]);
  await setup.order(jo,'R1',[1005,1004]);await setup.times(jo,'R1',[1000,1100]);await setup.submit(jo,'R1');
  expect((await screen()).race).toMatchObject({id:null,number:3});
});
test('Restore never waits on an individual event: a heat deleted before it was saved comes back beside the heat in progress, and a saved race restores as today',async()=>{
  const {jo,lead,setup,heat1}=await start();
  const heat2=await setup.checkIn(jo,'R1',[1004]);
  expect((await call(jo,'/api/races',{eventCode:'R1',kind:'heat',number:3})).statusCode).toBe(200);
  const heat3=await setup.checkIn(jo,'R1',[1005]);expect(heat3.number).toBe(3);
  await call(lead,`/api/lead/races/${heat2.id}/delete`,{permanent:false});
  const restored=await call(lead,`/api/lead/races/${heat2.id}/restore`,{});expect(restored.statusCode,restored.body).toBe(200);
  const races=async()=>(await call(jo,'/api/races')).json().groups.find((group:{event:{code:string}})=>group.event.code==='R1').races.map((race:{number:number;state:string})=>[race.number,race.state]);
  expect(await races()).toEqual([[1,'saved'],[2,'in progress'],[3,'in progress']]);
  await call(lead,`/api/lead/races/${heat1.id}/delete`,{permanent:false});
  expect((await call(lead,`/api/lead/races/${heat1.id}/restore`,{})).statusCode).toBe(200);
  expect(await races()).toEqual([[1,'saved'],[2,'in progress'],[3,'in progress']]);
});
test('+ Final waits on a heat with check-ins, names an empty heat, and the event shows its Final',async()=>{
  const {jo,lead,setup,screen}=await start();
  const heat2=await setup.checkIn(jo,'R1',[1004,1005,1006,1007]);
  const sheet=(await call(lead,'/api/lead/events/R1/results')).json().results.heatsCheckSheet;
  expect(sheet.mustSettleFirst).toEqual([{id:`race:${heat2.id}`,kind:'incomplete',raceId:heat2.id,message:'Heat 2 is in progress (4 checked in) - finish its steps or delete it'}]);
  expect((await call(lead,'/api/races',{eventCode:'R1',kind:'final'})).json().message).toBe('The final opens when every heat has times');
  // A lead corrects only a saved race: one in progress is finished in its steps.
  expect((await call(lead,`/api/lead/races/${heat2.id}/re-run`,{})).json().message).toBe('Heat 2 is in progress - finish its steps on Races');
  // Every runner taken off: Heat 2 is empty but still open, so + Final names it until a lead deletes it.
  await setup.checkIn(jo,'R1',[]);
  const held=await call(lead,'/api/races',{eventCode:'R1',kind:'final'});
  expect(held.statusCode).toBe(409);
  expect(held.json().message).toBe('Heat 2 has nobody checked in yet');
  expect((await call(lead,`/api/lead/races/${heat2.id}/delete`,{permanent:false,comment:'Nobody ran it'})).statusCode).toBe(200);
  await setup.makeFinal(lead,'R1');
  const final=(await screen()).race;
  expect(final).toMatchObject({kind:'final',state:'in progress'});
  expect(final.final!.entries.map(entry=>entry.wristband).sort()).toEqual([1001,1002,1003]);
});
test('+ Final with the empty next heat never stored',async()=>{
  const {lead,setup,screen}=await start();
  expect((await screen()).race).toMatchObject({id:null,kind:'heat',number:2});
  await setup.makeFinal(lead,'R1');
  expect((await screen()).race).toMatchObject({kind:'final'});
});

import { afterEach,expect,test } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../src/server/app.js';
import { frameData,splitFrames } from '../src/shared/live.js';
import { isRunner } from '../src/shared/races.js';
import type { RaceFlowRead,RacesRead,Step } from '../src/shared/race-flow.js';
import type { EventResultsRead } from '../src/shared/lead-results.js';
import { signInOwner } from './support/sign-in.js';
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
afterEach(async()=>{await app?.close();});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'race-flow-owner',resetTestDay:true});
  const people=await signInOwner(app,'race-flow-owner'),owner=people.owner.token as string;
  return {owner,ahmed:(await people.volunteer('Ahmed')).token,tom:(await people.volunteer('Tom Barker')).token,lena:(await people.lead('Lena')).token};
}
async function ok<T=RaceFlowRead>(token:string,url:string,body?:unknown) {
  const response=await call(token,url,body);
  if(response.statusCode!==200) throw new Error(`${url} answered ${response.statusCode}: ${response.body}`);
  return response.json() as T;
}
const newHeat=(token:string,eventCode:string,number:number)=>ok(token,'/api/races',{eventCode,kind:'heat',number});
const ids=(read:RaceFlowRead,wristbands:number[])=>wristbands.map(wristband=>read.race.parts.runners.value!.filter(isRunner).find(runner=>runner.wristband===wristband)!.id);
const order=(token:string,read:RaceFlowRead,wristbands:number[])=>ok(token,`/api/races/${read.race.id}/order`,{raceId:read.race.id,version:read.race.parts.finish.version,order:ids(read,wristbands),didNotFinish:[],didNotRun:[],added:[]});
const times=(token:string,read:RaceFlowRead,places:number[])=>ok(token,`/api/races/${read.race.id}/times`,{raceId:read.race.id,version:read.race.parts.times.version,places,keptWrong:[]});
const done=(token:string,read:RaceFlowRead,step:Step)=>call(token,`/api/races/${read.race.id}/steps/${step}/done`,{});
/** A heat with its runners checked in, placed in that order and timed, as one phone; marked done only when asked. */
async function heat(token:string,eventCode:string,number:number,runners:number[],places:number[],markDone:readonly Step[]=[]) {
  const made=await newHeat(token,eventCode,number);
  let read=await ok(token,`/api/races/${made.race.id}/check-in`,{raceId:made.race.id,version:made.race.parts.runners.version,runners:runners.map(wristband=>({wristband})),keptWarnings:runners});
  read=await times(token,await order(token,read,runners),places);
  for(const step of markDone) read=(await done(token,read,step)).json();
  return read;
}
const steps:Step[]=['runners','positions','times'];
test('the races read lists the Races tab\'s events, races and hurdles, in the day\'s programme, each keeping its stored type',async()=>{
  const {ahmed}=await start();
  const {groups}=await ok<RacesRead>(ahmed,'/api/races');
  const racesTab=groups.filter(group=>group.event.type!=='relays').map(group=>`${group.event.name}:${group.event.type}`);
  expect([...new Set(racesTab)]).toEqual(['60m:races','60m Hurdles:hurdles','200m:races','400m:races']);
  expect(groups.filter(group=>group.event.type==='relays').map(group=>group.event.name)).toEqual(['4x50m Relay','4x50m Relay','4x50m Relay','4x50m Relay','4x100m Relay','4x100m Relay']);
  // Programme order, not code order: the relays (R19 to R22) come after the 400m (R23, R24).
  expect(groups.map(group=>group.event.code).slice(-8)).toEqual(['R23','R24','R19','R20','R21','R22','R27','R28']);
});
test('the races list has every switched-on event, relays too, each with its races and their steps',async()=>{
  const {ahmed}=await start();
  const empty=await ok<RacesRead>(ahmed,'/api/races');
  expect(empty.groups.find(group=>group.event.code==='R19')!.event).toMatchObject({type:'relays',relay:true});
  expect(empty.groups.find(group=>group.event.code==='R7')!.event.type).toBe('hurdles');
  expect(empty.groups.find(group=>group.event.code==='R4')).toMatchObject({event:{type:'races'},races:[],nextHeat:1,finalAvailable:false,heatsOpen:true});
  const made=await newHeat(ahmed,'R4',1);
  expect(made.race).toMatchObject({kind:'heat',number:1,state:'in progress'});
  expect(made.steps.runners).toMatchObject({state:'not started',count:0});
  expect(Object.keys(made.steps)).toEqual(steps);
  const list=await ok<RacesRead>(ahmed,'/api/races');
  expect(list.groups.find(group=>group.event.code==='R4')).toMatchObject({nextHeat:2,races:[{id:made.race.id,number:1}]});
});
test('two phones making the same next heat at once get one race, and a heat that is not next is refused',async()=>{
  const {ahmed,tom}=await start();
  const [first,second]=await Promise.all([newHeat(ahmed,'R4',1),newHeat(tom,'R4',1)]);
  expect(second.race.id).toBe(first.race.id);
  expect((await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')!.races).toHaveLength(1);
  const skipped=await call(ahmed,'/api/races',{eventCode:'R4',kind:'heat',number:3});
  expect(skipped.statusCode).toBe(409);expect(skipped.json()).toMatchObject({message:'Heat 2 is next',next:2});
  // A 200m run is stored as a race, and named a heat.
  expect((await newHeat(ahmed,'R16',1)).race).toMatchObject({kind:'race',number:1});
});
test('anyone writes any step with no hold, and a write made on an older version names who changed it',async()=>{
  const {ahmed,tom}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id,seen=made.race.parts.runners.version;
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:seen,runners:[{wristband:2001},{wristband:2002}]});
  const ordered=await order(tom,checked,[2002,2001]);
  expect(ordered.steps.positions).toMatchObject({state:'in progress',count:2,expected:2,by:'Tom Barker'});
  const fromTom=await call(tom,`/api/races/${id}/check-in`,{raceId:id,version:seen,runners:[{wristband:2001}]});
  expect(fromTom.statusCode).toBe(409);
  expect(fromTom.json()).toMatchObject({message:'Ahmed changed this a moment ago',reason:'changed',by:'Ahmed'});
  // My own older version (another tab) is not someone else's change.
  expect((await call(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:seen,runners:[{wristband:2001}]})).json().message).toBe('Not saved - check your entries and enter it again');
});
test('a race saves itself once every step is done, and a step that is not complete cannot be marked done',async()=>{
  const {owner,ahmed,tom}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  expect((await done(ahmed,made,'runners')).json().message).toBe('Nobody is checked in yet');
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:1,runners:[{wristband:2001},{wristband:2002}]});
  expect((await done(ahmed,checked,'runners')).json().steps.runners).toMatchObject({state:'done',doneBy:'Ahmed'});
  const partly=await order(tom,checked,[2001]);
  expect((await done(tom,partly,'positions')).json().message).toBe('2002 has no place yet');
  const placed=await order(tom,partly,[2001,2002]);
  expect((await done(tom,placed,'positions')).json().race.state).toBe('in progress');
  const wrong=await times(ahmed,placed,[1200,1100]);
  expect((await done(ahmed,wrong,'times')).json().message).toBe("2nd place's time needs Fix time or Keep");
  const saved=(await done(ahmed,await times(ahmed,wrong,[1100,1200]),'times')).json() as RaceFlowRead;
  expect(saved.race.state).toBe('saved');
  const history=(await ok<{history:Array<{part:string;author:string}>}>(owner,`/api/lead/races/${id}`)).history;
  expect(history.map(row=>[row.part,row.author])).toEqual([['runners','Ahmed'],['finish','Tom Barker'],['times','Ahmed']]);
  expect((await call(tom,`/api/races/${id}/order`,{raceId:id,version:2,order:[],didNotFinish:[],didNotRun:[],added:[]})).json().message).toBe('Heat 1 is saved - ask a lead to change it');
});
test('the race read and the races read give every role the reason a race is not in Results yet, and none once it is saved',async()=>{
  const {ahmed,tom,lena}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  /** The reason as each phone reads it: on the race, and on the races list. */
  const reasons=async(token:string)=>[(await ok(token,`/api/races/${id}`)).group.races[0]!.blocker,
    (await ok<RacesRead>(token,'/api/races')).groups.find(group=>group.event.code==='R4')!.races[0]!.blocker];
  for(const token of [ahmed,tom,lena]) expect(await reasons(token)).toEqual(Array(2).fill({step:'runners',line:'Nobody is checked in'}));
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:1,runners:[{wristband:2001},{wristband:2002}]});
  expect(checked.group.races[0]!.blocker).toEqual({step:'positions',line:'2 runners have no place'});
  const placed=await order(tom,checked,[2001,2002]);
  expect(placed.group.races[0]!.blocker).toEqual({step:'times',line:'1st place has no time'});
  // Every detail is there: only done buttons are missing, so there is no reason.
  let read=await times(ahmed,placed,[1100,1200]);
  expect(await reasons(tom)).toEqual([null,null]);
  for(const step of steps) read=(await done(ahmed,read,step)).json();
  expect(read.race.state).toBe('saved');
  expect(await reasons(lena)).toEqual([null,null]);
});
test('an event\'s results read lists each live race as the races read does, so a Results heat row and the Race screen band cannot disagree',async()=>{
  const {ahmed,lena}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:1,runners:[{wristband:2001},{wristband:2002}]});
  await done(ahmed,checked,'runners');
  const listed=(await ok<RacesRead>(lena,'/api/races')).groups.find(group=>group.event.code==='R4')!.races;
  const read=await ok<EventResultsRead>(lena,'/api/lead/events/R4/results');
  expect(read.summaries).toEqual(listed);
  expect(read.summaries[0]).toMatchObject({id,blocker:{step:'positions',line:'2 runners have no place'},steps:{runners:{state:'done',count:2},positions:{state:'not started',count:0,expected:2},times:{state:'not started',count:0,expected:2}}});
});
test('changing or taking off a wristband after That\'s everyone leaves Runners done, and a changed number keeps its entry and its place',async()=>{
  const {ahmed,tom}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:made.race.parts.runners.version,runners:[{wristband:2001},{wristband:2015},{wristband:2003}]});
  const marked=(await done(ahmed,checked,'runners')).json() as RaceFlowRead;
  const placed=await order(tom,marked,[2015,2001,2003]);
  const [first,second,third]=ids(placed,[2001,2015,2003]);
  const changed=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:placed.race.parts.runners.version,runners:[{id:first,wristband:2001},{id:second,wristband:2065},{id:third,wristband:2003}],keptWarnings:[]});
  expect(changed.steps.runners).toMatchObject({state:'done',doneBy:'Ahmed'});
  expect(ids(changed,[2065])).toEqual([second]);
  expect(changed.race.parts.finish.value!.order).toEqual([second,first,third]);
  // Taking a placed runner off drops their place; the step stays done.
  const removed=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:changed.race.parts.runners.version,runners:[{id:first,wristband:2001},{id:third,wristband:2003}],keptWarnings:[]});
  expect(removed.steps.runners!.state).toBe('done');
  expect(removed.race.parts.finish.value!.order).toEqual([first,third]);
});
test('Undo reverses only my own done mark and the save it made, and steps aside once someone else changed the step',async()=>{
  const {ahmed,tom}=await start();
  const saved=await heat(ahmed,'R4',1,[2001,2002],[1100,1200],steps),id=saved.race.id;
  expect(saved.race.state).toBe('saved');
  const version=saved.steps.times!.version;
  expect((await call(tom,`/api/races/${id}/steps/times/undone`,{version})).statusCode).toBe(409);
  const undone=await ok(ahmed,`/api/races/${id}/steps/times/undone`,{version});
  expect(undone.race.state).toBe('in progress');
  expect(undone.steps.times!.state).toBe('in progress');
  expect(undone.steps.positions!.state).toBe('done');
  expect((await ok(ahmed,`/api/races/${id}`)).race.state).toBe('in progress');
  // Ahmed marks Times done again, but Tom retypes a time before Ahmed's Undo: it would wipe out Tom's work.
  const second=await heat(ahmed,'R4',2,[2003,2004],[1100,1200],['times']);
  await times(tom,second,[1100,1250]);
  const late=await call(ahmed,`/api/races/${second.race.id}/steps/times/undone`,{version:second.steps.times!.version});
  expect(late.statusCode).toBe(409);
  expect(late.json()).toMatchObject({message:'Tom Barker changed this since. Open the race to edit it.',reason:'changed-since'});
});
test('only a lead makes the final, once every heat is saved, seeded with the fastest 6, and a tie blocks it',async()=>{
  const {ahmed,lena}=await start();
  await heat(ahmed,'R4',1,[2001,2002,2003,2004,2005],[1100,1200,1300,1400,1500],steps);
  const running=await heat(ahmed,'R4',2,[2006,2007],[1000,1600]);
  expect((await call(lena,'/api/races',{eventCode:'R4',kind:'final'})).json().message).toBe('The final opens when every heat has times');
  expect((await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')!.finalAvailable).toBe(false);
  await done(ahmed,running,'runners');await done(ahmed,running,'positions');await done(ahmed,running,'times');
  // A heat nobody is checked in to is still open: + Final names it, and deleting it clears the hold.
  const empty=await newHeat(ahmed,'R4',3);
  const held=(await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')!;
  expect(held).toMatchObject({finalAvailable:true,finalReason:{raceId:empty.race.id,step:'runners',line:'Heat 3 has nobody checked in yet'}});
  expect(await call(lena,'/api/races',{eventCode:'R4',kind:'final'})).toMatchObject({statusCode:409});
  expect((await call(lena,'/api/races',{eventCode:'R4',kind:'final'})).json().message).toBe('Heat 3 has nobody checked in yet');
  expect((await call(lena,`/api/lead/races/${empty.race.id}/delete`,{permanent:false,comment:'Made by mistake'})).statusCode).toBe(200);
  expect((await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')).toMatchObject({finalAvailable:true,finalReason:null});
  // A volunteer's phone cannot make it, whatever it sends: the heats stay open.
  const refused=await call(ahmed,'/api/races',{eventCode:'R4',kind:'final'});
  expect(refused.statusCode).toBe(403);
  expect(refused.json().message).toBe('Ask a lead to make the final');
  expect((await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')).toMatchObject({heatsOpen:true,finalAvailable:true});
  const final=await ok(lena,'/api/races',{eventCode:'R4',kind:'final'});
  expect(final.race.kind).toBe('final');
  expect(final.race.final!.entries.map(entry=>entry.wristband)).toEqual([2006,2001,2002,2003,2004,2005]);
  expect(final.race.parts.runners.value).toEqual([]);
  expect(Object.keys(final.steps)).toEqual(['runners','positions']);
  // Making the final completes the heats: the group offers no more heats.
  expect((await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code==='R4')!.heatsOpen).toBe(false);
  expect((await ok(lena,'/api/races',{eventCode:'R4',kind:'final'})).race.id).toBe(final.race.id);
  // Boy Beavers: 6th and 7th tie on time across two heats, so who takes the last place in the final is not decided.
  await heat(ahmed,'R1',1,[1,2,3,4,5,6],[1000,1100,1200,1300,1400,1500],steps);
  await heat(ahmed,'R1',2,[7],[1500],steps);
  const tied=await call(lena,'/api/races',{eventCode:'R1',kind:'final'});
  expect(tied.statusCode).toBe(409);
  expect(tied.json()).toMatchObject({message:'Heats 1 and 2 have a tie to settle first',step:'times'});
  expect((await call(lena,'/api/races',{eventCode:'R16',kind:'final'})).json().message).toBe('This event has no final');
});
test("the races read gives a lead's final the reason it would be refused, the same one making it gives, naming the race and step",async()=>{
  const {ahmed,lena}=await start();
  const group=async(code:string)=>(await ok<RacesRead>(lena,'/api/races')).groups.find(group=>group.event.code===code)!;
  // Heat 1 keeps a wrong time: the heats are saved, but the final waits on a lead.
  const made=await newHeat(ahmed,'R4',1);
  let first=await ok(ahmed,`/api/races/${made.race.id}/check-in`,{raceId:made.race.id,version:1,runners:[{wristband:2001},{wristband:2002}]});
  first=await order(ahmed,first,[2001,2002]);
  first=await ok(ahmed,`/api/races/${first.race.id}/times`,{raceId:first.race.id,version:first.race.parts.times.version,places:[1300,1200],keptWrong:[1]});
  for(const step of steps) await done(ahmed,first,step);
  await heat(ahmed,'R4',2,[2003,2004],[1100,1400],steps);
  const reason={raceId:first.race.id,step:'times',line:'Heat 1 has a time to check first'};
  expect(await group('R4')).toMatchObject({finalAvailable:true,finalReason:reason});
  const refused=await call(lena,'/api/races',{eventCode:'R4',kind:'final'});
  expect(refused.statusCode).toBe(409);
  expect(refused.json()).toMatchObject({message:reason.line,raceId:reason.raceId,step:reason.step});
  // Once the lead accepts the time, nothing holds the final back.
  await ok(lena,`/api/lead/races/${first.race.id}/times`,{baseVersion:first.race.parts.times.version,places:[1300,1200],acceptOutOfOrder:true});
  expect(await group('R4')).toMatchObject({finalAvailable:true,finalReason:null});
  // Wristband 1 ran in both heats of Boy Beavers: the faster run counts, and nothing holds the final back.
  await heat(ahmed,'R1',1,[1,2],[1000,1100],steps);
  await heat(ahmed,'R1',2,[1,3],[1050,1200],steps);
  expect(await group('R1')).toMatchObject({finalAvailable:true,finalReason:null});
  expect((await call(lena,'/api/races',{eventCode:'R1',kind:'final'})).statusCode).toBe(200);
});
/** An open live stream as that phone (the app is listening): each call waits for its next snapshot. */
async function openStream(token:string,path:string) {
  const {port}=app.server.address() as AddressInfo;
  const reader=(await fetch(`http://127.0.0.1:${port}/api/live/${path}`,{headers:{authorization:`Bearer ${token}`}})).body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer='';
  return async function next<T>():Promise<T> {
    for(;;) {
      const split=splitFrames(buffer);
      const data=split.frames.map(frameData).find(item=>item!==null);
      if(data) {buffer=split.rest;return JSON.parse(data) as T;}
      const read=await reader.read();
      if(read.done) throw new Error('The stream ended');
      buffer+=read.value;
    }
  };
}
test('a lead\'s race read names the people in each role today, and a volunteer\'s does not',async()=>{
  const {ahmed,tom,lena}=await start();
  await app.listen({port:0,host:'127.0.0.1'});
  const made=await newHeat(lena,'R4',1),url=`/api/races/${made.race.id}`;
  await ok(lena,'/api/role',{role:'lead'});await ok(ahmed,'/api/role',{role:'finish'});await ok(tom,'/api/role',{role:'finish'});
  // Two people in one role are both named; a lead is in no step.
  expect((await ok(lena,url)).inRole).toEqual({positions:['Ahmed','Tom Barker']});
  expect(await ok(ahmed,url)).not.toHaveProperty('inRole');
  // A lead's write answers with the names too, so they stay on the screen.
  expect((await ok(lena,`${url}/check-in`,{raceId:made.race.id,version:1,runners:[{wristband:2001}]})).inRole).toEqual({positions:['Ahmed','Tom Barker']});
  // A switch of job reaches a lead's open race at once, though it is no change of the day.
  const live=await openStream(lena,`races/${made.race.id}`),first=await live<RaceFlowRead>();
  await ok(tom,'/api/role',{role:'timer'});
  expect(await live<RaceFlowRead>()).toMatchObject({revision:first.revision,inRole:{positions:['Ahmed'],times:['Tom Barker']}});
  await ok(ahmed,'/api/sign-out',{});
  expect((await ok(lena,url)).inRole).toEqual({times:['Tom Barker']});
});
test('the races list and a race come live: a write from another phone reaches an open stream',async()=>{
  const {ahmed,tom}=await start();
  await app.listen({port:0,host:'127.0.0.1'});
  const made=await newHeat(ahmed,'R4',1);
  const race=await openStream(ahmed,`races/${made.race.id}`),list=await openStream(ahmed,'races');
  expect((await race<RaceFlowRead>()).steps.runners!.count).toBe(0);
  expect((await list<RacesRead>()).groups.find(group=>group.event.code==='R4')!.races).toHaveLength(1);
  await ok(tom,`/api/races/${made.race.id}/check-in`,{raceId:made.race.id,version:1,runners:[{wristband:2001}]});
  expect((await race<RaceFlowRead>()).steps.runners).toMatchObject({count:1,by:'Tom Barker'});
  expect((await list<RacesRead>()).groups.find(group=>group.event.code==='R4')!.races[0].steps.runners!.count).toBe(1);
});
test('the timer types times before the finish line places anyone, up to the runner count, and the race saves once they agree',async()=>{
  const {ahmed,tom}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:1,runners:[{wristband:2001},{wristband:2002}]});
  const timed=await times(tom,checked,[1100,1200]);
  expect(timed.steps.times).toMatchObject({count:2,expected:2});
  expect((await call(tom,`/api/races/${id}/times`,{raceId:id,version:timed.race.parts.times.version,places:[1100,1200,1300],keptWrong:[]})).json().message).toBe('This race has 2 runners - add the runner at the finish first');
  await done(tom,timed,'times');await done(ahmed,timed,'runners');
  const partly=await order(ahmed,timed,[2001]);
  expect((await done(ahmed,partly,'positions')).statusCode).toBe(409);
  const saved=(await done(ahmed,await order(ahmed,partly,[2001,2002]),'positions')).json() as RaceFlowRead;
  expect(saved.race.state).toBe('saved');
});
test('an event group says its medals are decided only once a lead has Event complete, Final complete or Results without a final',async()=>{
  const {ahmed,lena}=await start();
  const decided=async(code:string)=>(await ok<RacesRead>(ahmed,'/api/races')).groups.find(group=>group.event.code===code)!.medalsDecided;
  const complete=(code:string,stage:string)=>call(lena,`/api/lead/events/${code}/complete-stage`,{stage,comment:'Out of time'});
  // 60m Hurdles, decided by time: every heat saved is not the medals.
  await heat(ahmed,'R7',1,[1,2],[1000,1100],steps);await heat(ahmed,'R7',2,[3,4],[1050,1150],steps);
  expect(await decided('R7')).toBe(false);
  expect((await complete('R7','event')).statusCode).toBe(200);
  expect(await decided('R7')).toBe(true);
  // 60m with a final: the heats complete and the final saved are not the medals; Final complete is.
  await heat(ahmed,'R4',1,[2001,2002],[1100,1200],steps);
  const made=await ok(lena,'/api/races',{eventCode:'R4',kind:'final'});
  // A final's check-in starts with nobody marked: both finalists are Here.
  const final=await ok(ahmed,`/api/races/${made.race.id}/absent`,{raceId:made.race.id,version:made.race.parts.runners.version,here:made.race.final!.entries.map(entry=>entry.finalEntryId),absent:[]});
  await done(ahmed,final,'runners');await done(ahmed,await order(ahmed,final,[2001,2002]),'positions');
  expect((await ok(ahmed,`/api/races/${final.race.id}`)).race.state).toBe('saved');
  expect(await decided('R4')).toBe(false);
  expect((await complete('R4','final')).statusCode).toBe(200);
  expect(await decided('R4')).toBe(true);
  // Results without a final.
  await heat(ahmed,'R5',1,[3001,3002,3003],[1100,1200,1300],steps);
  expect(await decided('R5')).toBe(false);
  expect((await complete('R5','no-final')).statusCode).toBe(200);
  expect(await decided('R5')).toBe(true);
});
test('Times expects every runner until the finishing order is saved, then only the finishers',async()=>{
  const {ahmed,tom}=await start();
  const made=await newHeat(ahmed,'R4',1),id=made.race.id;
  const checked=await ok(ahmed,`/api/races/${id}/check-in`,{raceId:id,version:1,runners:[{wristband:2001},{wristband:2002},{wristband:2003}]});
  const ordered=await ok(tom,`/api/races/${id}/order`,{raceId:id,version:checked.race.parts.finish.version,order:ids(checked,[2002,2001]),didNotFinish:ids(checked,[2003]),didNotRun:[],added:[]});
  expect(ordered.steps.times).toMatchObject({count:0,expected:3});
  const saved=(await done(tom,ordered,'positions')).json() as RaceFlowRead;
  expect(saved.steps.positions).toMatchObject({state:'done',count:3,expected:3,didNotFinish:1});
  expect(saved.steps.times).toMatchObject({count:0,expected:2});
  const list=await ok<RacesRead>(ahmed,'/api/races');
  expect(list.groups.find(group=>group.event.code==='R4')!.races[0].steps.times).toMatchObject({expected:2});
});

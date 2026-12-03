import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../src/server/app.js';
import type { RaceFlowRead } from '../src/shared/race-flow.js';
import type { EventResultsRead } from '../src/shared/lead-results.js';
import { signInOwner } from './support/sign-in.js';
import { raceSetup } from './support/races.js';
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`},...(body===undefined?{}:{payload:body as object})});
afterEach(async()=>{await app?.close();});
/**
 * Boy Cubs 60m (R3), three heats run and the final made, as in final-line-up.test.ts. Fastest first: 1023, 1066, 1088,
 * 1005, 1012, 1110 (the line-up), then 1135, 1047, 1031. Heat 2 holds 1066, 1005, 1110 and 1031.
 * A heat fix is the lead's disqualification of 1066, which is the second fastest.
 */
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'heat-fix-owner',resetTestDay:true});
  const people=await signInOwner(app,'heat-fix-owner','Owner');
  const volunteer=(await people.volunteer('Ahmed')).token,lead=(await people.lead('Aisha')).token,setup=raceSetup(app);
  const heats=[
    await setup.record(volunteer,'R3',[1023,1088,1012,1135],[901,925,948,977]),
    await setup.record(volunteer,'R3',[1066,1005,1110,1031],[912,939,961,1003]),
    await setup.record(volunteer,'R3',[1047,1101,1092],[990,1024,1048])
  ];
  const final=(await setup.makeFinal(lead,'R3')).race.id;
  const read=async()=>(await call(lead,'/api/lead/events/R3/results')).json() as EventResultsRead;
  const lineUp=async()=>{
    const {race}=(await call(volunteer,`/api/races/${final}`)).json() as RaceFlowRead,here=new Set(race.parts.runners.value!.map(runner=>runner.id));
    return race.final!.entries.map(entry=>[entry.wristband,here.has(entry.finalEntryId)?'here':entry.absent?'absent':null]);
  };
  const disqualify=async(wristband:number)=>{
    const heat=(await call(volunteer,`/api/races/${heats.find(heat=>heat.parts.runners.value!.some((runner:any)=>runner.wristband===wristband))!.id}`)).json() as RaceFlowRead;
    const entry=heat.race.parts.runners.value!.find((runner:any)=>runner.wristband===wristband)!;
    expect((await call(lead,`/api/lead/races/${heat.race.id}/runners/${entry.id}/disqualify`,{reason:'Two false starts'})).statusCode).toBe(200);
  };
  const update=async()=>call(lead,'/api/lead/events/R3/update-line-up',{expectedLeaving:(await read()).results.finalResults!.lineUpChange!.leaving.map(entry=>entry.finalEntryId),expectedJoining:(await read()).results.finalResults!.lineUpChange!.joining.map(row=>row.entryId)});
  return {volunteer,lead,setup,final,read,lineUp,disqualify,update};
}
const unmarked=(wristbands:number[])=>wristbands.map(wristband=>[wristband,null]);
test('a heat fix that moves the fastest 6 shows who leaves and joins, and one update brings the line-up in step with an audit note (plan piece 1)',async()=>{
  const {read,lineUp,disqualify,update}=await start();
  expect((await read()).results.finalResults!.lineUpChange).toBeNull();
  await disqualify(1066);
  const change=(await read()).results.finalResults!.lineUpChange!;
  expect([change.leaving.map(entry=>entry.heatWristband),change.joining.map(row=>row.wristband)]).toEqual([[1066],[1135]]);
  // Nothing moves until the lead taps.
  expect(await lineUp()).toEqual(unmarked([1023,1066,1088,1005,1012,1110]));
  const saved=await update();
  expect(saved.statusCode).toBe(200);
  expect(await lineUp()).toEqual(unmarked([1023,1088,1005,1012,1110,1135]));
  const after=saved.json() as EventResultsRead;
  expect(after.results.finalResults!.lineUpChange).toBeNull();
  expect(after.auditNotes.find(note=>note.action==='update-line-up')!.message).toBe("Aisha updated the Final's line-up after a heat fix: 1066 leaves the line-up; 1135 joins");
});
test('an update keeps the Here and Absent marks of finalists who stay and the runner called up for an absent finalist',async()=>{
  const {volunteer,lead,setup,read,lineUp,disqualify,update}=await start();
  await setup.attend(volunteer,'R3',[1023,1005],[1088]);
  const next=(await read()).results.finalResults!.nextCallUp!;
  expect((await call(lead,'/api/lead/events/R3/call-up',{expectedHeatEntryId:next.entryId})).statusCode).toBe(200);
  expect(next.wristband).toBe(1135);
  await disqualify(1066);
  // 1135 is already called up, so only 1066 leaves.
  const change=(await read()).results.finalResults!.lineUpChange!;
  expect([change.leaving.map(entry=>entry.heatWristband),change.joining]).toEqual([[1066],[]]);
  expect((await update()).statusCode).toBe(200);
  expect(await lineUp()).toEqual([[1023,'here'],[1088,'absent'],[1005,'here'],[1012,null],[1110,null],[1135,'here']]);
});
test('once the finishing order is recorded a heat fix offers no update and the server refuses one',async()=>{
  const {volunteer,lead,setup,read,lineUp,disqualify}=await start();
  await setup.attend(volunteer,'R3');
  await setup.order(volunteer,'R3',[1023,1066,1088,1005,1012,1110]);
  const before=await lineUp();
  await disqualify(1066);
  expect((await read()).results.finalResults!.lineUpChange).toBeNull();
  const refused=await call(lead,'/api/lead/events/R3/update-line-up',{expectedLeaving:[],expectedJoining:[]});
  expect([refused.statusCode,refused.json()]).toEqual([409,{message:"The final's finishing order is recorded - its line-up stays"}]);
  expect(await lineUp()).toEqual(before);
});
test('an update from a callout that has since moved is refused and changes nothing',async()=>{
  const {lead,read,lineUp,disqualify}=await start();
  await disqualify(1066);
  const refused=await call(lead,'/api/lead/events/R3/update-line-up',{expectedLeaving:[],expectedJoining:['an-old-entry']});
  expect([refused.statusCode,refused.json()]).toEqual([409,{message:'The line-up change has moved - check it again'}]);
  expect(await lineUp()).toEqual(unmarked([1023,1066,1088,1005,1012,1110]));
  expect((await read()).results.finalResults!.lineUpChange).not.toBeNull();
});
test('a volunteer cannot update the line-up',async()=>{
  const {volunteer,disqualify}=await start();
  await disqualify(1066);
  expect((await call(volunteer,'/api/lead/events/R3/update-line-up',{expectedLeaving:[],expectedJoining:[]})).statusCode).toBe(403);
});

test('a heat fix that leaves the heats and the line-up in step is refused as already matching',async()=>{
  const {lead}=await start();
  const refused=await call(lead,'/api/lead/events/R3/update-line-up',{expectedLeaving:[],expectedJoining:[]});
  expect([refused.statusCode,refused.json()]).toEqual([409,{message:'The line-up already matches the heats'}]);
});
test('a callout from before a second fix that changed only who leaves is refused',async()=>{
  const {volunteer,lead,setup,read,lineUp,disqualify}=await start();
  await setup.attend(volunteer,'R3',[1023,1066,1005,1012],[1088,1110]);
  // 1135 and 1047 are called up for 1088 and 1110, so a fix to either leaves nobody to join.
  for(let calls=0;calls<2;calls++) await call(lead,'/api/lead/events/R3/call-up',{expectedHeatEntryId:(await read()).results.finalResults!.nextCallUp!.entryId});
  const before=await lineUp();
  await disqualify(1088);
  const old=(await read()).results.finalResults!.lineUpChange!;
  expect([old.leaving.map(entry=>entry.heatWristband),old.joining]).toEqual([[1088],[]]);
  await disqualify(1110);
  const next=(await read()).results.finalResults!.lineUpChange!;
  expect([next.leaving.map(entry=>entry.heatWristband),next.joining]).toEqual([[1088,1110],[]]);
  const refused=await call(lead,'/api/lead/events/R3/update-line-up',{expectedLeaving:old.leaving.map(entry=>entry.finalEntryId),expectedJoining:[]});
  expect([refused.statusCode,refused.json()]).toEqual([409,{message:'The line-up change has moved - check it again'}]);
  expect(await lineUp()).toEqual(before);
});
test('an Absent leaver is replaced by the next fastest with no free place left; a later Absent mark on a finalist who stays offers the call-up',async()=>{
  const {volunteer,setup,read,lineUp,disqualify,update}=await start();
  await setup.attend(volunteer,'R3',[1023,1066,1005,1012,1110],[1088]);
  await disqualify(1088);
  expect((await update()).statusCode).toBe(200);
  expect(await lineUp()).toEqual([[1023,'here'],[1066,'here'],[1005,'here'],[1012,'here'],[1110,'here'],[1135,null]]);
  const none=(await read()).results.finalResults!;
  expect([none.vacancy,none.lineUpChange]).toEqual([null,null]);
  await setup.attend(volunteer,'R3',[1023,1066,1005,1110,1135],[1012]);
  const offered=(await read()).results.finalResults!;
  expect([offered.vacancy!.heatWristband,offered.nextCallUp!.wristband]).toEqual([1012,1047]);
});
test('a leaver after a call-up: seeds stay one each, so the Absent finalist keeps its free place and the next call-up is offered',async()=>{
  const {volunteer,lead,setup,read,disqualify,update}=await start();
  await setup.attend(volunteer,'R3',[1023,1066,1005,1012,1110],[1088]);
  await call(lead,'/api/lead/events/R3/call-up',{expectedHeatEntryId:(await read()).results.finalResults!.nextCallUp!.entryId});
  await disqualify(1012);
  expect((await update()).statusCode).toBe(200);
  const final=(await read()).results.finalResults!;
  expect(final.entries.map(entry=>[entry.heatWristband,entry.seed])).toEqual([[1023,1],[1066,2],[1088,3],[1005,4],[1110,5],[1135,6]]);
  // 5 runners and the Absent 1088: its place is free, so 1047 is offered.
  expect([final.vacancy!.heatWristband,final.nextCallUp!.wristband]).toEqual([1088,1047]);
});

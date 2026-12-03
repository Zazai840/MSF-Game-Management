import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import readExcelFile from 'read-excel-file/node';
import { createApp } from '../src/server/app.js';
import type { EventResultsRead,ResultsGridRead } from '../src/shared/lead-results.js';
import { signInOwner } from './support/sign-in.js';
import { raceSetup } from './support/races.js';
/**
 * The scoring team's Added mark (plan piece 5): one shared mark per event that its confirmed medals are in the scoring
 * database. It reads Changed since added when the medals are corrected or reopened, and the Day export's Input - Running sheet has an Added column.
 */
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
afterEach(async()=>{await app?.close();});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'added-owner',resetTestDay:true});
  const people=await signInOwner(app,'added-owner','Owner');
  const volunteer=(await people.volunteer('Ahmed')).token as string,lead=(await people.lead('Aisha')).token as string,otherLead=(await people.lead('Bilal')).token as string;
  const setup=raceSetup(app);
  // Boy Beavers 60m Hurdles (R7), timed: one heat saved, medals confirmed.
  await setup.record(volunteer,'R7',[1,2],[1000,1100]);
  const confirm=async()=>expect((await call(lead,'/api/lead/events/R7/complete-stage',{stage:'event'})).statusCode).toBe(200);
  const read=async(token:string)=>(await call(token,'/api/lead/events/R7/results')).json() as EventResultsRead;
  const card=async(token:string)=>((await call(token,'/api/lead/results')).json() as ResultsGridRead).groups.flatMap(group=>group.events).find(item=>item.event.code==='R7')!;
  const exported=async()=>{
    expect((await call(lead,'/api/lead/results')).statusCode).toBe(200);
    const sheets=await readExcelFile((await call(lead,'/api/day/export',{})).rawPayload);
    const rows=sheets.find(sheet=>sheet.sheet==='Input - Running')!.data;
    return {header:rows[0]![35],cell:rows.find(row=>row[0]==='R7')![35]};
  };
  return {volunteer,lead,otherLead,setup,confirm,read,card,exported};
}
test('a lead marks confirmed medals Added and another lead sees it, on the event and on its Results card, until the mark is taken off',async()=>{
  const {lead,otherLead,confirm,read,card}=await start();
  await confirm();
  expect((await read(otherLead)).results.added.state).toBe('to-add');
  const marked=await call(lead,'/api/lead/events/R7/added',{added:true});
  expect(marked.statusCode).toBe(200);
  expect((await read(otherLead)).results.added.state).toBe('added');
  expect((await card(otherLead)).added.state).toBe('added');
  expect((await read(otherLead)).auditNotes[0]).toMatchObject({action:'mark-added',message:'Aisha marked the medals Added'});
  // Pressing it again, as a second lead might at the same moment, changes nothing and adds no note.
  const notes=(await read(lead)).auditNotes.length;
  expect((await call(otherLead,'/api/lead/events/R7/added',{added:true})).statusCode).toBe(200);
  expect((await read(lead)).auditNotes).toHaveLength(notes);
  expect((await call(otherLead,'/api/lead/events/R7/added',{added:false})).statusCode).toBe(200);
  expect((await read(lead)).results.added.state).toBe('to-add');
});
test('medals that are not confirmed cannot be marked Added, and a volunteer cannot mark them',async()=>{
  const {volunteer,lead,confirm,read}=await start();
  const early=await call(lead,'/api/lead/events/R7/added',{added:true});
  expect(early.statusCode).toBe(409);expect(early.json().message).toBe('Confirm the medals first');
  await confirm();
  expect((await call(volunteer,'/api/lead/events/R7/added',{added:true})).statusCode).toBe(403);
  expect((await call(lead,'/api/lead/events/R7/added',{added:'yes'})).statusCode).toBe(400);
  expect((await read(lead)).results.added.state).toBe('to-add');
});
test('the mark names who added the medals and when, and reopening the medals leaves it as Changed since added, even when they are confirmed again unchanged',async()=>{
  const {lead,confirm,read,card,exported}=await start();
  await confirm();
  await call(lead,'/api/lead/events/R7/added',{added:true});
  const {added}=(await read(lead)).results;
  expect(added).toMatchObject({state:'added',by:'Aisha'});
  expect(Date.parse((added as {at:string}).at)).toBeGreaterThan(0);
  await call(lead,'/api/lead/events/R7/reopen-stage',{stage:'event',comment:'Look again'});
  // Reopened, the medals are not confirmed: nothing to add yet. Confirmed again, the old Added is not trusted.
  expect((await read(lead)).results.added).toEqual({state:'to-add'});
  await confirm();
  expect((await read(lead)).results.added).toEqual({state:'changed'});
  expect((await card(lead)).added).toEqual({state:'changed'});
  expect(await exported()).toEqual({header:'Added',cell:null});
  await call(lead,'/api/lead/events/R7/added',{added:true});
  expect((await read(lead)).results.added.state).toBe('added');
});
test('a correction that changes the confirmed medals reads Changed since added until the scorer marks them again',async()=>{
  const {lead,confirm,read,exported}=await start();
  await confirm();
  await call(lead,'/api/lead/events/R7/added',{added:true});
  const heat=(await read(lead)).results.races[0]!.race.id;
  const first=(await call(lead,`/api/lead/races/${heat}`)).json().race.parts.runners.value[0].id as string;
  expect((await call(lead,`/api/lead/races/${heat}/runners/${first}/correct-number`,{expectedWristband:1,wristband:77,keepWarnings:true})).statusCode).toBe(200);
  const changed=await read(lead);
  expect(changed.results.inputRunning?.first).toBe(77);
  expect(changed.results.added).toEqual({state:'changed'});
  expect(await exported()).toEqual({header:'Added',cell:null});
  await call(lead,'/api/lead/events/R7/added',{added:true});
  expect((await read(lead)).results.added.state).toBe('added');
});
test('the Day export marks Added events Yes in the Added column of Input - Running',async()=>{
  const {lead,confirm,exported}=await start();
  await confirm();
  expect(await exported()).toEqual({header:'Added',cell:null});
  await call(lead,'/api/lead/events/R7/added',{added:true});
  expect(await exported()).toEqual({header:'Added',cell:'Yes'});
});

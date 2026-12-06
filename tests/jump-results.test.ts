import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import readExcelFile from 'read-excel-file/node';
import { createApp } from '../src/server/app.js';
import type { ZoneEvent } from '../src/shared/day.js';
import type { Attempt } from '../src/shared/high-jump.js';
import { jumpEventResults,jumpRowPlace,tieOrder,type JumpEventRead,type JumpResultsRead } from '../src/shared/jump-results.js';
import type { JumpEntry } from '../src/shared/jump-tries.js';
import { signInOwner } from './support/sign-in.js';
// Intent: a lead checks a jumping event's results, settles each tie that touches a medal place (the captain chose "a lead settles each tie, as for
// running"), confirms the medals and marks them Added, and the Day export adds an Input - Jumping sheet in Input - Running's columns (J, M, P).
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
afterEach(async()=>{await app?.close();});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'jump-results-owner',resetTestDay:true});
  const people=await signInOwner(app,'jump-results-owner','Owner');
  return {recorder:(await people.volunteer('Ahmed')).token as string,lead:(await people.lead('Aisha')).token as string,other:(await people.lead('Bilal')).token as string};
}
const record=async(token:string,code:string,wristband:number,...tries:Array<number|null>)=>{
  for(const [index,value] of tries.entries()) expect((await call(token,`/api/jumping/${code}/tries`,{wristband,try:index+1,...(value===null?{foul:true}:{value})})).statusCode).toBe(200);
};
const read=async(token:string,code:string)=>(await call(token,`/api/lead/jumping/events/${code}/results`)).json() as JumpEventRead;
// J8 is Long Jump, Girl Cubs (wristbands 2000-2999).
const event:ZoneEvent={id:'e',code:'J8',name:'Long Jump',section:'Girl Cubs',format:'timed',enabled:true,type:'races',relay:false,zone:'jumping',measure:'cm'};
const entry=(wristband:number,...values:Array<number|null>):JumpEntry=>({wristband,tries:values.map((value,index)=>({n:(index+1) as 1|2,value,warnings:[],by:'x',at:''}))});
const facts=(entries:JumpEntry[],settlements:Parameters<typeof jumpEventResults>[0]['settlements']=[],completed=false)=>({event,entries,attempts:[],bar:null,completed,added:null,settlements});
test('the best try ranks highest first; a tie that touches a medal place is open, a tie below 3rd is not, and no mark gets no medal',()=>{
  const results=jumpEventResults(facts([entry(2001,300,310),entry(2002,310),entry(2003,290,null),entry(2004,250),entry(2005,250),entry(2006,null,null)]));
  expect(results.ties).toEqual([{id:'310|2001,2002',place:1,best:310,wristbands:[2001,2002],impact:'medals:1,2'}]);
  expect(results.mustSettleFirst).toEqual(['Tie for 1st: 2001, 2002 (310 cm)']);
  expect(results.rows.map(row=>[row.wristband,row.place,jumpRowPlace(row)])).toEqual([[2001,1,'1st (tied)'],[2002,1,'1st (tied)'],[2003,3,'3rd'],[2004,4,'4th (tied)'],[2005,4,'4th (tied)'],[2006,null,'No mark']]);
  expect(results.podium).toBeNull();
});
test("a lead's order for exactly the tied children settles it: they take 1st and 2nd in that order, and the rest keep their places",()=>{
  const entries=[entry(2001,310),entry(2002,310),entry(2003,290),entry(2006,null,null)];
  const settled=jumpEventResults(facts(entries,[{tieId:'310|2001,2002',outcome:'decided',order:tieOrder('e',[2002,2001]),impact:'medals:1,2'}]));
  expect(settled.ties).toEqual([]);
  expect(settled.podium).toEqual({eventCode:'J8',first:2002,second:2001,third:2003});
  expect(settled.rows.map(row=>jumpRowPlace(row))).toEqual(['1st','2nd','3rd','No mark']);
  // A try corrected after the order was saved changes who is tied, so that order no longer applies.
  const changed=jumpEventResults(facts([entry(2001,310),entry(2002,320),entry(2003,310)],[{tieId:'310|2001,2002',outcome:'decided',order:tieOrder('e',[2002,2001]),impact:'medals:1,2'}]));
  expect(changed.ties.map(tie=>tie.id)).toEqual(['310|2001,2003']);
});
test('a tie for 3rd names only the medal place it decides, and fewer than 3 children leave the other medals empty',()=>{
  const results=jumpEventResults(facts([entry(2001,300),entry(2002,280),entry(2003,280),entry(2004,280)]));
  expect(results.ties).toEqual([{id:'280|2002,2003,2004',place:2,best:280,wristbands:[2002,2003,2004],impact:'medals:2,3'}]);
  expect(jumpEventResults(facts([entry(2001,300)])).podium).toEqual({eventCode:'J8',first:2001,second:null,third:null});
  expect(jumpEventResults(facts([entry(2001,null,null)])).podium).toEqual({eventCode:'J8',first:null,second:null,third:null});
});
test('High Jump ranks by the highest cleared height, whoever is still in or out',()=>{
  const high:ZoneEvent={...event,code:'J11',name:'High Jump',section:'Boy Scouts',measure:'height'};
  const mark=(wristband:number,height:number,cleared:boolean):Attempt=>({wristband,height,cleared});
  const attempts=[mark(3118,110,true),mark(3071,110,true),mark(3169,110,true),mark(3118,115,true),mark(3071,115,true),mark(3169,115,false),mark(3169,115,false),mark(3118,120,false),mark(3071,120,true)];
  const results=jumpEventResults({...facts([]),event:high,attempts,bar:120});
  expect(results.podium).toEqual({eventCode:'J11',first:3071,second:3118,third:3169});
  expect(results.rows.map(row=>row.line)).toEqual(['Best 120 cm · still in','Best 115 cm · still in','Best 110 cm · out']);
  expect(results.worthALook).toEqual(['2 still in at 120 cm. Their best may rise.']);
});
test('a lead reads the results, settles the tie with a comment, confirms the medals, and a recorder cannot',async()=>{
  const {recorder,lead,other}=await start();
  await record(recorder,'J8',2001,300,310);await record(recorder,'J8',2002,310,null);await record(recorder,'J8',2003,290);
  expect((await call(recorder,'/api/lead/jumping/results')).statusCode).toBe(403);
  const list=(await call(lead,'/api/lead/jumping/results')).json() as JumpResultsRead;
  expect(list.groups.map(group=>group.name)).toEqual(['Speed Bounce','Long Jump','High Jump']);
  expect(list.groups[1]!.events.find(item=>item.event.code==='J8')!.results.section).toBe('Action required');
  const open=await read(lead,'J8');
  expect(open.results.worthALook).toEqual(['2003 has try 1 only.']);
  const tieId=open.results.ties[0]!.id;
  const refused=await call(lead,'/api/lead/jumping/events/J8/confirm-medals',{});
  expect(refused.statusCode).toBe(409);expect(refused.json().mustSettleFirst).toEqual(['Tie for 1st: 2001, 2002 (310 cm)']);
  expect((await call(lead,'/api/lead/jumping/events/J8/settle-tie',{tieId,order:[2002,2001]})).statusCode).toBe(400);
  expect((await call(lead,'/api/lead/jumping/events/J8/settle-tie',{tieId,order:[2002,2003],comment:'Jump-off'})).statusCode).toBe(400);
  expect((await call(recorder,'/api/lead/jumping/events/J8/settle-tie',{tieId,order:[2002,2001],comment:'x'})).statusCode).toBe(403);
  const settled=await call(lead,'/api/lead/jumping/events/J8/settle-tie',{tieId,order:[2002,2001],comment:'Jump-off: 2002 won'});
  expect(settled.statusCode).toBe(200);
  expect((await call(other,'/api/lead/jumping/events/J8/settle-tie',{tieId,order:[2001,2002],comment:'again'})).statusCode).toBe(409);
  expect((await call(other,'/api/lead/jumping/events/J8/confirm-medals',{})).statusCode).toBe(200);
  const confirmed=await read(lead,'J8');
  expect(confirmed.results.inputJumping).toEqual({eventCode:'J8',first:2002,second:2001,third:2003});
  expect(confirmed.auditNotes.map(note=>note.message)).toEqual(['Bilal confirmed the medals in J8','Aisha decided the tie for 1st at 310 cm in J8: 2002 then 2001 - Jump-off: 2002 won']);
  expect((await call(lead,'/api/lead/jumping/events/J8/confirm-medals',{})).statusCode).toBe(409);
});
test("a lead's Home Action required count includes an open jumping tie (one lead code leads both zones)",async()=>{
  const {recorder,lead}=await start();
  const count=async()=>(await call(lead,'/api/home')).json().actionRequired as number;
  const before=await count();
  await record(recorder,'J8',2001,310);await record(recorder,'J8',2002,310);
  expect(await count()).toBe(before+1);
});
test('Added: refused before the medals are confirmed, shared once marked, Changed since added after a try is corrected, and reopening needs a comment',async()=>{
  const {recorder,lead,other}=await start();
  await record(recorder,'J8',2001,300,310);await record(recorder,'J8',2002,290);
  const added=(token:string,value:boolean)=>call(token,'/api/lead/jumping/events/J8/added',{added:value});
  expect((await added(lead,true)).statusCode).toBe(409);
  expect((await call(lead,'/api/lead/jumping/events/J8/confirm-medals',{})).statusCode).toBe(200);
  expect((await added(lead,true)).statusCode).toBe(200);
  expect((await read(other,'J8')).results.added).toMatchObject({state:'added',by:'Aisha'});
  expect((await call(lead,'/api/lead/jumping/results')).json().groups[1].events.find((item:{event:{code:string}})=>item.event.code==='J8').results.section).toBe('Added');
  // A lead corrects 2002's try 1 so they take first place: the medals changed under the mark.
  expect((await call(lead,'/api/jumping/J8/correct',{wristband:2002,tries:[{try:1,value:320}]})).statusCode).toBe(200);
  expect((await read(lead,'J8')).results.added.state).toBe('changed');
  expect((await call(lead,'/api/lead/jumping/events/J8/reopen-medals',{})).statusCode).toBe(400);
  expect((await call(lead,'/api/lead/jumping/events/J8/reopen-medals',{comment:'Try 2 was wrong'})).statusCode).toBe(200);
  expect((await read(lead,'J8')).results).toMatchObject({completed:false,inputJumping:null,added:{state:'to-add'}});
});
test("the Day export's Input - Jumping sheet has Input - Running's columns: the event code, then the 1st, 2nd and 3rd wristbands in J, M and P and Yes once Added; All results lists the children",async()=>{
  const {recorder,lead}=await start();
  await record(recorder,'J8',2001,300,310);await record(recorder,'J8',2002,290,null);await record(recorder,'J8',2003,null,null);
  await record(recorder,'J4',2100,41,38);
  expect((await call(lead,'/api/lead/jumping/events/J8/confirm-medals',{})).statusCode).toBe(200);
  expect((await call(lead,'/api/lead/jumping/events/J8/added',{added:true})).statusCode).toBe(200);
  const sheets=await readExcelFile((await call(lead,'/api/day/export',{})).rawPayload);
  const jumping=sheets.find(sheet=>sheet.sheet==='Input - Jumping')!.data;
  expect(jumping[0]!.length).toBe(36);
  expect(jumping[0]![9]).toBe('1st');expect(jumping[0]![12]).toBe('2nd');expect(jumping[0]![15]).toBe('3rd');expect(jumping[0]![35]).toBe('Added');
  expect(jumping.slice(1).map(row=>[row[0],row[9],row[12],row[15],row[35]])).toEqual([['J8',2001,2002,null,'Yes']]);
  const all=sheets.find(sheet=>sheet.sheet==='All results')!.data.filter(row=>row[0]==='J8').map(row=>[row[4],row[9],row[10]]);
  expect(all).toEqual([[2001,1,'300 cm · 310 cm'],[2002,2,'290 cm · Foul'],[2003,null,'Foul · Foul']]);
  const audit=sheets.find(sheet=>sheet.sheet==='Audit notes')!.data.slice(1).map(row=>[row[0],row[3]]);
  expect(audit).toEqual(expect.arrayContaining([['J8','Aisha confirmed the medals in J8'],['J8','Aisha marked the medals Added']]));
});
// Rule (the rulebooks' top 3 per section, and the Day export holding one child for each of 1st, 2nd and 3rd): a jumping event never shows a podium while a tie
// touching a medal place is open, and once none is open its 1st, 2nd and 3rd are three different children taken from the highest bests down, with no child without a mark ahead of one with.
// Bounded check: every set of 1 to 5 children whose best is none (null) or 1 to 3 (4^5 sets at most, with ties and with places past 3rd), each left open and then settled in the order of the tied wristbands, reversed.
test('bounded: for every set of up to 5 children, the podium is withheld exactly while a tie touches a medal place, else the top 3 by best, each child once',()=>{
  let sets=0,withheld=0;
  for(let count=1;count<=5;count++) for(let code=0;code<4**count;code++) {
    const bests=Array.from({length:count},(_,index)=>{const digit=Math.floor(code/4**index)%4;return digit===0?null:digit;});
    const entries=bests.map((best,index)=>entry(2001+index,...(best===null?[null]:[best])));
    // Worked out from the rule: a best shared by 2 or more children is open when fewer than 3 children beat it.
    const beating=(best:number)=>bests.filter(other=>other!==null && other>best).length;
    const tied=[...new Set(bests.filter((best):best is number=>best!==null && bests.filter(other=>other===best).length>1 && beating(best)<3))];
    const open=jumpEventResults(facts(entries));
    expect(open.ties.length,`bests ${bests}`).toBe(tied.length);
    expect(open.podium===null,`bests ${bests}`).toBe(tied.length>0);
    const settlements=open.ties.map(tie=>({tieId:tie.id,outcome:'decided' as const,order:tieOrder('e',[...tie.wristbands].reverse()),impact:tie.impact}));
    const settled=jumpEventResults(facts(entries,settlements));
    expect(settled.ties,`bests ${bests}`).toEqual([]);
    const podium=settled.podium!,given=[podium.first,podium.second,podium.third];
    const marked=bests.map((best,index)=>({best,wristband:2001+index})).filter(child=>child.best!==null);
    // The 3 highest bests, whoever holds them: the podium's bests, in order, are the top 3 of all the bests.
    expect(given.filter(wristband=>wristband!==null).map(wristband=>bests[wristband!-2001]),`bests ${bests}`).toEqual(marked.map(child=>child.best).sort((a,b)=>b!-a!).slice(0,3));
    expect(new Set(given.filter(wristband=>wristband!==null)).size,`bests ${bests}`).toBe(given.filter(wristband=>wristband!==null).length);
    expect(given.filter(wristband=>wristband!==null).length,`bests ${bests}`).toBe(Math.min(3,marked.length));
    sets++;if(tied.length) withheld++;
  }
  expect([sets,withheld]).toEqual([1364,expect.any(Number)]);
});

// Intent: recording stops once a lead confirms the medals, as on a running event (the captain chose "stop recording after confirmation, as running does").
test('after the medals are confirmed a recorder cannot add a try, and a lead cannot correct one into a tie for a medal place until they reopen',async()=>{
  const {recorder,lead}=await start();
  await record(recorder,'J8',2001,300);await record(recorder,'J8',2002,290);
  expect((await call(lead,'/api/lead/jumping/events/J8/confirm-medals',{})).statusCode).toBe(200);
  const late=await call(recorder,'/api/jumping/J8/tries',{wristband:2003,try:1,value:250});
  expect(late.statusCode).toBe(409);expect(late.json().message).toBe('The medals for J8 are confirmed. Ask a lead to reopen them before changing a try.');
  const tie=await call(lead,'/api/jumping/J8/correct',{wristband:2002,tries:[{try:1,value:300}]});
  expect(tie.statusCode).toBe(409);expect(tie.json().message).toBe('That would open a tie for a medal place in J8. Reopen the medals first, then change it.');
  expect((await read(lead,'J8')).results.inputJumping).toEqual({eventCode:'J8',first:2001,second:2002,third:null});
  expect((await call(lead,'/api/jumping/J8/correct',{wristband:2002,tries:[{try:1,value:295}]})).statusCode).toBe(200);
  expect((await call(lead,'/api/lead/jumping/events/J8/reopen-medals',{comment:'Late child'})).statusCode).toBe(200);
  expect((await call(recorder,'/api/jumping/J8/tries',{wristband:2003,try:1,value:250})).statusCode).toBe(200);
});
// Intent: a lead can take back or flip any High Jump try, with a comment (the captain chose "a lead can take back or flip any try"), and recording stops once the medals are confirmed.
test('High Jump: a lead flips or takes back any try with a comment and an audit note; out is worked out again; a try that could not have followed is refused; confirmed medals lock recording',async()=>{
  const {recorder,lead}=await start();
  const jump=(token:string,path:string,body?:unknown)=>call(token,`/api/jumping/J12/high-jump/${path}`,body);
  const fix=(body:object)=>jump(lead,'correct',body);
  await jump(recorder,'bar',{height:110});
  for(const cleared of [true,false,false]) await jump(recorder,'mark',{wristband:cleared?4118:4071,cleared});
  await jump(recorder,'bar',{height:115});
  await jump(recorder,'mark',{wristband:4118,cleared:false});await jump(recorder,'mark',{wristband:4118,cleared:false});
  const attemptsOf=async(wristband:number)=>(await call(recorder,'/api/jumping/J12/high-jump')).json().attempts.filter((attempt:Attempt)=>attempt.wristband===wristband);
  expect((await fix({wristband:4118,n:2,cleared:true,comment:'x'})).statusCode).toBe(409);
  expect((await jump(recorder,'correct',{wristband:4118,n:2,remove:true,comment:'x'})).statusCode).toBe(403);
  expect((await fix({wristband:4118,n:2,remove:true})).statusCode).toBe(400);
  expect((await fix({wristband:4118,n:9,remove:true,comment:'x'})).statusCode).toBe(404);
  expect((await fix({wristband:4118,n:2,cleared:false,comment:'x'})).statusCode).toBe(409);
  // 4071 is out after 2 fails at 110. Flipping their 1st to cleared would leave a fail after a clear at the same bar; flipping the 2nd leaves fail then clear, so they are no longer out.
  expect((await fix({wristband:4071,n:1,cleared:true,comment:'Wrong tap'})).statusCode).toBe(409);
  expect((await fix({wristband:4071,n:2,cleared:true,comment:'Wrong tap'})).statusCode).toBe(200);
  expect((await attemptsOf(4071)).map((attempt:Attempt)=>attempt.cleared)).toEqual([false,true]);
  // Taking back 4118's 2nd try leaves them with one fail at 115, so they are no longer out.
  const taken=await fix({wristband:4118,n:3,remove:true,comment:'Wrong wristband'});
  expect(taken.statusCode).toBe(200);
  expect((await attemptsOf(4118)).map((attempt:Attempt)=>attempt.cleared)).toEqual([true,false]);
  expect((await jump(recorder,'mark',{wristband:4118,cleared:true})).statusCode).toBe(200);
  expect((await read(lead,'J12')).auditNotes.map(note=>note.message)).toEqual(["Aisha took back 4118's try at 115 cm (failed) in J12 High Jump","Aisha changed 4071's try at 110 cm from failed to cleared in J12 High Jump"]);
  // Confirmed medals stop recording.
  expect((await call(lead,'/api/lead/jumping/events/J12/confirm-medals',{})).statusCode).toBe(200);
  expect((await jump(recorder,'bar',{height:120})).json().message).toBe('The medals for J12 are confirmed. Ask a lead to reopen them before changing a try.');
  expect((await jump(recorder,'mark',{wristband:4118,cleared:true})).statusCode).toBe(409);
  expect((await jump(recorder,'undo',{wristband:4118})).statusCode).toBe(409);
});

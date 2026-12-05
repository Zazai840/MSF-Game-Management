import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import readExcelFile from 'read-excel-file/node';
import { createApp } from '../src/server/app.js';
import { jumpBoard,topThree,type JumpEntry,type JumpingRead } from '../src/shared/jump-tries.js';
import { signInOwner } from './support/sign-in.js';
// Intent: the Jumping Zone's tries screen (Speed Bounce J1-J4, Long Jump J5-J10): a recorder types a wristband then each of 2 tries (a value or Foul),
// the best try ranks highest first, a warning needs Fix or Keep, and a lead corrects a try with an audit note.
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`},...(body===undefined?{}:{payload:body as object})});
afterEach(async()=>{await app?.close();});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'jump-owner',resetTestDay:true});
  const people=await signInOwner(app,'jump-owner','Owner');
  const recorder=(await people.volunteer('Ahmed')).token,lead=(await people.lead('Aisha')).token;
  return {recorder,lead,owner:people.owner.token as string};
}
const record=(token:string,code:string,wristband:number,n:number,value:number|null,keep=false)=>call(token,`/api/jumping/${code}/tries`,{wristband,try:n,...(value===null?{foul:true}:{value}),...(keep?{keep:true}:{})});
const read=async(token:string,code:string)=>(await call(token,`/api/jumping/${code}`)).json() as JumpingRead;
const values=(read:JumpingRead,wristband:number)=>read.entries.find(entry=>entry.wristband===wristband)?.tries.map(item=>item.value);
// J8 is Long Jump for Girl Cubs: wristbands 2000-2999. J4 is Speed Bounce for Girl Cubs.
test('a recorder types a wristband then 2 tries; the best try counts and the board ranks highest first, ties sharing a place',async()=>{
  const {recorder}=await start();
  expect((await record(recorder,'J8',2050,1,180)).statusCode).toBe(200);
  expect((await record(recorder,'J8',2050,2,210)).statusCode).toBe(200);
  await record(recorder,'J8',2051,1,230);await record(recorder,'J8',2051,2,null);
  await record(recorder,'J8',2052,1,230);await record(recorder,'J8',2052,2,100);
  await record(recorder,'J8',2053,1,null);const second=await record(recorder,'J8',2053,2,null);
  const board=jumpBoard((second.json() as JumpingRead).entries);
  expect(board.map(row=>[row.wristband,row.best,row.place,row.tied])).toEqual([[2051,230,1,true],[2052,230,1,true],[2050,210,3,false],[2053,null,null,false]]);
  expect(topThree(board).map(row=>row.wristband)).toEqual([2051,2052,2050]);
  expect((await read(recorder,'J8')).event).toMatchObject({code:'J8',name:'Long Jump',section:'Girl Cubs',measure:'cm'});
});
test('Speed Bounce counts jumps in the same way: a count is a value, and a foul is not a count',async()=>{
  const {recorder}=await start();
  await record(recorder,'J4',2100,1,41);await record(recorder,'J4',2100,2,38);
  expect(values(await read(recorder,'J4'),2100)).toEqual([41,38]);
});
test('a try sent again with the same value changes nothing; another value is refused and names who recorded it; a third try is refused',async()=>{
  const {recorder,lead}=await start();
  await record(recorder,'J8',2050,1,180);
  const revision=(await read(recorder,'J8')).revision;
  expect((await record(recorder,'J8',2050,1,180)).statusCode).toBe(200);
  expect((await read(recorder,'J8')).revision).toBe(revision);
  const other=await record(lead,'J8',2050,1,190);
  expect(other.statusCode).toBe(409);expect(other.json().message).toBe('2050 already has try 1: 180 cm, recorded by Ahmed. Ask a lead to change it.');
  await record(recorder,'J8',2050,2,200);
  expect((await record(recorder,'J8',2050,2,null)).json().message).toBe('2050 already has try 2: 200 cm, recorded by Ahmed. Ask a lead to change it.');
  const third=await call(recorder,'/api/jumping/J8/tries',{wristband:2050,try:3,value:1});
  expect(third.statusCode).toBe(400);expect(third.json().message).toBe('Choose try 1 or try 2');
  expect(values(await read(recorder,'J8'),2050)).toEqual([180,200]);
});
test('try 2 needs try 1 first, and a value must be a whole number',async()=>{
  const {recorder}=await start();
  const early=await record(recorder,'J8',2050,2,200);
  expect(early.statusCode).toBe(409);expect(early.json().message).toBe('2050 has no try 1 yet. Record try 1 first.');
  for(const value of [-5,12.5,'abc',10000,null]) {
    const refused=await call(recorder,'/api/jumping/J8/tries',{wristband:2050,try:1,value});
    expect(refused.statusCode,String(value)).toBe(400);
  }
  expect((await read(recorder,'J8')).entries).toEqual([]);
});
test('a wrong-section wristband or an unusual value is saved only with Keep, and the kept warning stays on the try',async()=>{
  const {recorder}=await start();
  const held=await record(recorder,'J8',1050,1,200);
  expect(held.statusCode).toBe(409);expect(held.json().message).toBe('Choose Fix or Keep for the warning first');
  expect((await read(recorder,'J8')).entries).toEqual([]);
  expect((await record(recorder,'J8',1050,1,200,true)).statusCode).toBe(200);
  expect((await read(recorder,'J8')).entries[0]!.tries[0]!.warnings).toEqual([{kind:'wrong-section',message:'1050 belongs to Boy Cubs - this race is Girl Cubs',kept:true}]);
  // Long Jump under 40 or over 600 cm is unusual; try 2 of the same child has only the value to check.
  expect((await record(recorder,'J8',1050,2,700)).statusCode).toBe(409);
  const kept=await record(recorder,'J8',1050,2,700,true);
  expect(kept.statusCode).toBe(200);
  expect((kept.json() as JumpingRead).entries[0]!.tries[1]!.warnings.map(warning=>warning.kind)).toEqual(['unusual-value']);
  expect((await record(recorder,'J4',2100,1,300)).json().message).toBe('Choose Fix or Keep for the warning first');
});
test('only Speed Bounce and Long Jump are recorded by tries: High Jump and running events are refused',async()=>{
  const {recorder}=await start();
  const high=await record(recorder,'J11',3050,1,150);
  expect(high.statusCode).toBe(400);expect(high.json().message).toBe('High Jump is not recorded by tries');
  expect((await record(recorder,'R1',50,1,5)).statusCode).toBe(404);
  expect((await call(recorder,'/api/jumping/J99')).statusCode).toBe(404);
});
test('a lead corrects a try and a wristband; each change leaves an audit note with the lead and comment, and a recorder cannot',async()=>{
  const {recorder,lead,owner}=await start();
  await record(recorder,'J8',2050,1,180);await record(recorder,'J8',2050,2,210);await record(recorder,'J8',2060,1,150);
  expect((await call(recorder,'/api/jumping/J8/correct',{wristband:2050,tries:[{try:1,value:190}]})).statusCode).toBe(403);
  const fixed=await call(lead,'/api/jumping/J8/correct',{wristband:2050,tries:[{try:1,foul:true},{try:2,value:215}],comment:'Misheard'});
  expect(fixed.statusCode).toBe(200);
  expect(values(fixed.json(),2050)).toEqual([null,215]);
  expect((await call(lead,'/api/jumping/J8/correct',{wristband:2050,number:2060})).json().message).toBe('2060 already has tries in this event');
  expect((await call(lead,'/api/jumping/J8/correct',{wristband:2050,tries:[{try:2,value:215}]})).json().message).toBe('Nothing to change: it already says that');
  expect((await call(lead,'/api/jumping/J8/correct',{wristband:2050,number:2055})).statusCode).toBe(200);
  const notes=(await call(owner,'/api/lead')).json();
  expect(JSON.stringify(notes)).not.toContain('correct-try');
  const exported=await call(owner,'/api/day/export',{});
  expect(exported.statusCode).toBe(200);
  const audit=(await readExcelFile(exported.rawPayload)).find(sheet=>sheet.sheet==='Audit notes')!.data.slice(1).map(row=>[row[2],row[3],row[4]]);
  expect(audit).toEqual(expect.arrayContaining([
    ['Aisha',"Aisha changed 2050's try 1 in J8 Long Jump from 180 cm to Foul",'Misheard'],
    ['Aisha',"Aisha changed 2050's try 2 in J8 Long Jump from 210 cm to 215 cm",'Misheard'],
    ['Aisha','Aisha changed wristband 2050 to 2055 in J8 Long Jump',null]
  ]));
  expect(values(await read(recorder,'J8'),2055)).toEqual([null,215]);
  expect(values(await read(recorder,'J8'),2050)).toBeUndefined();
});
test('the board rules: no mark comes last, a tie for 3rd shows both, and first place is the highest best',()=>{
  const tries=(...list:Array<number|null>)=>list.map((value,index)=>({n:(index+1) as 1|2,value,warnings:[],by:'x',at:''}));
  const entries:JumpEntry[]=[{wristband:1,tries:tries(null,null)},{wristband:2,tries:tries(100,120)},{wristband:3,tries:tries(120)},{wristband:4,tries:tries(150)},{wristband:5,tries:tries(120,null)},{wristband:6,tries:tries()}];
  const board=jumpBoard(entries);
  expect(board.map(row=>[row.wristband,row.place])).toEqual([[4,1],[2,2],[3,2],[5,2],[1,null],[6,null]]);
  expect(topThree(board).map(row=>row.wristband)).toEqual([4,2,3,5]);
});

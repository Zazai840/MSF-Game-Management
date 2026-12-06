import { afterEach,expect,test } from 'vitest';
import Fastify,{ type FastifyInstance } from 'fastify';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { dayChanged,onDayChange } from '../src/server/live/changes.js';
import { countQueries,serverTiming } from '../src/server/timing.js';
import { createApp } from '../src/server/app.js';
import { isRunner } from '../src/shared/races.js';
import type { RaceFlowRead } from '../src/shared/race-flow.js';
import { signInOwner } from './support/sign-in.js';
/**
 * The speed-up ask: a tap on a race costs a few database round trips, not dozens, and each race's read is shared between
 * its phones. The server counts its own queries in the Server-Timing header of every reply.
 */
let app:FastifyInstance;
afterEach(async()=>{await app?.close();});
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
const queriesOf=(response:{headers:Record<string,unknown>})=>Number(/^total;dur=[\d.]+, db;dur=[\d.]+;desc="(\d+) quer(?:y|ies)"$/.exec(String(response.headers['server-timing']))![1]);
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'queries-owner',resetTestDay:true});
  const people=await signInOwner(app,'queries-owner');
  return {sam:(await people.volunteer('Sam')).token as string,tom:(await people.volunteer('Tom')).token as string,lena:(await people.lead('Lena')).token as string};
}
/** One heat of the 60m through every write a race takes, as Start line, Finish line and Timer would, each reply kept. */
async function heat(token:string) {
  const sent=async(url:string,body:object)=>{const response=await call(token,url,body);expect(response.statusCode,response.body).toBe(200);return response;};
  const made=await sent('/api/races',{eventCode:'R4',kind:'heat',number:1}),id=(made.json() as RaceFlowRead).race.id;
  const checkedIn=await sent(`/api/races/${id}/check-in`,{raceId:id,version:(made.json() as RaceFlowRead).race.parts.runners.version,runners:[{wristband:1},{wristband:2},{wristband:3}],keptWarnings:[1,2,3]});
  const read=checkedIn.json() as RaceFlowRead,ids=[1,2,3].map(wristband=>read.race.parts.runners.value!.filter(isRunner).find(runner=>runner.wristband===wristband)!.id);
  const ordered=await sent(`/api/races/${id}/order`,{raceId:id,version:read.race.parts.finish.version,order:ids,didNotFinish:[],didNotRun:[],added:[],addedTeams:[],empty:[]});
  const timed=await sent(`/api/races/${id}/times`,{raceId:id,version:(ordered.json() as RaceFlowRead).race.parts.times.version,places:[1200,1300,1400],keptWrong:[]});
  const done:Awaited<ReturnType<typeof sent>>[]=[];
  for(const step of ['runners','positions','times']) done.push(await sent(`/api/races/${id}/steps/${step}/done`,{}));
  return {id,made,checkedIn,ordered,timed,done};
}

test('every reply says how long the server took and how many queries it made',async()=>{
  await start();
  const response=await app.inject({url:'/api/health'});
  expect(String(response.headers['server-timing'])).toMatch(/^total;dur=\d+\.\d, db;dur=\d+\.\d;desc="0 queries"$/);
});
test('a race-flow write, its answer included, makes 15 queries or fewer, and the save that follows the last Done 26 or fewer (it was 29 and 42)',async()=>{
  const {sam}=await start();
  const {checkedIn,ordered,timed,done}=await heat(sam);
  for(const write of [checkedIn,ordered,timed,done[0],done[1]]) expect(queriesOf(write)).toBeLessThanOrEqual(15);
  expect(queriesOf(done[2])).toBeLessThanOrEqual(26);
});
test('a second phone reading a race the first phone just wrote costs only its own sign-in check, and sees the same race',async()=>{
  const {sam,tom}=await start();
  const {id,done}=await heat(sam);
  const second=await call(tom,`/api/races/${id}`);
  expect(queriesOf(second)).toBe(1);
  expect(second.json()).toEqual(done[2].json());
});
// The rule: a read shared since the latest change shows every committed change. It holds because the change count is read
// before the read's snapshot opens, and a write raises the count only after it commits, so a read that starts at the
// current count cannot have missed a commit. Argued from that order, for one server instance; this checks one example of it.
test('the next read after another phone\'s write shows that write, not the read shared before it',async()=>{
  const {sam,tom}=await start();
  const made=(await (await call(sam,'/api/races',{eventCode:'R4',kind:'heat',number:1})).json()) as RaceFlowRead,id=made.race.id;
  expect(((await call(tom,`/api/races/${id}`)).json() as RaceFlowRead).race.parts.runners.value).toEqual([]);
  await call(sam,`/api/races/${id}/check-in`,{raceId:id,version:made.race.parts.runners.version,runners:[{wristband:7}],keptWarnings:[7]});
  const after=(await call(tom,`/api/races/${id}`)).json() as RaceFlowRead;
  expect(after.race.parts.runners.value!.filter(isRunner).map(runner=>runner.wristband)).toEqual([7]);
});
test('the queries an open stream makes after a tap are not counted in the tap\'s own Server-Timing',async()=>{
  const pool=new pg.Pool({connectionString:process.env.TEST_DATABASE_URL});
  countQueries(pool);
  const timed=Fastify();
  serverTiming(timed);
  const day=randomUUID();
  timed.get('/tap',async()=>{
    await pool.query('SELECT 1');
    let streamRead:Promise<unknown>=Promise.resolve();
    onDayChange(day,()=>{streamRead=pool.query('SELECT 2');});
    dayChanged(day);
    await streamRead;
    return {ok:true};
  });
  try {
    expect(queriesOf(await timed.inject({url:'/tap'}))).toBe(1);
  } finally {await timed.close();await pool.end();}
});
test('a lead reading a shared race gets the race and the people in each role for one more query',async()=>{
  const {sam,lena}=await start();
  const {id}=await heat(sam);
  const read=await call(lena,`/api/races/${id}`);
  expect(queriesOf(read)).toBe(2);
  expect(read.json()).toHaveProperty('inRole');
});

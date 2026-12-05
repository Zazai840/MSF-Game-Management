import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { createApp } from '../src/server/app.js';
import { signInOwner } from './support/sign-in.js';
// Intent: MSG2-25's approved plan, part zones-foundation: events carry a zone and a measure, a new day seeds J1-J12, running is unchanged.
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`},...(body===undefined?{}:{payload:body as object})});
afterEach(async()=>{await app?.close();});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'zones-owner',resetTestDay:true});
  const people=await signInOwner(app,'zones-owner','Owner');
  return {owner:people.owner.token,volunteer:(await people.volunteer('Ahmed')).token};
}
// The 2025 and 2026 rulebooks' jumping events (the workbook's Events sheet): Speed Bounce J1-J4 for Beavers and Cubs, Long Jump J5-J10 for all six sections, High Jump J11-J12 for Scouts.
const jumpingProgramme=[
  ['J1','Speed Bounce','Boy Beavers','count'],['J2','Speed Bounce','Girl Beavers','count'],['J3','Speed Bounce','Boy Cubs','count'],['J4','Speed Bounce','Girl Cubs','count'],
  ['J5','Long Jump','Boy Beavers','cm'],['J6','Long Jump','Girl Beavers','cm'],['J7','Long Jump','Boy Cubs','cm'],['J8','Long Jump','Girl Cubs','cm'],['J9','Long Jump','Boy Scouts','cm'],['J10','Long Jump','Girl Scouts','cm'],
  ['J11','High Jump','Boy Scouts','height'],['J12','High Jump','Girl Scouts','height']
];
const jumping=async(token:string)=>(await call(token,'/api/events?zone=jumping')).json().events.map((event:any)=>[event.code,event.name,event.section,event.measure]);
test('a new day seeds the 12 jumping events with their measures, and the running events stay running and timed',async()=>{
  const {owner,volunteer}=await start();
  expect(await jumping(volunteer)).toEqual(jumpingProgramme);
  const running=(await call(volunteer,'/api/events')).json().events;
  expect(running).toHaveLength(26);
  expect(running.every((event:any)=>event.zone==='running' && event.measure==='time')).toBe(true);
  // Start new day seeds the same programme again.
  await call(owner,'/api/day/export',{});
  expect((await call(owner,'/api/day/start-new',{confirmation:'NEW DAY'})).statusCode).toBe(200);
  expect(await jumping(owner)).toEqual(jumpingProgramme);
});
test('no running screen lists a jumping event: Day setup, Results and the volunteer events read hold only running codes',async()=>{
  const {owner,volunteer}=await start();
  const codes=(events:any[])=>events.map(event=>event.code as string);
  expect(codes((await call(volunteer,'/api/events')).json().events).some(code=>code.startsWith('J'))).toBe(false);
  expect(codes((await call(owner,'/api/day')).json().events).some(code=>code.startsWith('J'))).toBe(false);
  expect(JSON.stringify((await call(owner,'/api/lead')).json())).not.toMatch(/"J\d+"/);
});
test("switching every event's format leaves the jumping events as they are, and a race cannot be made on one",async()=>{
  const {owner,volunteer}=await start();
  expect((await call(owner,'/api/day/events/format',{format:'heats'})).statusCode).toBe(200);
  const formats=(await app.inject({url:'/api/events?zone=jumping',headers:{authorization:`Bearer ${volunteer}`}})).json().events.map((event:any)=>event.format);
  expect(formats).toEqual(Array(12).fill('timed'));
  expect((await call(owner,'/api/day/events/J5/format',{format:'heats'})).statusCode).toBe(404);
  const made=await call(volunteer,'/api/races',{eventCode:'J5',kind:'heat',number:1,direct:true});
  expect(made.statusCode).toBe(404);expect(made.json().message).toBe('Event not found');
});
test('a jumping volunteer reports Recorder and the server keeps it as the role the phone holds',async()=>{
  const {volunteer}=await start();
  expect((await call(volunteer,'/api/role',{role:'recorder'})).statusCode).toBe(200);
  expect((await call(volunteer,'/api/home')).json().role).toBe('recorder');
  expect((await call(volunteer,'/api/role',{role:'thrower'})).statusCode).toBe(400);
});
test('events made before zones are running events measured in time, and the upgrade runs twice without harm',async()=>{
  const adminUrl=process.env.PG_ADMIN_URL || `postgresql://${process.env.USER}@localhost:5432/postgres`;
  const name=`msf_spec22_${Date.now()}_test`,databaseUrl=Object.assign(new URL(adminUrl),{pathname:`/${name}`}).href;
  const admin=new pg.Client({connectionString:adminUrl});await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    app=await createApp({databaseUrl,ownerPassword:'zones-owner',resetTestDay:true});
    await signInOwner(app,'zones-owner','Owner');
    await app.close();
    const old=new pg.Client({connectionString:databaseUrl});await old.connect();
    // The column set an older build left: no zone, no measure, and the reported-role list without Recorder.
    await old.query("DELETE FROM events WHERE code LIKE 'J%'");
    await old.query('ALTER TABLE events DROP COLUMN zone, DROP COLUMN measure');
    await old.query('ALTER TABLE sign_ins DROP CONSTRAINT sign_ins_reported_role_check');
    await old.query("ALTER TABLE sign_ins ADD CONSTRAINT sign_ins_reported_role_check CHECK (reported_role IN ('start','finish','timer','lead'))");
    await old.end();
    for(let pass=0;pass<2;pass++) {app=await createApp({databaseUrl,ownerPassword:'zones-owner'});await app.close();}
    const db=new pg.Client({connectionString:databaseUrl});await db.connect();
    try {
      expect((await db.query("SELECT DISTINCT zone,measure FROM events")).rows).toEqual([{zone:'running',measure:'time'}]);
      await expect(db.query("UPDATE events SET zone='throwing'")).rejects.toThrow(/events_zone_check/);
      // The older list had no Recorder; the upgrade replaces it under the same name, so a Jumping volunteer's role can be stored.
      expect((await db.query("SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname='sign_ins_reported_role_check'")).rows[0].def).toContain('recorder');
    } finally {await db.end();}
  } finally {await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);await admin.end();}
});

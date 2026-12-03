import { afterEach,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../src/server/app.js';
import { resultsSection,type ResultsGridRead } from '../src/shared/lead-results.js';
import { signInOwner } from './support/sign-in.js';
import { raceSetup } from './support/races.js';
/** Plan piece 4, a Final to run section on Results: a heats event whose heats are done and whose medals are not decided sits there, not under Running. */
let app:FastifyInstance;
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`,...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{payload:JSON.stringify(body)})});
afterEach(async()=>{await app?.close();});
test('Results puts an event with its heats complete under Final to run until its final is saved, then under Action required',async()=>{
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'sections-owner',resetTestDay:true});
  const people=await signInOwner(app,'sections-owner','Owner');
  const volunteer=(await people.volunteer('Ahmed')).token as string,lead=(await people.lead('Aisha')).token as string;
  const setup=raceSetup(app);
  // R4: heat saved, final made and waiting. R7 (timed hurdles): Heat 1 saved, Heat 2 checking in.
  await setup.record(volunteer,'R4',[2001,2002],[1100,1200]);
  expect((await call(lead,'/api/races',{eventCode:'R4',kind:'final'})).statusCode).toBe(200);
  await setup.record(volunteer,'R7',[1,2],[1000,1100]);await setup.checkIn(volunteer,'R7',[3,4]);
  const section=async(code:string)=>{
    const grid=(await call(lead,'/api/lead/results')).json() as ResultsGridRead;
    return resultsSection(grid.groups.flatMap(group=>group.events).find(item=>item.event.code===code)!);
  };
  expect(await section('R4')).toBe('Final to run');
  expect(await section('R7')).toBe('Running');
  expect(await section('R6')).toBe('Not started');
  await setup.attend(volunteer,'R4');await setup.order(volunteer,'R4',[2002,2001]);await setup.submit(volunteer,'R4');
  expect(await section('R4')).toBe('Action required');
});

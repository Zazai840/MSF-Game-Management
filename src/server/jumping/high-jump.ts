import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { actions,Refusal } from '../access/permissions.js';
import { raceChange } from '../races/records.js';
import { barRefusal,canRaise,jumpersAt,markRefusal,type Attempt } from '../../shared/high-jump.js';
import type { DayEvent } from '../../shared/day.js';
import type { Phone } from '../../shared/domain.js';
type Db=pg.Pool|pg.PoolClient;
/** What a phone shows for one High Jump event: the bar now (null until it is set) and every try in the order recorded. */
export interface HighJumpRead { event:Pick<DayEvent,'code'|'name'|'section'>; bar:number|null; attempts:Attempt[] }
async function eventOf(db:Db,dayId:string,code:unknown) {
  const event=(await db.query("SELECT id,code,name,section FROM events WHERE day_id=$1 AND code=$2 AND zone='jumping' AND measure='height' AND enabled",[dayId,code])).rows[0];
  if(!event) throw new Refusal(404,'High Jump event not found');
  return event as {id:string}&HighJumpRead['event'];
}
export async function readHighJump(db:Db,event:{id:string}&HighJumpRead['event']):Promise<HighJumpRead> {
  const bar=(await db.query('SELECT height FROM high_jump_bars WHERE event_id=$1',[event.id])).rows[0]?.height??null;
  const attempts=(await db.query('SELECT wristband,height,cleared FROM high_jump_tries WHERE event_id=$1 ORDER BY sequence',[event.id])).rows as Attempt[];
  return {event:{code:event.code,name:event.name,section:event.section},bar,attempts};
}
const body=(request:{body:unknown})=>(request.body && typeof request.body==='object'?request.body:{}) as Record<string,unknown>;
const wristbandOf=(value:unknown)=>{
  if(!Number.isSafeInteger(value) || (value as number)<1) throw new Refusal(400,'Enter a whole wristband number');
  return value as number;
};
/** A POST at one event: the event and every try are read inside the day's lock, so two phones' marks never race. */
function write(pool:pg.Pool,action:ReturnType<typeof actions>,path:string,change:(client:pg.PoolClient,event:Awaited<ReturnType<typeof eventOf>>,phone:Phone,input:Record<string,unknown>,now:HighJumpRead)=>Promise<void>) {
  action('POST',`/api/jumping/:code/high-jump/${path}`,'Volunteer',(request,_reply,phone)=>raceChange(pool,phone,async client=>{
    const event=await eventOf(client,phone.dayId,(request.params as {code:string}).code);
    await change(client,event,phone,body(request),await readHighJump(client,event));
    return readHighJump(client,event);
  }));
}
export function highJumpRoutes(app:FastifyInstance,pool:pg.Pool) {
  const action=actions(app,pool);
  action('GET','/api/jumping/:code/high-jump','Volunteer',async(request,_reply,phone)=>readHighJump(pool,await eventOf(pool,phone.dayId,(request.params as {code:string}).code)));
  // The bar only goes up (the rulebook raises it after each clear): the first height, then a raise once everyone still in has cleared.
  write(pool,action,'bar',async(client,event,_phone,input,now)=>{
    const refusal=barRefusal(input.height);
    if(refusal) throw new Refusal(400,refusal);
    const height=input.height as number;
    if(now.bar!==null) {
      if(height<=now.bar) throw new Refusal(409,`The bar only goes up from ${now.bar} cm`);
      if(!canRaise(jumpersAt(now.attempts,now.bar))) throw new Refusal(409,`Everyone still in has to clear ${now.bar} cm before the bar goes up`);
    }
    await client.query('INSERT INTO high_jump_bars(event_id,height) VALUES($1,$2) ON CONFLICT(event_id) DO UPDATE SET height=EXCLUDED.height',[event.id,height]);
  });
  write(pool,action,'mark',async(client,event,phone,input,now)=>{
    const wristband=wristbandOf(input.wristband);
    if(typeof input.cleared!=='boolean') throw new Refusal(400,'Choose cleared or failed');
    const refusal=markRefusal(jumpersAt(now.attempts,now.bar),now.bar,wristband);
    if(refusal) throw new Refusal(409,refusal);
    await client.query('INSERT INTO high_jump_tries(id,event_id,wristband,height,cleared,recorded_by) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5)',[event.id,wristband,now.bar,input.cleared,phone.name]);
  });
  // A wrong tap is taken back by deleting the child's last try, and only one at the bar now: an older bar's try is a lead's to change.
  write(pool,action,'undo',async(client,event,_phone,input,now)=>{
    const wristband=wristbandOf(input.wristband);
    const last=now.attempts.filter(attempt=>attempt.wristband===wristband).at(-1);
    if(!last) throw new Refusal(404,`${wristband} has no try to take back`);
    if(last.height!==now.bar) throw new Refusal(409,`${wristband}'s last try was at ${last.height} cm. Ask a lead to change it.`);
    await client.query('DELETE FROM high_jump_tries WHERE sequence=(SELECT max(sequence) FROM high_jump_tries WHERE event_id=$1 AND wristband=$2)',[event.id,wristband]);
  });
}

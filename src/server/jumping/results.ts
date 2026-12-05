import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import type { ZoneEvent } from '../../shared/day.js';
import { medalsDecided,nextPhase,type EventPhase } from '../../shared/event-phase.js';
import { podiumKey } from '../../shared/added-mark.js';
import { bestText,jumpEventResults,tieOrder,type JumpEventRead,type JumpResultsRead } from '../../shared/jump-results.js';
import { ordinal } from '../../shared/ordinal.js';
import type { TieSettlement } from '../../shared/ties.js';
import { actions,Refusal } from '../access/permissions.js';
import type { Database } from '../races/records.js';
import { readAddedMarks,resultsSnapshot } from '../results/read.js';
import { clearAddedMark,readAuditNotes,reopenAddedMark,rulingChange,writeAuditNote } from '../rulings/records.js';
import { readTieSettlements } from '../rulings/ties.js';
import { rulingDetails } from '../rulings/validation.js';
import { readHighJump } from './high-jump.js';
import { entriesOf,readTries } from './tries.js';
type JumpEvent=ZoneEvent & {phase:EventPhase};
/** The day's jumping events in programme order; the Results list shows the enabled ones, the Day export all. */
export async function readJumpEvents(db:Database,dayId:string,enabledOnly=true):Promise<JumpEvent[]> {
  return (await db.query(`SELECT id,code,name,section,format,enabled,type,(type='relays') AS relay,zone,measure,phase FROM events WHERE day_id=$1 AND zone='jumping'${enabledOnly?' AND enabled':''} ORDER BY programme_order,code`,[dayId])).rows;
}
/** One event's results from what is recorded now. `settlements` and `marks` are the day's, read once for every event. */
export async function jumpResultsOf(db:Database,event:JumpEvent,settlements:ReadonlyArray<TieSettlement & {eventId:string}>,marks:Awaited<ReturnType<typeof readAddedMarks>>) {
  const height=event.measure==='height';
  const high=height?await readHighJump(db,event):null;
  return jumpEventResults({event,entries:height?[]:entriesOf(await readTries(db,event.id)),attempts:high?.attempts??[],bar:high?.bar??null,
    completed:medalsDecided(event.phase),added:marks.get(event.id)??null,settlements:settlements.filter(settlement=>settlement.eventId===event.id)});
}
export async function readJumpResults(db:Database,dayId:string):Promise<JumpResultsRead> {
  const settlements=await readTieSettlements(db,dayId),marks=await readAddedMarks(db,dayId),groups=new Map<string,JumpResultsRead['groups'][number]['events']>();
  for(const event of await readJumpEvents(db,dayId)) {
    const events=groups.get(event.name)||[];
    events.push({event,results:await jumpResultsOf(db,event,settlements,marks)});groups.set(event.name,events);
  }
  return {groups:[...groups].map(([name,events])=>({name,events}))};
}
export async function readJumpEvent(db:Database,dayId:string,code:string):Promise<JumpEventRead & {event:JumpEvent}> {
  const event=(await readJumpEvents(db,dayId)).find(item=>item.code===code);
  if(!event) throw new Refusal(404,'Event not found');
  return {event,results:await jumpResultsOf(db,event,await readTieSettlements(db,dayId),await readAddedMarks(db,dayId)),auditNotes:(await readAuditNotes(db,dayId)).filter(note=>note.eventId===event.id)};
}
export function jumpResultsRoutes(app:FastifyInstance,pool:pg.Pool) {
  const action=actions(app,pool),codeOf=(request:{params:unknown})=>(request.params as {code:string}).code;
  action('GET','/api/lead/jumping/results','Lead',(_request,_reply,phone)=>resultsSnapshot(pool,phone.dayId,db=>readJumpResults(db,phone.dayId)));
  action('GET','/api/lead/jumping/events/:code/results','Lead',(request,_reply,phone)=>resultsSnapshot(pool,phone.dayId,db=>readJumpEvent(db,phone.dayId,codeOf(request))));
  // A lead puts a tie's children in order (a jump-off, or the lead's decision); the order is the medals' order.
  action('POST','/api/lead/jumping/events/:code/settle-tie','Lead',(request,_reply,phone)=>rulingChange(pool,phone,async(client,current)=>{
    const {value,comment}=rulingDetails(request.body,true),code=codeOf(request);
    const {event,results}=await readJumpEvent(client,current.dayId,code),tie=results.ties.find(item=>item.id===value.tieId);
    if(!tie) throw new Refusal(409,'This tie has changed or is already settled - refresh the results');
    const order=value.order;
    if(!Array.isArray(order) || order.length!==tie.wristbands.length || new Set(order).size!==order.length || order.some(wristband=>!tie.wristbands.includes(wristband as number))) throw new Refusal(400,'Put every tied child in order once');
    const settlement:TieSettlement={tieId:tie.id,outcome:'decided',order:tieOrder(event.id,order as number[]),impact:tie.impact};
    await client.query('INSERT INTO tie_settlements(event_id,tie_id,settlement) VALUES($1,$2,$3) ON CONFLICT(event_id,tie_id) DO UPDATE SET settlement=EXCLUDED.settlement',[event.id,tie.id,JSON.stringify(settlement)]);
    await writeAuditNote(client,current,event.id,{action:'settle-tie',message:`${current.name} decided the tie for ${ordinal(tie.place)} at ${bestText(tie.best,event)} in ${event.code}: ${order.join(' then ')} - ${comment}`,comment,touches:[]});
    return {status:'saved',...await readJumpEvent(client,current.dayId,code)};
  }));
  for(const reopening of [false,true]) action('POST',`/api/lead/jumping/events/:code/${reopening?'reopen-medals':'confirm-medals'}`,'Lead',(request,_reply,phone)=>rulingChange(pool,phone,async(client,current)=>{
    const {comment}=rulingDetails(request.body,reopening),code=codeOf(request);
    const {event,results}=await readJumpEvent(client,current.dayId,code);
    const next=nextPhase(event.phase,'timed','event',reopening);
    if(!next) throw new Refusal(409,reopening?'The medals are not confirmed':'The medals are already confirmed');
    if(!reopening && results.mustSettleFirst.length) throw new Refusal(409,'Settle everything under Settle first, then confirm',{mustSettleFirst:results.mustSettleFirst});
    await client.query('UPDATE events SET phase=$2 WHERE id=$1',[event.id,next]);
    if(reopening) await reopenAddedMark(client,event.id);
    await writeAuditNote(client,current,event.id,{action:reopening?'reopen-stage':'complete-stage',message:`${current.name} ${reopening?'reopened':'confirmed'} the medals in ${event.code}${comment?` - ${comment}`:''}`,comment,touches:[]});
    return {status:'saved',...await readJumpEvent(client,current.dayId,code)};
  }));
  // The scoring team's Added mark, as for running: the same answer twice is no change.
  action('POST','/api/lead/jumping/events/:code/added','Lead',(request,_reply,phone)=>rulingChange(pool,phone,async(client,current)=>{
    const code=codeOf(request),added=(request.body as {added?:unknown}|null)?.added;
    if(typeof added!=='boolean') throw new Refusal(400,'Say whether the medals are added');
    const {event,results}=await readJumpEvent(client,current.dayId,code);
    if(!results.inputJumping) throw new Refusal(409,'Confirm the medals first');
    if((results.added.state==='added')!==added) {
      if(added) await client.query('UPDATE events SET added_podium=$2,added_by=$3,added_at=clock_timestamp() WHERE id=$1',[event.id,podiumKey(results.inputJumping),current.name]);
      else await clearAddedMark(client,event.id);
      await writeAuditNote(client,current,event.id,{action:'mark-added',message:`${current.name} ${added?'marked the medals Added':'took the Added mark off'}`,comment:null,touches:[]});
    }
    return {status:'saved',...await readJumpEvent(client,current.dayId,code)};
  }));
}

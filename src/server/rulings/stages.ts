import { seedFinal } from './finals.js';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import type { CompletedStage } from '../../shared/stage-lock.js';
import type { Phone } from '../../shared/domain.js';
import type { Stage } from '../../shared/stages.js';
import { nextPhase,stagesOf,type EventPhase } from '../../shared/event-phase.js';
import { actions,Refusal } from '../access/permissions.js';
import type { Database } from '../races/records.js';
import { readEventResults } from '../results/read.js';
import { reopenHeatsSheet } from '../../shared/results-rules.js';
import { podiumKey } from '../../shared/added-mark.js';
import { clearAddedMark,reopenAddedMark,rulingChange,writeAuditNote } from './records.js';
import { rulingDetails } from './validation.js';
export async function readCompletedStages(db:Database,dayId:string):Promise<CompletedStage[]> {
  const events=(await db.query('SELECT id,code,format,phase FROM events WHERE day_id=$1',[dayId])).rows;
  return events.flatMap(event=>stagesOf(event.phase,event.format).map(stage=>({eventId:event.id,eventCode:event.code,stage})));
}
export function stageRoutes(app:FastifyInstance,pool:pg.Pool) {
  const action=actions(app,pool);
  for(const command of ['complete-stage','reopen-stage'] as const) action('POST',`/api/lead/events/:code/${command}`,'Lead',async(request,_reply,phone)=>{
    const reopening=command==='reopen-stage';
    // Results without a final, like any reopening, needs the lead's reason.
    const {value,comment}=rulingDetails(request.body,reopening || (request.body as {stage?:unknown}|null)?.stage==='no-final');
    const stage=value.stage;
    if(!['event','heats','final','no-final'].includes(String(stage))) throw new Refusal(400,'Choose a stage');
    // Completing heats makes the final, which only "+ Final" does: it first checks every heat is saved.
    if(!reopening && stage==='heats') throw new Refusal(409,'Make the final with + Final on Races');
    return rulingChange(pool,phone,async(client,current)=>{
      const code=(request.params as {code:string}).code;
      await changeStage(client,current,code,stage as Stage,reopening,comment);
      return {status:'saved',...await readEventResults(client,current.dayId,code)};
    });
  });
}
/** Marks an event's confirmed medals Added (the scoring team has put them in the scoring database) or takes the mark off; the same answer twice is no change. */
export function addedRoutes(app:FastifyInstance,pool:pg.Pool) {
  actions(app,pool)('POST','/api/lead/events/:code/added','Lead',(request,_reply,phone)=>rulingChange(pool,phone,async(client,current)=>{
    const code=(request.params as {code:string}).code,added=(request.body as {added?:unknown}|null)?.added;
    if(typeof added!=='boolean') throw new Refusal(400,'Say whether the medals are added');
    const detail=await readEventResults(client,current.dayId,code);
    if(!detail.results.inputRunning) throw new Refusal(409,'Confirm the medals first');
    if((detail.results.added.state==='added')!==added) {
      if(added) await client.query('UPDATE events SET added_podium=$2,added_by=$3,added_at=clock_timestamp() WHERE id=$1',[detail.event.id,podiumKey(detail.results.inputRunning),current.name]);
      else await clearAddedMark(client,detail.event.id);
      await writeAuditNote(client,current,detail.event.id,{action:'mark-added',message:`${current.name} ${added?'marked the medals Added':'took the Added mark off'}`,comment:null,touches:[]});
    }
    return {status:'saved',...await readEventResults(client,current.dayId,code)};
  }));
}
/**
 * Completes or reopens one stage of an event, under the caller's day lock. Completing refuses while its check sheet
 * has anything to settle first. Heats complete seeds the final: only the race flow's "+ Final" completes heats.
 */
export async function changeStage(client:pg.PoolClient,current:Phone,code:string,stage:Stage,reopening:boolean,comment:string|null) {
  const command=reopening?'reopen-stage':'complete-stage';
  const detail=await readEventResults(client,current.dayId,code);
  const sheet=[detail.results.heatsCheckSheet,detail.results.noFinalCheckSheet,detail.results.checkSheet].find(sheet=>sheet?.stage===stage);
  if(!sheet) throw new Refusal(409,stage==='no-final' && detail.results.finalResults?.started?'The final has started - medals come from the final':'This stage is not available');
  if(sheet.completed===!reopening) throw new Refusal(409,reopening?'This stage is already open':'This stage is already complete');
  if(reopening && stage==='heats' && !reopenHeatsSheet(detail.results)) throw new Refusal(409,'The final has started - heats cannot be reopened');
  if(!reopening && sheet.mustSettleFirst.length) throw new Refusal(409,'Settle everything under Settle first, then confirm',{mustSettleFirst:sheet.mustSettleFirst.map(item=>item.message)});
  const {phase}=(await client.query('SELECT phase FROM events WHERE id=$1',[detail.event.id])).rows[0] as {phase:EventPhase};
  const next=nextPhase(phase,detail.event.format,sheet.stage,reopening);
  if(!next) throw new Refusal(409,'This stage is not available');
  await client.query('UPDATE events SET phase=$2 WHERE id=$1',[detail.event.id,next]);
  if(reopening) await reopenAddedMark(client,detail.event.id);
  if(sheet.stage==='heats' && !reopening) await seedFinal(client,current,detail.event,detail.results.qualifiers);
  // Decided without a final, or its heats reopened, the event has no final left to work. An unrun final goes with its
  // line-up, call-ups and added runners, not into Deleted races, so "+ Final" makes "Final" again once every heat is saved.
  if(!reopening && sheet.stage==='no-final' || reopening && sheet.stage==='heats') {
    if(detail.results.finalResults) await client.query('DELETE FROM races WHERE id=$1',[detail.results.finalResults.raceId]);
  }
  const touches=[...detail.results.leaderboard,...(detail.results.finalResults?.leaderboard||[])].map(row=>({raceId:row.raceId})).filter((touch,index,all)=>all.findIndex(other=>other.raceId===touch.raceId)===index);
  await writeAuditNote(client,current,detail.event.id,{action:command,message:`${current.name} ${reopening?'reopened':'marked'} ${sheet.label}${comment?` - ${comment}`:''}`,comment,touches});
}

import { readCompletedStages } from '../rulings/stages.js';
import type { AddedMark } from '../../shared/added-mark.js';
import type { Stage } from '../../shared/stages.js';
import type pg from 'pg';
import { uuidLiteral } from '../uuid.js';
import type { AuditNote,RunnerRuling } from '../../shared/rulings.js';
import { readAuditNotes,readRulings } from '../rulings/records.js';
import type { Database,StoredRace } from '../races/records.js';
import { eventScope,listRaces,readStepMeta,raceSummary } from '../races/records.js';
import type { EventState,ResultsRace } from '../../shared/results-rules.js';
import { eventResults } from '../../shared/results-rules.js';
import type { EventSummary,ResultsRead,EventResultsRead } from '../../shared/lead-results.js';
import type { DayEvent } from '../../shared/day.js';
import { runnersOf,type Runner } from '../../shared/races.js';
import { eventItems } from '../../shared/to-check.js';
import { newDay, Refusal } from '../access/permissions.js';
import type { TieSettlement } from '../../shared/ties.js';
import { readTieSettlements } from '../rulings/ties.js';
import { readTeamLists,switchedOn,type TeamListRead } from '../relays/teams.js';
async function eventsForDay(db:Database,dayId:string):Promise<DayEvent[]> {
  return (await db.query("SELECT id,code,name,section,format,enabled,type,(type='relays') AS relay FROM events WHERE day_id=$1 AND zone='running' ORDER BY programme_order,code",[dayId])).rows;
}
const kept=new Map<string,{revision:number;reads:Map<string,Promise<unknown>>}>();
/**
 * A whole-day read shared by every read of the day at one revision: leads' phones poll these every 5 s. Each change
 * that can move them raises the revision in its own transaction, so another read-only snapshot at that revision gets
 * the same answer. Never call it inside a write: there the revision is raised only after the change.
 */
export async function atRevision<T>(db:Database,dayId:string,key:string,read:()=>Promise<T>):Promise<T> {
  const revision=Number((await db.query('SELECT revision FROM olympics_days WHERE id=$1',[dayId])).rows[0]?.revision);
  let day=kept.get(dayId);
  // A snapshot begun before a newer change reads for itself, so the newer answers stay kept.
  if(day && revision<day.revision) return read();
  if(day?.revision!==revision) kept.set(dayId,day={revision,reads:new Map()});
  let held=day.reads.get(key) as Promise<T>|undefined;
  if(!held) {
    const reads=day.reads,mine=read();held=mine;reads.set(key,mine);
    mine.catch(()=>{if(reads.get(key)===mine) reads.delete(key);});
  }
  return held;
}
/** Storage adapter: the pure module receives facts, never pre-ranked rows. */
export function eventState(event:DayEvent,races:readonly StoredRace[],rulings:readonly RunnerRuling[]=[],auditNotes:readonly AuditNote[]=[],tieSettlements:readonly TieSettlement[]=[],completedStages:readonly Stage[]=[],timings:Map<string,ResultsRace['leadTimes']>=new Map(),relays:EventState['relays']=[],addedMark:AddedMark|null=null):EventState {
  return {event,rulings,addedMark,...(event.relay?{relays}:{}),auditNotes,tieSettlements,completedStages,races:races.filter(race=>race.event.id===event.id).map(race=>({id:race.id,kind:race.kind,number:race.number,checkedInAt:race.checkedInAt,deleted:race.deleted,saved:race.state==='saved',final:race.final,leadTimes:timings.get(race.id),runners:race.parts.runners.value||[],finish:race.parts.finish.value,times:race.parts.times.value}))};

}
export async function readResults(db:Database,dayId:string,providedRaces?:StoredRace[]):Promise<ResultsRead> {
  const events=await eventsForDay(db,dayId),races=providedRaces||await listRaces(db,dayId);
  const timings=await leadTimings(db,dayId);
  const rulings=await readRulings(db,dayId),notes=await readAuditNotes(db,dayId);
  const tieSettlements=await readTieSettlements(db,dayId);
  const stages=await readCompletedStages(db,dayId),relays=await switchedOnRelays(db,dayId),added=await readAddedMarks(db,dayId);
  if(!(await db.query('SELECT 1 FROM olympics_days WHERE id=$1',[dayId])).rowCount) throw newDay();
  const groups=new Map<string,EventSummary[]>(),needsYou:ResultsRead['needsYou']=[];
  for(const event of events) {
    const results=eventResults(eventState(event,races,rulings,notes.filter(note=>note.eventId===event.id),tieSettlements.filter(settlement=>settlement.eventId===event.id),stages.filter(stage=>stage.eventId===event.id).map(stage=>stage.stage),timings,relays,added.get(event.id)));
    needsYou.push(...eventItems({event,results}));
    const rows=groups.get(event.name)||[];rows.push({event,needsYou:results.needsYou.length,status:results.status,decidedWithoutFinal:results.decidedWithoutFinal,added:results.added,raceCount:results.raceCount,provisional:results.provisional,latestNoteAt:notes.find(note=>note.eventId===event.id)?.at??null});groups.set(event.name,rows);
  }
  return {needsYou:needsYou.sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id)),groups:[...groups].map(([name,events])=>({name,events}))};
}
export async function readEventResults(db:Database,dayId:string,code:string):Promise<EventResultsRead> {
  const event=(await eventsForDay(db,dayId)).find(event=>event.code===code);
  if(!event) throw new Refusal(404,'Event not found');
  const auditNotes=(await readAuditNotes(db,dayId)).filter(note=>note.eventId===event.id);
  const tieSettlements=(await readTieSettlements(db,dayId)).filter(settlement=>settlement.eventId===event.id);
  const stages=(await readCompletedStages(db,dayId)).filter(stage=>stage.eventId===event.id).map(stage=>stage.stage);
  const lists=event.relay?await readTeamLists(db,dayId):new Map<string,TeamListRead>();
  const races=await listRaces(db,dayId,event.id),meta=await readStepMeta(db,dayId,event.id);
  return {event,auditNotes,results:eventResults(eventState(event,races,await readRulings(db,dayId),auditNotes,tieSettlements,stages,await leadTimings(db,dayId,event.id),switchedOn(lists),(await readAddedMarks(db,dayId)).get(event.id))),
    summaries:races.filter(race=>race.event.id===event.id).map(race=>raceSummary(race,meta.get(race.id))),
    ...(event.relay?{teams:lists.get(event.id)!.teams}:{})};
}
/** The Added mark each event carries, by event id. */
export async function readAddedMarks(db:Database,dayId:string):Promise<Map<string,AddedMark>> {
  return new Map((await db.query('SELECT id,added_podium,added_by,added_at FROM events WHERE day_id=$1 AND added_podium IS NOT NULL',[dayId])).rows.map(row=>[row.id,{podium:row.added_podium,by:row.added_by,at:row.added_at.toISOString()}]));
}
const switchedOnRelays=async(db:Database,dayId:string)=>switchedOn(await readTeamLists(db,dayId));
/** Reuse persisted part and history times; queue ordering never depends on poll time. */
async function leadTimings(db:Database,dayId:string,eventId?:string) {
  const [scope,params]=eventScope(dayId,eventId);
  const rows=(await db.query(`SELECT p.race_id,p.part,p.saved_at,p.value FROM race_parts p JOIN races r ON r.id=p.race_id WHERE r.day_id=$1${scope}`,params)).rows;
  const map=new Map<string,ResultsRace['leadTimes']>();
  for(const row of rows) {const times=map.get(row.race_id)||{},part=row.part as keyof NonNullable<ResultsRace['leadTimes']>;const at=row.saved_at?.toISOString();if(at && (!times[part] || at>times[part]!)) times[part]=at;map.set(row.race_id,times);}
  // Track the saved fact's introduction (at save, or by a lead correction), so a later change to somebody else never refreshes an old warning.
  const published=(await db.query(`SELECT h.race_id,h.value,h.saved_at FROM race_part_history h JOIN races r ON r.id=h.race_id
    WHERE r.day_id=$1 AND h.part='runners' AND h.saved_at IS NOT NULL${scope} ORDER BY h.saved_at`,params)).rows;
  const current=new Map<string,Runner[]>(rows.filter(row=>row.part==='runners').map(row=>[row.race_id,runnersOf(row.value)]));
  for(const saved of published) for(const runner of current.get(saved.race_id)||[]) {
    const old=(saved.value as Runner[]|null)?.find(entry=>entry.id===runner.id);if(!old) continue;
    const times=map.get(saved.race_id)!,at=saved.saved_at.toISOString();
    const warningKey=`warning:${runner.id}` as const,addedKey=`added:${runner.id}` as const;
    const warnings=(runner.warnings||[]).filter(warning=>warning.kind!=='already-ran');
    if(warnings.length && !times[warningKey] && warnings.every(warning=>old.warnings?.some(previous=>previous.kind===warning.kind && previous.message===warning.message))) times[warningKey]=at;
    if(runner.addedAtFinish && old.addedAtFinish && !times[addedKey]) times[addedKey]=at;
  }
  return map;
}
/** Runs `read` on one snapshot of the database, given the day's revision as that snapshot has it. */
export async function resultsSnapshot<T>(pool:pg.Pool,dayId:string,read:(client:pg.PoolClient,revision:number)=>Promise<T>):Promise<T> {
  const client=await pool.connect();
  let failure:Error|boolean|undefined;
  try {
    const [,day]=await client.query(`BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY; SELECT revision FROM olympics_days WHERE id=${uuidLiteral(dayId)} AND active`) as unknown as pg.QueryResult[];
    if(!day.rowCount) throw newDay();
    const result=await read(client,Number(day.rows[0].revision));await client.query('COMMIT');return result;}
  catch(error) {
    failure=error instanceof Error?error:true;
    try {await client.query('ROLLBACK');} catch { /* Preserve the original transaction error. */ }
    throw error;
  } finally {client.release(failure);}
}

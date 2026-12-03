import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { Phone,Level } from '../../shared/domain.js';
import { changeReasonText,type AuditNote,type ChangeReason,type NoteTouch,type RunnerRuling } from '../../shared/rulings.js';
import { requireLevel } from '../access/permissions.js';
import { raceChange,type Database } from '../races/records.js';
/** All lead rulings share the day lock, current permission check and export revision. */
export function rulingChange<T>(pool:pg.Pool,phone:Phone,change:(client:pg.PoolClient,current:Phone)=>Promise<T>,minimum:Level='Lead') {
  return raceChange(pool,phone,async client=>{
    const current=(await client.query('SELECT id,day_id AS "dayId",name,level,profile_id AS "profileId" FROM sign_ins WHERE id=$1',[phone.id])).rows[0] as Phone;
    requireLevel(current,minimum);
    return change(client,current);
  });
}
export async function readRulings(db:Database,dayId:string):Promise<RunnerRuling[]> {
  return (await db.query('SELECT u.race_id AS "raceId",u.entry_id AS "entryId",u.disqualification,u.warning_checks AS "warningChecks",u.not_counted AS "notCounted",u.added_at_finish_checked AS "addedAtFinishChecked",u.added_at_finish_checked_by AS "addedAtFinishCheckedBy" FROM runner_rulings u JOIN races r ON r.id=u.race_id WHERE r.day_id=$1',[dayId])).rows;
}
export async function readAuditNotes(db:Database,dayId:string):Promise<Array<AuditNote & {eventId:string|null}>> {
  const rows=(await db.query('SELECT id,event_id AS "eventId",action,actor_name AS actor,occurred_at,message,comment,touches FROM audit_notes WHERE day_id=$1 ORDER BY sequence_number DESC',[dayId])).rows;
  return rows.map(({occurred_at,...note})=>({...note,at:occurred_at.toISOString()}));
}
/** A corrected entry is a new fact: its warnings are checked again and it counts again. */
export async function reopenEntryChecks(client:pg.PoolClient,raceId:string,entryId:string) {
  await client.query('INSERT INTO runner_rulings(race_id,entry_id,warning_checks,not_counted) VALUES($1,$2,$3,false) ON CONFLICT(race_id,entry_id) DO UPDATE SET warning_checks=EXCLUDED.warning_checks,not_counted=false',[raceId,entryId,'[]']);
}
/** Snapshot prose and touched identities, without depending on surviving phones or races. Answers the note's id and time. */
export async function writeAuditNote(client:pg.PoolClient,phone:Phone,eventId:string|null,note:Omit<AuditNote,'id'|'actor'|'at'>):Promise<Pick<AuditNote,'id'|'at'>> {
  const id=randomUUID();
  const at=(await client.query('INSERT INTO audit_notes(id,day_id,event_id,action,actor_name,message,comment,touches) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING occurred_at',[id,phone.dayId,eventId,note.action,phone.name,note.message,note.comment,JSON.stringify(note.touches)])).rows[0].occurred_at.toISOString();
  return {id,at};
}
/** A final's line-up changed by hand, with its reason: "Sam Patel <what> - Hurt", the reason also in the comment as a tie's comment is. */
export function writeChangeNote(client:pg.PoolClient,phone:Phone,eventId:string,action:string,what:string,reason:ChangeReason,touches:NoteTouch[]) {
  const comment=changeReasonText(reason);
  return writeAuditNote(client,phone,eventId,{action,message:`${phone.name} ${what} - ${comment}`,comment,touches});
}
/** Takes an event's Added mark off by hand: the scoring team says its medals are not in the scoring database. */
export const clearAddedMark=(client:pg.PoolClient,eventId:string)=>client.query('UPDATE events SET added_podium=NULL,added_by=NULL,added_at=NULL WHERE id=$1',[eventId]);
/**
 * Reopening an event's medals leaves their mark behind, matching no podium (an empty one), with who and when kept: once the
 * medals are confirmed again the event reads Changed since added, so the scoring team knows its database holds the old medals.
 */
export const reopenAddedMark=(client:pg.PoolClient,eventId:string)=>client.query("UPDATE events SET added_podium='' WHERE id=$1 AND added_podium IS NOT NULL",[eventId]);

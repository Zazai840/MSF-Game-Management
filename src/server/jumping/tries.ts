import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { alreadyTriedLine,bothTriesLine,correctedNumberLine,correctedTryLine,jumpValueRefusal,jumpWarnings,recordsTries,tryNumbers,tryText,type JumpEntry,type JumpingRead,type JumpWarning,type TryNumber,type TriesMeasure } from '../../shared/jump-tries.js';
import { runnerListRefusal } from '../../shared/runner-list.js';
import { actions,Refusal } from '../access/permissions.js';
import { raceChange,type Database } from '../races/records.js';
import { rulingChange,writeAuditNote } from '../rulings/records.js';
import { rulingDetails } from '../rulings/validation.js';
import { refuseOnceConfirmed,refuseOpenedTie,type JumpEvent } from './decided.js';
/** A jumping event recorded by tries, by its code; High Jump (a height, bar by bar) is not one. */
async function triesEvent(db:Database,dayId:string,code:string,lock=false):Promise<JumpEvent> {
  const event=(await db.query(`SELECT id,code,name,section,format,enabled,type,(type='relays') AS relay,zone,measure,phase FROM events WHERE day_id=$1 AND code=$2 AND zone='jumping' AND enabled${lock?' FOR UPDATE':''}`,[dayId,code])).rows[0] as JumpEvent|undefined;
  if(!event) throw new Refusal(404,'Event not found');
  if(!recordsTries(event.measure)) throw new Refusal(400,`${event.name} is not recorded by tries`);
  return event;
}
interface TryRow { wristband:number; try_no:TryNumber; value:number|null; warnings:JumpWarning[]; by_name:string; at:Date }
export const entriesOf=(rows:readonly TryRow[]):JumpEntry[]=>{
  const entries=new Map<number,JumpEntry>();
  for(const row of rows) {
    const entry=entries.get(row.wristband)??{wristband:row.wristband,tries:[]};
    entry.tries.push({n:row.try_no,value:row.value,warnings:row.warnings,by:row.by_name,at:row.at.toISOString()});
    entries.set(row.wristband,entry);
  }
  return [...entries.values()];
};
export const readTries=async(db:Database,eventId:string)=>(await db.query('SELECT wristband,try_no,value,warnings,by_name,at FROM jump_tries WHERE event_id=$1 ORDER BY wristband,try_no',[eventId])).rows as TryRow[];
/** One jumping event with every child's tries, at the day's revision. */
export async function readJumping(db:Database,dayId:string,code:string):Promise<JumpingRead> {
  const event=await triesEvent(db,dayId,code);
  const revision=Number((await db.query('SELECT revision FROM olympics_days WHERE id=$1',[dayId])).rows[0].revision);
  return {revision,event,entries:entriesOf(await readTries(db,event.id))};
}
const tryNumber=(value:unknown)=>{
  const found=tryNumbers.find(n=>n===value);
  if(!found) throw new Refusal(400,'Choose try 1 or try 2');
  return found;
};
/** A value as typed (a whole number), or null for a Foul. */
function tryValue(body:{value?:unknown;foul?:unknown}):number|null {
  if(body.foul===true) return null;
  const refusal=jumpValueRefusal(body.value);
  if(refusal) throw new Refusal(400,refusal);
  return body.value as number;
}
const wristbandOf=(value:unknown)=>{
  const refusal=runnerListRefusal([value]);
  if(refusal) throw new Refusal(400,refusal);
  return value as number;
};
export function jumpingRoutes(app:FastifyInstance,pool:pg.Pool) {
  const action=actions(app,pool);
  action('GET','/api/jumping/:code','Volunteer',(request,_reply,phone)=>readJumping(pool,phone.dayId,(request.params as {code:string}).code));
  // A recorder types a child's wristband, then each try: a value, or Foul. A warning is saved only with the recorder's Keep.
  action('POST','/api/jumping/:code/tries','Volunteer',async(request,_reply,phone)=>{
    const {code}=request.params as {code:string};
    const body=(request.body??{}) as {wristband?:unknown;try?:unknown;value?:unknown;foul?:unknown;keep?:unknown};
    const wristband=wristbandOf(body.wristband),n=tryNumber(body.try),value=tryValue(body);
    await raceChange(pool,phone,async(client,unchanged)=>{
      const event=await triesEvent(client,phone.dayId,code,true);
      refuseOnceConfirmed(event);
      const had=(await readTries(client,event.id)).filter(row=>row.wristband===wristband);
      const same=had.find(row=>row.try_no===n);
      if(same) {
        // The same try sent again (a retry after a lost answer) changes nothing; another value is somebody else's earlier entry.
        if(same.value===value) return unchanged();
        throw new Refusal(409,alreadyTriedLine(wristband,n,tryText(same.value,event.measure as TriesMeasure),same.by_name));
      }
      if(had.length>=2) throw new Refusal(409,bothTriesLine(wristband));
      if(n===2 && !had.length) throw new Refusal(409,`${wristband} has no try 1 yet. Record try 1 first.`);
      const warnings=jumpWarnings(event,wristband,n,value);
      if(warnings.length && body.keep!==true) throw new Refusal(409,'Choose Fix or Keep for the warning first');
      await client.query('INSERT INTO jump_tries(event_id,wristband,try_no,value,warnings,by_name) VALUES($1,$2,$3,$4,$5,$6)',[event.id,wristband,n,value,JSON.stringify(warnings.map(warning=>({...warning,kept:true}))),phone.name]);
    });
    return readJumping(pool,phone.dayId,code);
  });
  // A lead's correction: a try's value or Foul, or the child's wristband. Each change leaves an audit note, with the lead's comment when given.
  action('POST','/api/jumping/:code/correct','Lead',async(request,_reply,phone)=>{
    const {code}=request.params as {code:string};
    const {value:body,comment}=rulingDetails(request.body,false);
    const wristband=wristbandOf(body.wristband);
    const sent=body.tries===undefined?[]:Array.isArray(body.tries)?body.tries as Array<{try?:unknown;value?:unknown;foul?:unknown}>:null;
    if(!sent || (body.number===undefined && !sent.length)) throw new Refusal(400,'Choose what to change');
    const changes=sent.map(item=>({n:tryNumber(item?.try),value:tryValue(item??{})}));
    if(new Set(changes.map(change=>change.n)).size!==changes.length) throw new Refusal(400,'Choose each try once');
    const number=body.number===undefined?wristband:wristbandOf(body.number);
    await rulingChange(pool,phone,async(client,lead)=>{
      const event=await triesEvent(client,phone.dayId,code,true);
      const rows=(await readTries(client,event.id)),tries=rows.filter(row=>row.wristband===wristband);
      if(!tries.length) throw new Refusal(404,`${wristband} has no tries in this event`);
      if(number!==wristband && rows.some(row=>row.wristband===number)) throw new Refusal(409,`${number} already has tries in this event`);
      const notes:string[]=[];
      for(const change of changes) {
        const row=tries.find(item=>item.try_no===change.n);
        if(!row) throw new Refusal(409,`${wristband} has no try ${change.n} to change`);
        if(row.value===change.value) continue;
        notes.push(correctedTryLine(lead.name,event,wristband,change.n,row.value,change.value));
        row.value=change.value;
      }
      if(number!==wristband) notes.push(correctedNumberLine(lead.name,event,wristband,number));
      if(!notes.length) throw new Refusal(409,'Nothing to change: it already says that');
      // Warnings are worked out again for what the lead set, and are the lead's own to keep.
      for(const row of tries) {
        const warnings=jumpWarnings(event,number,row.try_no,row.value).map(warning=>({...warning,kept:true}));
        await client.query('UPDATE jump_tries SET value=$1,warnings=$2 WHERE event_id=$3 AND wristband=$4 AND try_no=$5',[row.value,JSON.stringify(warnings),event.id,wristband,row.try_no]);
      }
      if(number!==wristband) await client.query('UPDATE jump_tries SET wristband=$1 WHERE event_id=$2 AND wristband=$3',[number,event.id,wristband]);
      await refuseOpenedTie(client,phone.dayId,event,{entries:entriesOf(await readTries(client,event.id)),attempts:[],bar:null});
      for(const message of notes) await writeAuditNote(client,lead,event.id,{action:'correct-try',message,comment,touches:[]});
    });
    return readJumping(pool,phone.dayId,code);
  });
}

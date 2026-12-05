import type { ZoneEvent } from '../../shared/day.js';
import { medalsDecided,type EventPhase } from '../../shared/event-phase.js';
import type { Attempt } from '../../shared/high-jump.js';
import { jumpEventResults,medalsConfirmedLine,opensTieLine } from '../../shared/jump-results.js';
import type { JumpEntry } from '../../shared/jump-tries.js';
import { Refusal } from '../access/permissions.js';
import type { Database } from '../races/records.js';
import { readTieSettlements } from '../rulings/ties.js';
export type JumpEvent=ZoneEvent & {phase:EventPhase};
/** Recording stops once the medals are confirmed (a lead reopens them to let a late try in). */
export function refuseOnceConfirmed(event:Pick<JumpEvent,'code'|'phase'>) {
  if(medalsDecided(event.phase)) throw new Refusal(409,medalsConfirmedLine(event.code));
}
/**
 * A lead's correction on confirmed medals must leave them standing: called after the change is written, inside its
 * transaction, so a refusal rolls it back. Open events may change freely: their ties are settled before they are confirmed.
 */
export async function refuseOpenedTie(db:Database,dayId:string,event:JumpEvent,facts:{entries:readonly JumpEntry[];attempts:readonly Attempt[];bar:number|null}) {
  if(!medalsDecided(event.phase)) return;
  const settlements=(await readTieSettlements(db,dayId)).filter(item=>item.eventId===event.id);
  if(jumpEventResults({event,...facts,completed:true,added:null,settlements}).ties.length) throw new Refusal(409,opensTieLine(event.code));
}

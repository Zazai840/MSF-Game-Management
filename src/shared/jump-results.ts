import type { ZoneEvent } from './day.js';
import { addedStatus,type AddedMark,type AddedStatus } from './added-mark.js';
import { jumpersAt,type Attempt } from './high-jump.js';
import { bestTry,jumpWarningLines,rankByBest,recordsTries,tryText,type JumpEntry,type TriesMeasure } from './jump-tries.js';
import { ordinal } from './ordinal.js';
import type { ResultsSection } from './lead-results.js';
import type { AuditNote } from './rulings.js';
import type { InputRunning } from './stages.js';
import type { TieSettlement } from './ties.js';
/**
 * A jumping event's results (the 2025 and 2026 rulebooks): the highest best wins and the top 3 take the medals. Children
 * with the same best share a place; a lead settles any tie that touches a medal place, since the Day export holds one
 * child for each of 1st, 2nd and 3rd. There are no heats or final, so an event is complete once its medals are confirmed.
 */
export interface JumpFacts { event:ZoneEvent; entries:readonly JumpEntry[]; attempts:readonly Attempt[]; bar:number|null; completed:boolean; added:AddedMark|null; settlements:readonly TieSettlement[] }
export interface JumpResultRow { wristband:number; best:number|null; line:string; place:number|null; position:number|null; tied:boolean; settled:boolean }
export interface JumpTie { id:string; place:number; best:number; wristbands:number[]; impact:string }
export interface JumpEventResults {
  rows:JumpResultRow[]; ties:JumpTie[]; completed:boolean;
  /** The 1st, 2nd and 3rd the medals would be, once no tie is open; the confirmed medals are `inputJumping`. */
  podium:InputRunning|null; inputJumping:InputRunning|null; added:AddedStatus;
  mustSettleFirst:string[]; worthALook:string[]; section:ResultsSection;
}
/** A tie's children as a settlement stores them: they sit in no race, so the event stands in for the race. */
export const tieOrder=(eventId:string,wristbands:readonly number[])=>wristbands.map(wristband=>({raceId:eventId,entryId:String(wristband)}));
export const bestText=(best:number,event:Pick<ZoneEvent,'measure'>)=>`${best} ${event.measure==='count'?'jumps':'cm'}`;
const sameChildren=(order:TieSettlement['order'],wristbands:readonly number[])=>order.length===wristbands.length && wristbands.every(wristband=>order.some(entry=>entry.entryId===String(wristband)));
export function jumpEventResults(facts:JumpFacts):JumpEventResults {
  const {event}=facts,height=!recordsTries(event.measure);
  const children=height
    ?jumpersAt(facts.attempts,facts.bar).map(jumper=>({wristband:jumper.wristband,best:jumper.best,line:`${jumper.best===null?'No height cleared':`Best ${jumper.best} cm`} · ${jumper.out?'out':'still in'}`}))
    :facts.entries.map(entry=>({wristband:entry.wristband,best:bestTry(entry),line:entry.tries.map(item=>tryText(item.value,event.measure as TriesMeasure)).join(' · ')}));
  const ranked=rankByBest(children),ties:JumpTie[]=[],ordered=ranked.map(row=>({...row,settled:false}));
  // A tie touching a medal place is open until a lead's order for exactly those children is saved.
  for(let at=0;at<ranked.length && ranked[at].best!==null && ranked[at].place!<=3;) {
    const group=ranked.filter(row=>row.best===ranked[at].best);
    if(group.length>1) {
      const wristbands=group.map(row=>row.wristband).sort((a,b)=>a-b),id=`${group[0].best}|${wristbands.join(',')}`,place=ranked[at].place!;
      const settlement=facts.settlements.find(item=>item.tieId===id && sameChildren(item.order,wristbands));
      if(settlement) ordered.splice(at,group.length,...settlement.order.map(entry=>({...ordered.find(row=>String(row.wristband)===entry.entryId)!,settled:true})));
      else ties.push({id,place,best:group[0].best!,wristbands,impact:`medals:${group.map((_row,index)=>place+index).filter(position=>position<=3).join(',')}`});
    }
    at+=group.length;
  }
  let position=0;
  const rows=ordered.map(row=>({...row,position:row.best===null?null:++position}));
  const winner=(index:number)=>rows[index]?.best!=null?rows[index].wristband:null;
  const podium:InputRunning|null=ties.length?null:{eventCode:event.code,first:winner(0),second:winner(1),third:winner(2)};
  const inputJumping=facts.completed?podium:null,added=addedStatus(inputJumping,facts.added);
  const mustSettleFirst=ties.map(tie=>`Tie for ${ordinal(tie.place)}: ${tie.wristbands.join(', ')} (${bestText(tie.best,event)})`);
  const worthALook:string[]=[];
  if(height) {
    const still=jumpersAt(facts.attempts,facts.bar).filter(jumper=>!jumper.out).length;
    if(still) worthALook.push(`${still} still in at ${facts.bar} cm. Their best may rise.`);
  } else for(const entry of facts.entries) {
    if(entry.tries.length<2) worthALook.push(`${entry.wristband} has try 1 only.`);
    worthALook.push(...new Set(entry.tries.filter(item=>item.warnings.length).map(item=>jumpWarningLines(item.warnings,entry.wristband,event.section))));
  }
  const section:ResultsSection=ties.length?'Action required':facts.completed?(added.state==='added'?'Added':'To add'):rows.length?'Running':'Not started';
  return {rows,ties,completed:facts.completed,podium,inputJumping,added,mustSettleFirst,worthALook,section};
}
/** A child's place in words: "No mark", "2nd (tied)" while their tie is open, else their ordinal ("2nd" once a lead has settled the tie). */
export const jumpRowPlace=(row:Pick<JumpResultRow,'best'|'place'|'position'|'tied'|'settled'>)=>row.best===null?'No mark':row.tied && !row.settled?`${ordinal(row.place!)} (tied)`:ordinal(row.settled?row.position!:row.place!);
/** The line under an event on the Results list. */
export const jumpResultsLine=(results:Pick<JumpEventResults,'rows'|'ties'|'completed'|'added'>)=>
  results.ties.length?results.ties.length===1?'1 tie to settle':`${results.ties.length} ties to settle`
  :results.completed?(results.added.state==='changed'?'Changed since added':'Medals confirmed')
  :results.rows.length?`${results.rows.length} ${results.rows.length===1?'child':'children'} recorded`:'Not started';
/** What a lead's phone reads for one jumping event, and for the Results list. */
export interface JumpEventRead { event:ZoneEvent; results:JumpEventResults; auditNotes:AuditNote[] }
export interface JumpResultsRead { groups:Array<{name:string;events:Array<{event:ZoneEvent;results:JumpEventResults}>}> }
/** Recording stops once a lead confirms the medals, as on a running event: a late try would move medals the Day export already holds. */
export const medalsConfirmedLine=(code:string)=>`The medals for ${code} are confirmed. Ask a lead to reopen them before changing a try.`;
/** A lead's correction to confirmed medals that would leave a tie for a medal place to settle. */
export const opensTieLine=(code:string)=>`That would open a tie for a medal place in ${code}. Reopen the medals first, then change it.`;

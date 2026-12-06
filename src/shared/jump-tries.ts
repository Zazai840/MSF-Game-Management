import type { Measure,ZoneEvent } from './day.js';
import { ordinal } from './ordinal.js';
import { plainWristbandWarning,wristbandWarnings,type WristbandWarning } from './wristband-checks.js';
/**
 * Speed Bounce (a count of jumps in 30 seconds) and Long Jump (cm) give each child 2 tries and the best try counts; a
 * foul uses up a try. High Jump (height) is recorded bar by bar, not here.
 */
export type TriesMeasure=Extract<Measure,'count'|'cm'>;
export const recordsTries=(measure:Measure):measure is TriesMeasure=>measure==='count' || measure==='cm';
export const tryNumbers=[1,2] as const;
export type TryNumber=typeof tryNumbers[number];
/** What a try's box asks for, and the unit that follows its number ("34 jumps", "210 cm"). */
export const triesWords:Record<TriesMeasure,{box:string;unit:string}>={count:{box:'Number of jumps',unit:'jumps'},cm:{box:'Distance in cm',unit:'cm'}};
/** The largest value accepted: more is a slip of the finger, refused outright. */
export const largestValue=9999;
/** Values outside these are unusual, so they ask Fix or Keep: Long Jump under 40 or over 600 cm, Speed Bounce under 5 or over 120 jumps in 30 seconds. */
export const usualValues:Record<TriesMeasure,readonly [number,number]>={count:[5,120],cm:[40,600]};
/** A warning the recorder settled, or that waits for Fix or Keep. `kept` is a Keep (or a lead's own correction). */
export interface JumpWarning { kind:WristbandWarning['kind']|'unusual-value'; message:string; kept:boolean }
/** One try: its value, or null for a Foul. */
export interface JumpTry { n:TryNumber; value:number|null; warnings:JumpWarning[]; by:string; at:string }
/** One child's tries at one event, in try order. */
export interface JumpEntry { wristband:number; tries:JumpTry[] }
/** What the tries screen reads, live: the event and every child's tries. */
export interface JumpingRead { revision:number; event:ZoneEvent; entries:JumpEntry[] }
/** A child's row on the board: best try, and place (null with no mark: two fouls, or no valid try yet). Tied children share a place. */
export interface JumpRow extends JumpEntry { best:number|null; place:number|null; tied:boolean }
/** Why a typed value is refused outright (not a whole number, or too large), or null. */
export function jumpValueRefusal(value:unknown):string|null {
  if(!Number.isSafeInteger(value) || (value as number)<0) return 'Enter a whole number';
  if((value as number)>largestValue) return `Enter a number up to ${largestValue}`;
  return null;
}
/** The warnings a try has: its child's wristband (on try 1 only, where the child is first listed) and an unusual value. */
export function jumpWarnings(event:Pick<ZoneEvent,'section'|'measure'|'name'>,wristband:number,n:TryNumber,value:number|null):Omit<JumpWarning,'kept'>[] {
  const warnings:Omit<JumpWarning,'kept'>[]=n===1?wristbandWarnings(wristband,event.section):[];
  if(value!==null && recordsTries(event.measure)) {
    const [low,high]=usualValues[event.measure],{unit}=triesWords[event.measure];
    if(value<low || value>high) warnings.push({kind:'unusual-value',message:`${value} ${unit} is unusual for ${event.name}. It is usually ${low} to ${high} ${unit}.`});
  }
  return warnings;
}
/** A try in words: "210 cm", "34 jumps" or "Foul". */
export const tryText=(value:number|null,measure:TriesMeasure)=>value===null?'Foul':`${value} ${triesWords[measure].unit}`;
/** A child's best try: the longest distance or highest count, or null with no valid try. */
export const bestTry=(entry:JumpEntry)=>entry.tries.reduce<number|null>((best,item)=>item.value!==null && (best===null || item.value>best)?item.value:best,null);
/** Children ranked by their best, highest first: the highest takes first place, a tie shares its place (1, 1, 3), and children with no mark come last, in wristband order. */
export function rankByBest<T extends {wristband:number;best:number|null}>(items:readonly T[]):Array<T & {place:number|null;tied:boolean}> {
  const rows=items.slice().sort((a,b)=>(b.best??-1)-(a.best??-1) || a.wristband-b.wristband);
  return rows.map(row=>({...row,place:row.best===null?null:1+rows.filter(other=>(other.best??-1)>row.best!).length,tied:row.best!==null && rows.filter(other=>other.best===row.best).length>1}));
}
/** The board, best first, by the best of each child's tries. */
export const jumpBoard=(entries:readonly JumpEntry[]):JumpRow[]=>rankByBest(entries.map(entry=>({...entry,best:bestTry(entry)})));
/** The top 3 as medals go: every child whose place is 1 to 3, so a tie for 3rd shows both. */
export const topThree=(rows:readonly JumpRow[])=>rows.filter(row=>row.place!==null && row.place<=3);
/** The try a child is on: 1 for a new wristband, 2 after try 1, null once both are in. */
export const nextTry=(entry:JumpEntry|undefined):TryNumber|null=>!entry?1:entry.tries.length>=2?null:2;
/** A lead's correction as the audit note says it: "Sam changed 2050's try 1 in J7 Long Jump from 210 cm to Foul". */
export const correctedTryLine=(who:string,event:Pick<ZoneEvent,'code'|'name'|'measure'>,wristband:number,n:TryNumber,from:number|null,to:number|null)=>
  `${who} changed ${wristband}'s try ${n} in ${event.code} ${event.name} from ${tryText(from,event.measure as TriesMeasure)} to ${tryText(to,event.measure as TriesMeasure)}`;
export const correctedNumberLine=(who:string,event:Pick<ZoneEvent,'code'|'name'>,from:number,to:number)=>`${who} changed wristband ${from} to ${to} in ${event.code} ${event.name}`;
/** A try typed again with another value after it was recorded (a double tap is the same request, so it is answered quietly). */
export const alreadyTriedLine=(wristband:number,n:TryNumber,text:string,by:string)=>`${wristband} already has try ${n}: ${text}, recorded by ${by}. Ask a lead to change it.`;
export const bothTriesLine=(wristband:number)=>`${wristband} already has both tries. Check the wristband, or ask a lead to change a try.`;
/** A child's place in words: "2nd", "1st (tied)", or "No mark" with no valid try. */
export const jumpPlaceText=(row:Pick<JumpRow,'place'|'tied'>)=>row.place===null?'No mark':`${ordinal(row.place)}${row.tied?' (tied)':''}`;
/** What the recorder reads once a child's second try is in. */
export const jumpSavedLine=(row:JumpRow,measure:TriesMeasure)=>row.place===null?`${row.wristband} saved. No mark: both tries were fouls.`:`${row.wristband} saved. Best ${tryText(row.best,measure)}, ${jumpPlaceText(row)}.`;
/** A held warning's words: the volunteer's wristband wording, or the unusual value's own line. */
export const jumpWarningLines=(warnings:readonly Omit<JumpWarning,'kept'>[],wristband:number,section:ZoneEvent['section'])=>
  warnings.map(warning=>warning.kind==='unusual-value'?warning.message:plainWristbandWarning(warning as {kind:WristbandWarning['kind']},wristband,section)).join(' ');
/** How many children are recorded, above the entry box. */
export const recordedCountLine=(count:number,measure:TriesMeasure)=>`${count} ${count===1?'child':'children'} recorded · ${measure==='cm'?'longest':'highest'} of 2 tries counts`;

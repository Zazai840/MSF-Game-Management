import type { DayEvent } from './day.js';
/**
 * High Jump, bar by bar (the 2025 and 2026 rulebooks): the bar goes up after each clear, a child is out after 2 fails in
 * a row, and the highest cleared height counts. A try is a mark at the bar: cleared or failed.
 */
export const failsToBeOut=2;
/** The bar's first height and each raise offered: a rulebook gives neither, so a lead or recorder can type any whole cm. */
export const barLimits={min:20,max:300,raise:5};
/** What a phone shows for one High Jump event: the bar now (null until it is set) and every try in the order recorded. */
export interface HighJumpRead { event:Pick<DayEvent,'code'|'name'|'section'>; bar:number|null; attempts:Attempt[] }
export interface Attempt { wristband:number; height:number; cleared:boolean }
/** Where a child stands at the bar: not yet jumped it, failed once (one try left), cleared it, or out of the competition. */
export type Standing='waiting'|'one-fail'|'cleared'|'out';
export interface Jumper { wristband:number; attempts:Attempt[]; best:number|null; out:boolean; standing:Standing }
/** Fails in a row at the end of a child's tries (a clear starts the count again). */
export const failsInARow=(attempts:readonly Attempt[])=>attempts.length-1-attempts.map(attempt=>attempt.cleared).lastIndexOf(true);
export const isOut=(attempts:readonly Attempt[])=>failsInARow(attempts)>=failsToBeOut;
/**
 * Each child's tries (in the order recorded) as they stand at `bar`, highest cleared height first; a child with no
 * clear is last, in the order they started. Children who are still in and have not jumped the bar are `waiting`.
 */
export function jumpersAt(attempts:readonly Attempt[],bar:number|null):Jumper[] {
  const byChild=new Map<number,Attempt[]>();
  for(const attempt of attempts) byChild.set(attempt.wristband,[...byChild.get(attempt.wristband)||[],attempt]);
  const jumpers=[...byChild].map(([wristband,tries]):Jumper=>{
    const out=isOut(tries),here=tries.filter(attempt=>attempt.height===bar);
    const standing:Standing=out?'out':here.some(attempt=>attempt.cleared)?'cleared':here.length?'one-fail':'waiting';
    const cleared=tries.filter(attempt=>attempt.cleared).map(attempt=>attempt.height);
    return {wristband,attempts:tries,best:cleared.length?Math.max(...cleared):null,out,standing};
  });
  return jumpers.map((jumper,order)=>({jumper,order})).sort((a,b)=>(b.jumper.best??-1)-(a.jumper.best??-1) || a.order-b.order).map(({jumper})=>jumper);
}
/** The bar may go up once everyone still in has cleared it, and someone has. */
export const canRaise=(jumpers:readonly Jumper[])=>jumpers.some(jumper=>jumper.standing==='cleared') && jumpers.every(jumper=>jumper.standing==='cleared' || jumper.standing==='out');
/** Why a mark is refused, or null: the child is out, has cleared this bar already, or the bar is not set. */
export function markRefusal(jumpers:readonly Jumper[],bar:number|null,wristband:number):string|null {
  if(bar===null) return 'Set the bar first';
  const jumper=jumpers.find(item=>item.wristband===wristband);
  if(jumper?.out) return `${wristband} is out`;
  if(jumper?.standing==='cleared') return `${wristband} has already cleared ${bar} cm`;
  return null;
}
/** Whether a bar height is one the recorder can set: a whole number of cm in the limits. */
export const barRefusal=(value:unknown)=>Number.isInteger(value) && (value as number)>=barLimits.min && (value as number)<=barLimits.max?null:`Enter the bar in whole cm, ${barLimits.min} to ${barLimits.max}`;
/** The words under a child on the ladder: where they stand, or their best height. */
export function standingLine(jumper:Jumper,bar:number|null) {
  if(jumper.out) return jumper.best===null?'Out · no height cleared':`Out · best ${jumper.best} cm`;
  return {waiting:`Next at ${bar} cm`,'one-fail':`One more try at ${bar} cm`,cleared:`Cleared ${bar} cm`,out:''}[jumper.standing];
}
/**
 * Why a child's tries, in order, could not have happened, or null: a try after being out, a try at the same bar after a
 * clear, a try at a lower bar than the last clear, or at another bar after a fail. A lead's correction must leave them standing.
 */
export function attemptsRefusal(wristband:number,attempts:readonly Attempt[]):string|null {
  for(const [index,attempt] of attempts.entries()) {
    const before=attempts.slice(0,index),last=before.at(-1);
    if(isOut(before)) return `${wristband} would be out before their try at ${attempt.height} cm. Take that try back first.`;
    if(last && (last.cleared?attempt.height<=last.height:attempt.height!==last.height)) return `${wristband}'s try at ${attempt.height} cm would no longer follow their try at ${last.height} cm. Take the later tries back first.`;
  }
  return null;
}
/** A lead's correction to one try, for the audit note. */
export const correctedAttemptLine=(who:string,event:{code:string;name:string},wristband:number,height:number,from:boolean,to:boolean|null)=>
  `${who} ${to===null?`took back ${wristband}'s try at ${height} cm (${from?'cleared':'failed'})`:`changed ${wristband}'s try at ${height} cm from ${from?'cleared':'failed'} to ${to?'cleared':'failed'}`} in ${event.code} ${event.name}`;

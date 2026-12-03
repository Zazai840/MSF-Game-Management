/** A wristband number refused as already in the race, on the phone and the server: "2001 is already in this race". */
export const alreadyInRaceLine=(number:number)=>`${number} is already in this race`;
/** Hard refusals shared by Start line's wristband entry and the server. Warnings come separately. */
export function runnerListRefusal(value:unknown):string|null {
  if (!Array.isArray(value) || value.length===0) return 'Enter at least one wristband number';
  const seen=new Set<number>();
  for (const number of value) {
    if (!Number.isSafeInteger(number) || number<0) return 'Enter a whole wristband number';
    if (seen.has(number)) return alreadyInRaceLine(number);
    seen.add(number);
  }
  return null;
}
/**
 * Two children's wristbands exchanged in a heat's finishing order, times staying by place, so each takes the other's
 * time: the fix for a wristband clash when two times were mixed up. Null unless both hold a place.
 */
export function swapPlaces(order:readonly number[],first:number,second:number):number[]|null {
  const at=[order.indexOf(first),order.indexOf(second)];
  if(first===second || at.includes(-1)) return null;
  return order.map(number=>number===first?second:number===second?first:number);
}
/** What the swap does, on its sheet and in its audit note: "2001 takes 2002's place and time, 2002 takes 2001's". */
export const swapPlacesLine=(first:number,second:number)=>`${first} takes ${second}'s place and time, and ${second} takes ${first}'s`;
/** Why a swap is not offered: a child without a place has no time to take. */
export const swapNeedsPlacesLine='Both children need a place in the finishing order to swap';

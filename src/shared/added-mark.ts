import type { InputRunning } from './stages.js';
/**
 * The podium as the Day export's Input - Running row holds it, as one string. The Added mark stores the key of the podium
 * the scoring team added, and counts only while the confirmed medals still have that key: a changed medal place, or
 * medals reopened and decided differently, leaves the stored key behind, so the mark clears without anything clearing it.
 */
export const podiumKey=(input:InputRunning)=>JSON.stringify([input.first,input.second,input.third,input.teams?.map(team=>team&&[team.number,...team.wristbands])??null]);
/** Whether an event's confirmed medals are the podium last marked Added. */
export const isAdded=(input:InputRunning|null,addedKey:string|null|undefined)=>input!==null && addedKey!=null && addedKey===podiumKey(input);
export const addedWords={tag:'Added',mark:'Mark as added',unmark:'Not added'} as const;

import type { InputRunning } from './stages.js';
/** The scoring team's mark as stored on an event: the podium it was set against, who set it and when. */
export interface AddedMark { podium:string; by:string; at:string }
/**
 * The podium as the Day export's Input - Running row holds it, as one string. The mark stores the key of the podium the
 * scoring team added; reopening the medals leaves an empty key behind (`reopenAddedMark`), so a stored mark counts only
 * while the confirmed medals still have its key.
 */
export const podiumKey=(input:InputRunning)=>JSON.stringify([input.first,input.second,input.third,input.teams?.map(team=>team&&[team.number,...team.wristbands])??null]);
/**
 * Where an event stands for the scoring team: `to-add` (medals not added yet, or no mark), `added` (the confirmed
 * medals are the ones marked, `by` and `at` say who and when), or `changed` (a mark is stored but the confirmed medals are not the ones it was set against: corrected, or reopened and confirmed again).
 */
export type AddedStatus={state:'to-add'}|{state:'changed'}|({state:'added'} & Pick<AddedMark,'by'|'at'>);
export const addedStatus=(input:InputRunning|null,mark:AddedMark|null|undefined):AddedStatus=>
  !input || !mark?{state:'to-add'}:mark.podium===podiumKey(input)?{state:'added',by:mark.by,at:mark.at}:{state:'changed'};
export const addedWords={tag:'Added',changed:'Changed since added',mark:'Mark as added',unmark:'Take off Added mark'} as const;
/** What a lead is told before reopening confirmed medals: the Added mark stays, as Changed since added. */
export const reopenMedalsNote=`Reopening keeps the Added mark as "${addedWords.changed}" until the medals are confirmed and added again. Say why.`;

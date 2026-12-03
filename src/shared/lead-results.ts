import type { DayEvent } from './day.js';
import type { EventState } from './event-state.js';
import type { RelayTeam,TeamList } from './teams.js';
import type { FinalField } from './finals.js';
import type { RaceRead,RacePartName } from './races.js';
import type { RaceSummary } from './race-flow.js';
import type { AuditNote } from './rulings.js';
import type { AddedStatus } from './added-mark.js';
import type { Stage } from './stages.js';
import type { RaceReference,LeadItem,EventResults } from './results-rules.js';
export interface DayLeadItem extends LeadItem { race?:RaceReference; event:DayEvent }
/** What Results opens on: a lead item, or only its event; with `stage`, a Races card's Confirm the medals, which opens that screen. */
export type ResultsTarget=Pick<DayLeadItem,'event'> & Partial<DayLeadItem> & {stage?:Stage};
export interface EventSummary { needsYou:number; event:DayEvent; status:EventResults['status']; decidedWithoutFinal:boolean; added:AddedStatus; raceCount:number; provisional:boolean; latestNoteAt:string|null }
export interface ResultsRead { needsYou:DayLeadItem[]; groups:Array<{name:string;events:EventSummary[]}> }
/** The Results list: each event with its card, coloured and worded as its Races card (`cardState`, `leadCardLine`) and in Action required by Races' rule (`actionRequired`). */
export interface ResultsGridRead extends ResultsRead { groups:Array<{name:string;events:Array<EventSummary & {card:{state:EventState;line:string;actionRequired:boolean}}>}> }
/**
 * `summaries` is each live race of the event as the races read lists it (its steps and blocker), for the heat rows.
 * A relay's also carries its team list, which a lead picks a team to add to its Final from.
 */
export interface EventResultsRead { event:DayEvent; results:EventResults; summaries:RaceSummary[]; auditNotes:AuditNote[]; teams?:RelayTeam[] }
/**
 * One row of a race's history: a part as it stood when the race was saved (by the job's holder then) or after a lead
 * correction (by that lead). Rows an older build kept have no time or author.
 */
export interface SavedVersion { part:RacePartName; version:number; author:string|null; at:string|null }
/**
 * One race for a lead; a relay race also carries its team list and every switched-on relay's, for Correct teams' checks.
 * `deletion` is who deleted a deleted race (or called its re-run) and their comment, from its audit note; null when live.
 */
export interface LeadRaceRead { race:Omit<RaceRead,'final'> & {final?:FinalField}; history:SavedVersion[]; deletion:{by:string;comment:string|null}|null; teams?:RelayTeam[]; relays?:TeamList[] }
/** The Results list's sections in order; a card sits in the first one it fits, and Not started shows as one closed line. */
export const resultsSections=['Action required','Running','Final to run','To add','Added','Not started'] as const;
export type ResultsSection=typeof resultsSections[number];
type GridCard=ResultsGridRead['groups'][number]['events'][number];
/**
 * The section a Results card sits in. Final to run is a heats event whose heats are complete and whose medals are not
 * decided (its final made, waiting or running); it yields to Action required, which is where a lead's open problem or
 * medal confirmation must show.
 */
export function resultsSection(item:Pick<GridCard,'status'|'decidedWithoutFinal'|'event'|'card'|'added'>):ResultsSection {
  const {card}=item;
  if(card.state==='not-started') return 'Not started';
  if(card.actionRequired) return 'Action required';
  // The done events are split for the scoring team by the Added mark: the Changed since added ones are still to add.
  if(card.state==='done') return item.added.state==='added'?'Added':'To add';
  return item.status==='Heats complete - final to run' && item.event.format==='heats' && !item.decidedWithoutFinal?'Final to run':'Running';
}

import type { DayEvent,Zone } from './day.js';
import type { DayLeadItem } from './lead-results.js';
import { ordinal } from './ordinal.js';
import { entryName,type FinishingOrder,type RaceEntry,type RacePartName,type RaceRead,type RaceState } from './races.js';
import type { NotRankedReason } from './results-rules.js';
import type { EventState } from './event-state.js';
import { capitalised,entryCount,entryNoun,entryWord,type RelayTeam,type TeamList } from './teams.js';
import { issueLine,problemButtons } from './to-check.js';
import { wrongTimes } from './wrong-times.js';
/**
 * The race flow (docs/running-zone-design-system/race-flow.md): Home lists event groups, each with its races, and a
 * person does the one step their role names on a race. A step is one of the race's parts: Runners (check-in), Finishing order
 * and Times. Relays run in it too, a relay's teams typed into its heats at the start line.
 */
export const steps=['runners','positions','times'] as const;
export type Step=typeof steps[number];
export const stepParts:Record<Step,RacePartName>={runners:'runners',positions:'finish',times:'times'};
export const stepLabels:Record<Step,string>={runners:'Runners',positions:'Finishing order',times:'Times'};
/** A final has no times: it is decided by the finishing order. */
export const stepsOf=(race:Pick<RaceRead,'kind'>):readonly Step[]=>race.kind==='final'?['runners','positions']:steps;
/** A person's role, kept on their phone: one volunteer step, or Zone lead, who sees every step. */
export const roles=['start','finish','timer','lead'] as const;
export type Role=typeof roles[number];
export const roleLabels:Record<Role,string>={start:'Start line',finish:'Finish line',timer:'Timer',lead:'Zone lead'};
export const roleSteps:Record<Exclude<Role,'lead'>,Step>={start:'runners',finish:'positions',timer:'times'};
/** A job is a role, or the jumping zone's one volunteer job. The race screens only ever hold a Role. */
export const jobs=[...roles,'recorder'] as const;
export type Job=typeof jobs[number];
export const jobLabels:Record<Job,string>={...roleLabels,recorder:'Recorder'};
/** The jobs a volunteer picks from in each zone; Zone lead is the same in both. */
export const zoneJobs:Record<Zone,readonly Job[]>={running:['start','finish','timer'],jumping:['recorder']};
/** Whether a job belongs in a zone: Zone lead everywhere, a volunteer's job only in the zone that has it. */
export const jobInZone=(job:Job,zone:Zone)=>job==='lead' || zoneJobs[zone].includes(job);
/** What a job covers in each zone, as the switch-job sentences name it: a race in Running, an event in Jumping. */
const unitOf:Record<Zone,string>={running:'race',jumping:'event'};
/** Jumping has one job, so there is nothing to switch and no sentence. */
export const switchJobLine=(zone:Zone)=>zone==='running'?`You can switch job on any ${unitOf[zone]}.`:'';
export const jobSheetLine=(zone:Zone)=>`This changes what you see on every ${unitOf[zone]}. Switch back any time.`;
/** The one rule for who holds a role: Zone lead is a lead's only, so a lead made a volunteer no longer holds it. */
export const holdsRole=(role:Job,lead:boolean)=>role!=='lead' || lead;
/** A reported role as it counts now: none once the person no longer holds it. */
export const heldRole=(role:Job|null,lead:boolean)=>role && holdsRole(role,lead)?role:null;
/** The role whose step this is, as the screens name it: "Finish line". */
export const stepRole=(step:Step)=>roleLabels[(Object.keys(roleSteps) as Array<keyof typeof roleSteps>).find(role=>roleSteps[role]===step)!];
/** Each step's done button. */
export const doneButtons:Record<Step,string>={runners:"That's everyone",positions:'Save the order',times:'No more finishers'};
/** A heat usually has 6 runners (6 lanes; the 60m final takes the fastest 6). Only Races-tab events warn past it. */
export const usualRunnersPerRace=6;
export const usualSizeApplies=(event:Pick<DayEvent,'type'>)=>event.type==='races';
/** Every run is "Heat n", whatever its event format; an event has one final. */
export const raceName=(race:Pick<RaceRead,'kind'|'number'>)=>race.kind==='final'?'Final':`Heat ${race.number}`;
export const chipName=(race:Pick<RaceRead,'kind'|'number'>)=>race.kind==='final'?'F':`H${race.number}`;
/** "Sam", "Sam and Jo", "Sam, Priya and Jo". */
export const andList=(names:readonly string[])=>names.length<2?names.join(''):`${names.slice(0,-1).join(', ')} and ${names.at(-1)}`;
/** A finishing order place by place, as the times count them: the entry at each place, or null for a place emptied to fill again. */
export function placesBoard(finish:Pick<FinishingOrder,'order'|'empty'>):Array<string|null> {
  const placed=[...finish.order];
  return Array.from({length:placed.length+(finish.empty?.length||0)},(_,place)=>finish.empty?.includes(place)?null:placed.shift()??null);
}
/** The finishing order those places make. */
export function finishOf(board:ReadonlyArray<string|null>,didNotFinish:string[]):FinishingOrder {
  const empty=board.flatMap((id,place)=>id===null?[place]:[]);
  return {order:board.filter(id=>id!==null),didNotFinish,...(empty.length?{empty}:{})};
}
/** A finishing order keeping only the race's runners: anyone taken off drops out, and later places move up. An empty place stays. */
export function onlyRunners(finish:FinishingOrder,runners:readonly RaceEntry[]):FinishingOrder {
  const on=(id:string)=>runners.some(runner=>runner.id===id);
  return finishOf(placesBoard(finish).filter(id=>id===null || on(id)),finish.didNotFinish.filter(on));
}
/** A place (from 0) emptied and not filled again: "2nd place is empty". */
const emptyPlaceLine=(place:number)=>`${ordinal(place+1)} place is empty`;
/**
 * Why a race whose steps are all done does not save itself yet, or null: nobody checked in (on a relay, no team in it;
 * on a final, everyone Absent), a runner or team with no place (nor Did not finish), a placed runner with no time, a
 * time at a place with no runner (left when a runner came off the order), or a wrong time neither kept nor retyped.
 * Kept wristband warnings, and relay teams short of four here, never block it. It names the step the reason is about,
 * and its line reads after "Not in Results yet: ".
 */
export interface Blocker { step:Step; line:string }
export function stepBlocker(race:Pick<RaceRead,'kind'|'parts'|'event'>,relay=false):Blocker|null {
  const runners=race.parts.runners.value||[],finish=race.parts.finish.value;
  if(!runners.length) return {step:'runners',line:race.kind==='final'?(relay?'Every team is marked Absent':'Everyone is marked Absent'):relay?'No team is ticked':'Nobody is checked in'};
  const unplaced=runners.filter(runner=>!finish?.order.includes(runner.id) && !finish?.didNotFinish.includes(runner.id));
  if(unplaced.length) return {step:'positions',line:unplaced.length===1?`${entryName(unplaced[0])} has no place`:`${unplaced.length} ${entryNoun(relay)}s have no place`};
  if(finish?.empty?.length) return {step:'positions',line:emptyPlaceLine(finish.empty[0])};
  if(race.kind==='final') return null;
  const times=race.parts.times.value,places=times?.places||[];
  const untimed=finish!.order.findIndex((_,index)=>places[index]==null);
  if(untimed>=0) return {step:'times',line:`${ordinal(untimed+1)} place has no time`};
  // Finishers and times disagree only after a lead's correction, never on a saved race.
  const surplus=places.findIndex((time,index)=>index>=finish!.order.length && time!=null);
  if(surplus>=0) return {step:'times',line:`${ordinal(surplus+1)} place has a time but no ${entryWord(relay)}`};
  const wrong=wrongTimes(places,race.event.name).find(item=>!times!.keptWrong?.includes(item.index));
  return wrong?{step:'times',line:`${ordinal(wrong.index+1)} place's time needs Fix time or Keep`}:null;
}
/** What the Start line is asked before an entry the finish line has placed (place from 0) leaves the race: "36 has 5th place. Remove?" */
export const placedAsk=(name:string|number,place:number,verb:'Remove'|'Take off')=>`${name} has ${ordinal(place+1)} place. ${verb}?`;
/**
 * More times than a race can have, for the Timer: how many too many as the heading says it, and the sentence, "3 times
 * for 2 finishers." (before Finishing order is done, "3 times for 2 runners."); null when the `timed` places fit. A
 * race can have a time per finisher once Finishing order is done, before that per runner; an emptied place keeps its
 * time, so it counts.
 */
export function surplusTimes({race,steps}:{race:Pick<RaceRead,'parts'|'event'>;steps:RaceFlowRead['steps']},timed:number):{heading:string;line:string}|null {
  const finish=race.parts.finish.value,room=Math.max(steps.times?.expected||0,finish?placesBoard(finish).length:0),extra=timed-room;
  if(extra<=0) return null;
  const has=steps.positions?.state==='done'?`${room} ${room===1?'finisher':'finishers'}`:entryCount(room,race.event.relay);
  return {heading:`${extra===1?'One time':`${extra} times`} too many`,line:`${timed} times for ${has}.`};
}
/** The Timer's question for the place being timed (from 0): "3rd place time?", "Every place has a time" once full, or that there are too many. */
export const timerQuestion=(target:number,full:boolean,surplus:ReturnType<typeof surplusTimes>)=>surplus?surplus.heading:full?'Every place has a time':`${ordinal(target+1)} place time?`;
/** Who last changed a step and when, and who marked it done and when. */
export interface StepMeta { version:number; by:string|null; at:string|null; doneBy:string|null; doneAt:string|null }
/**
 * One step's status on one race. `count` is what has been entered (runners checked in, runners placed or Did not
 * finish, places timed) and `expected` what it would be when complete, or null when nothing says (Runners). Times
 * expects the finishers once Finishing order is done, before that every runner. Finishing order also counts its Did not finish.
 */
export interface StepStatus extends StepMeta { state:'not started'|'in progress'|'done'; count:number; expected:number|null; didNotFinish?:number }
const noMeta:StepMeta={version:0,by:null,at:null,doneBy:null,doneAt:null};
export function stepStatus(race:Pick<RaceRead,'parts'>,step:Step,meta:Partial<Record<RacePartName,StepMeta>>={}):StepStatus {
  const runners=race.parts.runners.value||[],finish=race.parts.finish.value,places=race.parts.times.value?.places||[];
  const placed=finish?.order.length||0,didNotFinish=finish?.didNotFinish.length||0,own=meta[stepParts[step]]??noMeta;
  const [count,expected]=step==='runners'?[runners.length,null]
    :step==='positions'?[placed+didNotFinish,runners.length]
    :[places.filter(time=>time!==null).length,meta.finish?.doneAt?placed:Math.max(runners.length,placed)];
  return {...own,state:own.doneAt?'done':count>0?'in progress':'not started',count,expected,...(step==='positions'?{didNotFinish}:{})};
}
/** A saved finishing order in words: "10 finished · 1 did not finish". */
export const finishedCount=(status:StepStatus)=>`${status.count-(status.didNotFinish||0)} finished`;
export const finishedWords=(status:StepStatus)=>`${finishedCount(status)}${status.didNotFinish?` · ${status.didNotFinish} did not finish`:''}`;
/**
 * A race as Home lists it: its name, state, when it was made and last changed, and each of its steps. `blocker` is the
 * server's reason the race would not save itself with every step done (`stepBlocker`), null when nothing but a done
 * button is missing or the race is saved.
 */
export interface RaceSummary { id:string; kind:RaceRead['kind']; number:number; state:RaceState; steps:Partial<Record<Step,StepStatus>>; blocker:Blocker|null }
/**
 * What a race still needs to reach Results, as one decision: the sentence of the Race screen's band and of a Results
 * heat row, and the step that sentence is about, where the row opens the race. The missing detail first ("Not in
 * Results yet: 6th place has no time."), else the first done button not tapped and its role ("Not in Results yet.
 * Finish line: tap Save the order."), else the last step, where the race saves. Once saved, "In Results." and no step;
 * `ask` adds who can change it, for a volunteer. Never "not saved": every tap is saved.
 */
export function raceNeed(race:Pick<RaceSummary,'kind'|'state'|'steps'|'blocker'>,ask=false):{line:string;step:Step|null} {
  const saved=race.state==='saved',words=capitalised(inResultsWords(saved));
  if(saved) return {line:`${words}.${ask?' Ask a lead to change it.':''}`,step:null};
  if(race.blocker) return {line:`${words}: ${race.blocker.line}.`,step:race.blocker.step};
  const missing=stepsOf(race).find(step=>race.steps[step]?.state!=='done');
  return missing?{line:`${words}. ${stepRole(missing)}: tap ${doneButtons[missing]}.`,step:missing}:{line:`${words}.`,step:stepsOf(race).at(-1)!};
}
export const raceNeeds=(...args:Parameters<typeof raceNeed>)=>raceNeed(...args).line;
/**
 * The band's sentence on a volunteer's Race screen: the same need, starting with whose turn it is, so nobody reads
 * another role's missing work as their own mistake ("Your turn · 2 runners have no place", "Waiting for Finish line ·
 * 2 runners have no place"). A lead's band, a saved race and a race with nothing missing keep `raceNeeds`' sentence.
 */
export function raceNeedsFor(race:Parameters<typeof raceNeed>[0],role:Role,ask=false) {
  const need=raceNeed(race,ask);
  if(role==='lead' || need.step===null || (!race.blocker && race.steps[need.step]?.state==='done')) return need.line;
  const mine=roleSteps[role]===need.step;
  const detail=race.blocker?race.blocker.line:mine?`tap ${doneButtons[need.step]}`:doneButtons[need.step];
  return `${mine?'Your turn':`Waiting for ${stepRole(need.step)}`} · ${detail}`;
}
/** Why making the final would be refused: the race it is about, the step to fix it on (none: Results on the event), and the line. */
export interface FinalReason { raceId:string; step:Step|null; line:string }
/**
 * What holds the final up, from the heats check sheet's first item: why the heat (`name`) is not ranked yet.
 * "Heat 1 has a time to check first".
 */
export function finalHold(kind:NotRankedReason|undefined,name:string):Omit<FinalReason,'raceId'> {
  if(kind==='times out of order' || kind==="finishers and times don't agree") return {step:'times',line:`${name} has a time to check first`};
  if(kind==='awaiting times') return {step:'times',line:`${name} needs its times first`};
  if(kind==='awaiting finishing order' || kind==='checked in') return {step:'positions',line:`${name} needs its finishing order first`};
  return {step:null,line:`${name} is not saved yet`};
}
/**
 * An event group: one event × one section, with its races in order. `nextHeat` is the number "+" makes, and
 * `finalAvailable` says "+ Final" can be tapped: a heats event with no final yet, every heat with runners saved.
 * `finalReason`, while `finalAvailable`, is the first thing the heats check would refuse the final for.
 * `heatsOpen` is whether a new heat can be made: false once its heats (a timed event: the event) are complete.
 * `medalsDecided` is whether a lead has decided its medals: Event complete, Final complete or Results without a final.
 * `medalsWaiting` is the lead's Confirm the medals waits on, while every race so far is saved and the medals are not
 * decided: Final complete once the final is saved, or Event complete on a timed event; `since` is its last race's save.
 */
export interface RaceGroup { event:DayEvent; races:RaceSummary[]; nextHeat:number; finalAvailable:boolean; finalReason:FinalReason|null; heatsOpen:boolean; medalsDecided:boolean;
  medalsWaiting:{stage:'final'|'event';since:string}|null }
/** The races list, versioned by the day revision: every switched-on event, in programme order. */
// No `from` field here or in RaceFlowRead: it marks a live changes frame (src/shared/live.ts, afterFrame).
export interface RacesRead { revision:number; groups:RaceGroup[] }
/**
 * One race in the flow, with its group (for the heat chips) and its steps. A relay's race also carries its relay's teams
 * (Still to run, a team's version for a leg change, the leg checks), every switched-on relay's teams for the checks, and
 * `nextTeam`, the number the next team typed in takes. A final with an Absent finalist's seed free carries `callUp`, the
 * next-ranked heat entry anyone can call up: its heat entry, its name ("2011", "Team 7") and its heat rank.
 */
export interface RaceFlowRead { revision:number; group:RaceGroup; race:RaceRead; steps:Partial<Record<Step,StepStatus>>; teams?:RelayTeam[]; relays?:TeamList[]; nextTeam?:number;
  callUp?:{entryId:string;who:string;position:number};
  /** Leads only: the names of the people whose reported role is each step's today. */
  inRole?:Partial<Record<Step,string[]>> }
/**
 * Whom a lead asks about a step: the last person who typed in it, or else up to three people in its role today and a
 * count of the rest ("+2"). A race is made with Runners at version 1 and the other parts at 0, in its maker's name.
 */
export function stepPeople(step:Step,status:Pick<StepMeta,'version'|'by'>,inRole:readonly string[]=[]) {
  if(status.by && status.version>(step==='runners'?1:0)) return status.by;
  return inRole.slice(0,3).join(', ')+(inRole.length>3?` +${inRole.length-3}`:'');
}
/** Whether a step on this race can be worked on now: the race is not saved, the step not done, and for Finishing order and Times someone is in the race. */
export function workable(race:Pick<RaceSummary,'state'|'steps'>,step:Step) {
  const status=race.steps[step];
  if(!status || race.state==='saved' || status.state==='done') return false;
  return step==='runners' || (race.steps.runners?.count||0)>0;
}
/** A group is done once its medals are decided; until then it stays in progress, even with every race saved. */
export const groupDone=(group:Pick<RaceGroup,'medalsDecided'>)=>group.medalsDecided;
/** Whether an event group's final is made: New race then opens it, and nobody makes another. */
export const finalMade=(group:{races:readonly Pick<RaceSummary,'kind'>[]})=>group.races.some(race=>race.kind==='final');
/**
 * Home's sections for a volunteer role: Ready for you (a race whose step for the role can be worked on now), In progress
 * (every other group not done) and Done, each in the day's programme as the races read lists the groups. A group with no
 * races is not listed, a relay with teams typed ahead included: New race makes its first.
 */
export function raceSections(groups:readonly RaceGroup[],role:Exclude<Role,'lead'>) {
  const listed=groups.filter(group=>group.races.length);
  const ready=listed.filter(group=>group.races.some(race=>raceStanding(race,role)==='yours'));
  const rest=listed.filter(group=>!ready.includes(group));
  return {ready,inProgress:rest.filter(group=>!groupDone(group)),done:rest.filter(groupDone)};
}
/** A race nobody is in yet, on its finish line and as That's everyone's refusal: on a final, nobody is marked Here yet. */
export const emptyRaceLine=(race:{kind:RaceRead['kind'];event:{relay:boolean}})=>race.kind==='final'?(race.event.relay?'No team is marked Here yet':'Nobody is marked Here yet'):race.event.relay?'No team is in this heat yet':'Nobody is checked in yet';
/**
 * Why a step cannot be marked done yet, or null: Runners needs someone checked in (on a final, someone Here),
 * Finishing order needs every runner placed or Did not finish and no place empty, and Times every wrong time kept or retyped (no time at all is
 * a heat nobody finished).
 */
export function doneBlocker(race:Pick<RaceRead,'kind'|'parts'|'event'>,step:Step):string|null {
  const runners:RaceEntry[]=race.parts.runners.value||[],finish=race.parts.finish.value,relay=race.event.relay;
  if(!runners.length) return emptyRaceLine(race);
  if(step==='positions') {
    const unplaced=runners.filter(runner=>!finish?.order.includes(runner.id) && !finish?.didNotFinish.includes(runner.id));
    if(unplaced.length) return unplaced.length===1?`${entryName(unplaced[0])} has no place yet`:`${entryCount(unplaced.length,relay)} have no place yet`;
    return finish?.empty?.length?emptyPlaceLine(finish.empty[0]):null;
  }
  if(step==='times') {
    const times=race.parts.times.value;
    const wrong=wrongTimes(times?.places||[],race.event.name).find(item=>!times!.keptWrong?.includes(item.index));
    if(wrong) return `${ordinal(wrong.index+1)} place's time needs Fix time or Keep`;
  }
  return null;
}
/** Whether a race counts, in the words every screen uses: never "saved", so nobody thinks their taps were lost. */
export const inResultsWords=(saved:boolean)=>saved?'in Results':'not in Results yet';
/** What a lead's done button answers on a step already done: that it is, and what the race still needs, in the band's words. */
export const alreadyDoneLine=(race:Parameters<typeof raceNeeds>[0],step:Step)=>`${alreadyDone(step)} ${raceNeeds(race)}`;
/** "Runners are already done.", "Finishing order is already done.", "Times are already done.": the verb agrees with the step's name. */
const alreadyDone=(step:Step)=>`${stepLabels[step]} ${step==='positions'?'is':'are'} already done.`;
/** What a step needs ("Heat 3 needs times") and what it says once done but the race not saved ("Heat 3 checked in"). */
const stepNeeds:Record<Step,string>={runners:'runners',positions:'the finishing order',times:'times'};
const stepDone:Record<Step,string>={runners:'checked in',positions:'order saved',times:'timed'};
/** "Heat 3", "Heats 3 and 4", "Heats 1 and 2 and the final", "The final": the final is never counted as a heat. */
export function heatList(races:readonly Pick<RaceSummary,'kind'|'number'>[]) {
  const heats=races.filter(race=>race.kind!=='final'),named=heats.length?`${heats.length>1?'Heats':'Heat'} ${andList(heats.map(race=>String(race.number)))}`:'';
  return races.some(race=>race.kind==='final')?named?`${named} and the final`:'The final':named;
}
/** A tie that holds the final up, naming every heat with a tied runner: "Heats 1 and 2 have a tie to settle first". */
export const tieHold=(races:readonly Pick<RaceSummary,'kind'|'number'>[]):Omit<FinalReason,'raceId'>=>
  ({step:'times',line:`${heatList(races)||'A heat'} ${races.length>1?'have':'has'} a tie to settle first`});
/**
 * Where a race stands for a viewer, the one decision its chip's colour and words, its card's line and Home's sections
 * all read. A volunteer: `yours` (their step can be worked on now), `step done`, `no step` (a final has no times for
 * the Timer), `with others` (their step waits on someone) or `in results` (the race is saved). A lead: `yours` (every
 * step done but the race not saved, so it waits for them), `in progress` or `in results`.
 */
export type RaceStanding='yours'|'step done'|'no step'|'with others'|'in progress'|'in results';
export function raceStanding(race:Pick<RaceSummary,'state'|'steps'>,role:Role):RaceStanding {
  if(race.state==='saved') return 'in results';
  if(role==='lead') return Object.values(race.steps).every(step=>step?.state==='done')?'yours':'in progress';
  const step=roleSteps[role],status=race.steps[step];
  if(!status) return 'no step';
  return status.state==='done'?'step done':workable(race,step)?'yours':'with others';
}
/**
 * A race's standing in words, and where it comes on a card: what waits for the viewer (0), their step done or, for a
 * lead, the race in progress (1), the race saved (2), then a race still with others (3). `joins` is how a card line
 * puts it after the races: "Heats 3 and 4 need times", "Heat 2 is waiting", "Heat 1 checked in", "The final: check who is here".
 */
type RaceWord={rank:number} & ({joins:'needs';what:string}|{joins:'is';what:'waiting'|'checking in'}|{joins:'reads';what:string}|{joins:'final check'});
function raceWord(race:Pick<RaceSummary,'kind'|'state'|'steps'>,role:Role):RaceWord {
  const standing=raceStanding(race,role);
  if(standing==='in results') return {joins:'reads',what:role==='lead'?'saved':'done',rank:2};
  if(standing==='in progress') return {joins:'reads',what:'in progress',rank:1};
  if(role==='lead') return {joins:'needs',what:'a lead',rank:0};
  const step=roleSteps[role];
  if(standing==='step done') return {joins:'reads',what:stepDone[step],rank:1};
  if(standing==='yours') return race.kind==='final' && step==='runners'?{joins:'final check',rank:0}:{joins:'needs',what:stepNeeds[step],rank:0};
  return {joins:'is',what:race.steps.runners?.state==='done'?'waiting':'checking in',rank:3};
}
/** A race's word on its own, as its chip says it: "needs times", "waiting", "checked in", "check who is here". */
const wordText=(word:RaceWord)=>word.joins==='final check'?'check who is here':word.joins==='needs'?`needs ${word.what}`:word.what;
/** A heat chip's colour for a viewer: ready when the race is theirs now, waiting while it is with others, else done. */
const chipStates:Record<RaceStanding,'done'|'ready'|'waiting'>={yours:'ready','step done':'done','no step':'done','in results':'done','with others':'waiting','in progress':'waiting'};
export const chipState=(race:Pick<RaceSummary,'state'|'steps'>,role:Role)=>chipStates[raceStanding(race,role)];
/** A heat chip's name in words, so its state never rests on colour alone: "Heat 3, needs times", "Heat 1, checked in". */
export const chipLabel=(race:Pick<RaceSummary,'kind'|'number'|'state'|'steps'>,role:Role)=>`${raceName(race)}, ${wordText(raceWord(race,role))}`;
/**
 * A race card's status line, each race's state in the viewer's step: "Heats 3 and 4 need times · Heats 1 and 2 done",
 * "Heat 1 checked in · Heat 2 is checking in", "Heats 1 and 2 and the final done", "The final: check who is here".
 */
export function groupStatus(group:Pick<RaceGroup,'races'>,role:Role) {
  const words=group.races.map(race=>raceWord(race,role)),texts=words.map(wordText);
  return [...new Map(words.map((word,index)=>[texts[index],word])).entries()].sort(([,a],[,b])=>a.rank-b.rank).map(([text,word])=>{
    const races=group.races.filter((_,index)=>texts[index]===text),list=heatList(races),many=races.length>1;
    if(word.joins==='final check') return `${list}: ${text}`;
    if(word.joins==='needs') return `${list} ${many?'need':'needs'} ${word.what}`;
    if(word.joins==='is') return `${list} ${many?'are':'is'} ${word.what}`;
    return `${list} ${word.what}`;
  }).join(' · ');
}
type FinalGroup=Pick<RaceGroup,'event'|'races'|'heatsOpen'>;
/** Heats still running towards a final: a heats event whose heats are not complete (no final made, no results without one). */
const heatsRunning=(group:FinalGroup)=>group.event.format==='heats' && group.heatsOpen;
const savedHeats=(group:FinalGroup)=>group.races.filter(race=>race.kind!=='final' && race.state==='saved');
/** Under a volunteer's chips while heats run: who makes the final, and when. */
export const volunteerFinalLine=(group:FinalGroup)=>heatsRunning(group)?'A lead makes the final once every heat has run.':null;
/** A lead's card while heats run, once a heat is saved and nothing waits: "Heat 2 saved · make the final once every heat has run". */
export const leadFinalLine=(group:FinalGroup)=>heatsRunning(group) && savedHeats(group).length?`${groupStatus(group,'lead')} · make the final once every heat has run`:null;
/** New race in place of Create heat, once a section's heats are complete (its final made, or results without one). */
const finishedLine=(section:string,final:boolean,ask:string)=>`${section} ${final?'final is':'heats are'} finished. Ask a lead to ${ask}.`;
export const heatsFinishedLine=(group:Pick<RaceGroup,'event'>)=>finishedLine(group.event.section,false,'add another heat');
/** New relay in place of its choices, on a day with no relay switched on. Volunteers read it too. */
export const noRelaysLine='This day has no relays. A zone lead can switch them on in Day setup, Events.';
/** A race whose stage is complete, on its screen and in the refusal of its writes: "Girl Cubs heats are finished. Ask a lead to change this race." */
export const raceFinishedLine=(race:{kind:string;event:Pick<RaceGroup['event'],'section'>})=>finishedLine(race.event.section,race.kind==='final','change this race');
/** The sheet "+ Final" opens: the heat count to check against what the lead saw, and that the heats end. */
export function finalConfirm(group:FinalGroup) {
  const saved=savedHeats(group).length;
  return {title:`Have all ${group.event.section} heats run?`,text:`${saved} ${saved===1?'heat':'heats'} saved. The final takes the fastest 6${group.event.relay?' teams':''}, and no more heats can be added.`};
}
const ownIssues=(group:Pick<RaceGroup,'event'>,issues:readonly DayLeadItem[])=>issues.filter(item=>item.event.code===group.event.code);
/** The check sheet a lead's Confirm the medals opens on this card, shown only once nothing of the event is in To check. */
export const medalsToConfirm=(group:Pick<RaceGroup,'event'|'medalsWaiting'>,issues:readonly DayLeadItem[])=>!ownIssues(group,issues).length && group.medalsWaiting?.stage||null;
/** Every heat so far is saved and nothing holds the final back: the lead's Make the final. A lead's Action required counts it (`actionRequired`). */
export const finalToMake=(group:Pick<RaceGroup,'finalAvailable'|'finalReason'>)=>group.finalAvailable && !group.finalReason;
/**
 * A lead's card status line: the event's To check line first, then what its medals wait on, "Medals decided" once
 * confirmed, then the final waiting to be made, else the final's line or each race's state.
 */
export function leadLine(group:Pick<RaceGroup,'event'|'races'|'heatsOpen'|'medalsDecided'|'medalsWaiting'|'finalAvailable'|'finalReason'>,issues:readonly DayLeadItem[]) {
  const own=ownIssues(group,issues),stage=medalsToConfirm(group,issues);
  if(own.length) return issueLine(own);
  if(stage) return stage==='final'?'Final saved · confirm the medals':'Every race saved · confirm the medals after the last race';
  if(finalToMake(group)) return 'All heats saved · make the final';
  return group.medalsDecided?'Medals decided':leadFinalLine(group)??groupStatus(group,'lead');
}
/** A lead's card words for an event, the same on Races and Results: "No races yet" before its first race, then the lead's line. */
export const leadCardLine=(group:Parameters<typeof leadLine>[0],issues:readonly DayLeadItem[])=>group.races.length?leadLine(group,issues):'No races yet';
/**
 * A lead's card problems: the first two problem buttons of its open To check items (one per race, one for its ties) and how many more there are. With
 * a button the card drops its status line; `finalReason` is its final's reason unless that is one of these problems
 * (an item of the race the reason names, or a tie with a runner in it).
 */
export function cardProblems(group:Pick<RaceGroup,'event'|'finalReason'>,issues:readonly DayLeadItem[]) {
  const own=ownIssues(group,issues),buttons=problemButtons(own),reason=group.finalReason;
  return {buttons:buttons.slice(0,2),more:Math.max(0,buttons.length-2),finalReason:reason && own.some(item=>item.raceId===reason.raceId || item.tie?.raceIds.includes(reason.raceId))?null:reason};
}
/** A Results card's colour: Done once the medals are decided, Running once a race is made, else Not started. */
export const cardState=(group:Pick<RaceGroup,'races'|'medalsDecided'>):EventState=>group.medalsDecided?'done':group.races.length?'running':'not-started';
/** An event in a lead's Action required, on Races and on Results: it has races, and an open issue, medals or a final waiting on the lead. */
export const actionRequired=(group:Pick<RaceGroup,'event'|'races'|'medalsWaiting'|'finalAvailable'|'finalReason'>,issues:readonly DayLeadItem[])=>group.races.length>0 && (ownIssues(group,issues).length>0 || !!group.medalsWaiting || finalToMake(group));
/** A lead's sections: Action required (`ready`, by `actionRequired`); the rest as for everyone. */
export function leadSections(groups:readonly RaceGroup[],issues:readonly DayLeadItem[]) {
  const listed=groups.filter(group=>group.races.length);
  const ready=listed.filter(group=>actionRequired(group,issues));
  const rest=listed.filter(group=>!ready.includes(group));
  return {ready,inProgress:rest.filter(group=>!groupDone(group)),done:rest.filter(groupDone)};
}
/** A write refused because someone changed it first: "Tom Barker changed this a moment ago", or "Someone ..." when nobody is named. */
export const changedLine=(by:string|null)=>`${by??'Someone'} changed this a moment ago`;

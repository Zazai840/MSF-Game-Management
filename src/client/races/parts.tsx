import { createContext,useContext,useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode } from 'react';
import { chipLabel,chipName,chipState,finalConfirm,finishedCount,raceNeedsFor,jobLabels,roleSteps,stepLabels,stepPeople,stepsOf,type RaceGroup,type RaceSummary,type Job,type Role,type Step,type StepStatus } from '../../shared/race-flow.js';
import type { ResultsTarget } from '../../shared/lead-results.js';
import { initials,reportLink,useTestBuild } from '../shell/app-bar.js';
import { entryCount } from '../../shared/teams.js';
import { jumpingBetaLine,zoneNames,type Zone } from '../../shared/day.js';
import { failureLine } from '../../shared/request-failure.js';
import { useSheetEntry } from '../shell/addresses.js';
import { useSheetFocus } from './sheet-focus.js';
/** The design system's line icons (components/Icon/README.md). */
const paths={
  flag:<><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></>,
  list:<><path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 6h1M4 12h1M4 18h1"/></>,
  stopwatch:<><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M10 2h4"/></>,
  hurdle:<><path d="M6 21V9M18 21V9"/><path d="M4 7h16v4H4z"/></>,
  trophy:<><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8 20h8M10 17h4"/></>,
  sliders:<><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/></>,
  dashboard:<><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></>,
  check:<path d="M5 12.5l4.5 4.5L19 7.5"/>,
  warning:<><path d="M12 3.5L2.5 20h19L12 3.5z"/><path d="M12 10v4.5"/><path d="M12 17.5v.01"/></>,
  close:<path d="M7 7l10 10M17 7L7 17"/>,
  plus:<path d="M12 5v14M5 12h14"/>,
  pencil:<><path d="M4 20l1-4L16 5l3 3L8 19l-4 1z"/><path d="M14 7l3 3"/></>,
  drag:<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3.4"/>,
  more:<path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.6"/>,
  eye:<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></>,
  'chevron-left':<path d="M15 6l-6 6 6 6"/>,
  'chevron-right':<path d="M9 6l6 6-6 6"/>,
  'chevron-down':<path d="M6 9l6 6 6-6"/>,
  swap:<><path d="M4 8h15l-3.5-3.5"/><path d="M20 16H5l3.5 3.5"/></>,
  jump:<><path d="M3 19c3-10 6-14 9-14s6 4 9 14"/><path d="M3 19h18"/></>,
  lock:<><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></>
};
export type IconName=keyof typeof paths;
export const Icon=({name,className=''}:{name:IconName;className?:string})=><svg className={`rz-icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
/** The 8-point star, the design system's medal shape. */
export const Star=()=><svg className="rz-star" viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="7" width="26" height="26" rx="3"/><rect x="7" y="7" width="26" height="26" rx="3" transform="rotate(45 20 20)"/></svg>;
/** The star texture on navy; each needs its own pattern id. */
export function Pattern() {
  const id=`rz-star-${useId().replace(/:/g,'')}`;
  return <svg className="rz-pattern" aria-hidden="true"><defs><pattern id={id} width="44" height="44" patternUnits="userSpaceOnUse"><g>
    <rect x="12" y="12" width="20" height="20"/><rect x="12" y="12" width="20" height="20" transform="rotate(45 22 22)"/><path d="M0 22H8M36 22H44M22 0V8M22 36V44"/>
  </g></pattern></defs><rect width="100%" height="100%" fill={`url(#${id})`}/></svg>;
}
export const roleIcons:Record<Job,IconName>={start:'flag',finish:'list',timer:'stopwatch',recorder:'pencil',lead:'dashboard'};
export const zoneIcons:Record<Zone,IconName>={running:'stopwatch',jumping:'jump'};
/** What each job does, on Join and in the role sheet. */
export const roleDescriptions:Record<Job,string>={start:'Type wristband numbers before the start',finish:'Tap runners as they cross the line',timer:'Type times from the stopwatch',recorder:'Type each try as a child jumps',lead:'See and fix every step. Needs the lead code.'};
/** The zone this phone works. The screen root, the app bar's name and the lead's bar follow it; Running is the default. */
export const ZoneContext=createContext<Zone>('running');
/** The screen root: the design system's tokens apply only inside it. A test build shows its commit and Report a bug over every screen. */
export function Screen({screen,wide=false,narrow=false,children}:{screen:string;wide?:boolean;narrow?:boolean;children:ReactNode}) {
  const testBuild=useTestBuild(),zone=useContext(ZoneContext);
  return <div className={`rz-screen rz-zone-${zone} rz-app${wide?' rz-app--wide':''}${narrow?' rz-app--narrow':''}`}>
    {testBuild && <div className="rz-testbuild"><span>Test build · {testBuild.commit.slice(0,7)}</span><a href={reportLink(testBuild,screen)} target="_blank" rel="noreferrer">Report a bug</a></div>}
    {zone==='jumping' && <div className="rz-betaband"><b>Beta</b><span>{jumpingBetaLine}</span></div>}
    {children}
  </div>;
}
/** The job band, full width below the top bar on Races and on a race: "Your role is FINISH LINE" on the job's colour. It opens Switch job, except a Jumping volunteer's, which has one job and is only a label. */
export function JobBand({role,onOpen}:{role:Job;onOpen?:()=>void}) {
  const words=<><Icon name={roleIcons[role]}/><span>Your role is <strong>{jobLabels[role]}</strong></span></>;
  if(!onOpen) return <div className={`rz-jobband rz-jobband--${role}`}>{words}</div>;
  return <button type="button" className={`rz-jobband rz-jobband--${role}`} aria-label={`Your role is ${jobLabels[role]}. Change job`} onClick={onOpen}>
    {words}<Icon name="chevron-down" className="rz-icon--chevron"/>
  </button>;
}
/**
 * The band below the job band on a race: what the race still needs to reach Results, or that it is in Results. A volunteer's starts with whose turn it is
 * ("Your turn", with a gold dot, or "Waiting for Finish line"); a lead's is the plain sentence. It changes as the race does.
 * `ask` adds, for a volunteer on a saved race, who can change it: "In Results. Ask a lead to change it."
 */
export function NeedsBand({race,role,ask=false}:{race:Parameters<typeof raceNeedsFor>[0];role:Role;ask?:boolean}) {
  const saved=race.state==='saved',line=raceNeedsFor(race,role,ask),mine=line.startsWith('Your turn');
  return <p className={saved?'rz-needsband rz-needsband--saved':mine?'rz-needsband rz-needsband--mine':'rz-needsband'} aria-live="polite">{saved && <Icon name="check"/>}<span>{line}</span></p>;
}
/** The avatar: your initials. It opens the avatar menu (Log out), which its label names. */
export function Avatar({name,onOpen,label}:{name:string;onOpen:(anchor:HTMLElement)=>void;label:string}) {
  return <button type="button" className="rz-avatar" aria-label={label} onClick={event=>onOpen(event.currentTarget)}>{initials(name)}</button>;
}
/** Home's app bar: MSF Olympics, the zone's name (Running Zone), then the avatar. */
export function HomeBar({children}:{children:ReactNode}) {
  const zone=useContext(ZoneContext);
  return <header className="rz-appbar rz-appbar--compact rz-appbar--home"><Pattern/>
    <div className="rz-appbar__brand"><span className="rz-appbar__eyebrow" style={{fontSize:12}}>MSF Olympics</span><span className="rz-appbar__name">{zoneNames[zone]} <span>Zone</span></span></div>
    <div className="rz-appbar__end">{children}</div>
  </header>;
}
/** An event's code, shown only in the Zone lead role (volunteers find their race by name), and never while it is on its way. */
export const CodeTag=({code,role}:{code:string;role:Job})=>role==='lead' && code?<span className="rz-code-tag">{code}</span>:null;
/** A race's app bar: back to Races, the event group (with its code in the Zone lead role), then (for a lead) race actions and the avatar. */
export function RaceBar({title,code,role,onBack,children}:{title:string;code:string;role:Job;onBack:()=>void;children:ReactNode}) {
  return <header className="rz-appbar rz-appbar--compact rz-appbar--race"><Pattern/>
    <div className="rz-appbar__race"><button type="button" className="rz-backlink" aria-label="Back to Races" onClick={onBack}><Icon name="chevron-left" className="rz-icon--bold"/></button>
      {/* Up to two lines, the code tag flowing after the last word, so a long event name still shows its section. */}
      <div className="rz-appbar__heading"><h1>{title}</h1> <CodeTag code={code} role={role}/></div></div>
    <div className="rz-appbar__end" style={{gap:2}}>{children}</div>
  </header>;
}
/**
 * One chip per race of an event group, then "+" for the next heat and, for a lead when it applies, "+ Final". States follow the
 * viewer's step, and every chip says its state in words. `current` is the race open now (gold with a ring); on a race
 * screen a race ready for you that is not open gets a ring and a gold dot. A final that would be refused greys "+ Final"
 * with the reason beside it, which opens what it is about.
 */
export function HeatChips({races,role,current,onRace,onAdd,onFinal,finalReason,finalHeld=!!finalReason,nextHeat}:{races:readonly RaceSummary[];role:Role;current?:string;nextHeat:number;
  onRace:(id:string)=>void;onAdd?:()=>void;onFinal?:()=>void;finalReason?:ReactNode;finalHeld?:boolean}) {
  // `finalHeld` greys "+ Final" where the reason is said elsewhere: a lead's card with a problem button for it.
  // "+" sits right after the last heat, before the final (races come heats first, then the final).
  const heats=races.filter(race=>race.kind!=='final').length;
  const chip=(race:RaceSummary)=>{
    const state=chipState(race,role),here=race.id===current;
    const kind=here?'current':state==='done'?'done':state==='ready'?current?'pending':'ready':'waiting';
    return <li key={race.id}><button type="button" className={`rz-heat rz-heat--${kind}`} aria-current={here?'page':undefined}
      aria-label={here?`${chipLabel(race,role)}, this race`:chipLabel(race,role)} onClick={()=>{if(!here) onRace(race.id);}}>
      {chipName(race)}{state==='done' && !here && <Icon name="check"/>}
    </button></li>;
  };
  return <ol className="rz-heats" aria-label="Heats">
    {races.slice(0,heats).map(chip)}
    {onAdd && <li><button type="button" className="rz-heat rz-heat--add" aria-label={`Add heat ${nextHeat}`} onClick={onAdd}><Icon name="plus"/></button></li>}
    {races.slice(heats).map(chip)}
    {onFinal && <li><button type="button" className="rz-heat rz-heat--final" aria-label="Create the final from the fastest 6" aria-disabled={finalHeld?true:undefined}
      onClick={finalHeld?undefined:onFinal}>+ Final</button></li>}
    {onFinal && finalReason && <li>{finalReason}</li>}
  </ol>;
}
/**
 * Why a lead's final would be refused, beside "+ Final" and under New race's greyed Final. Tapping it opens what it is
 * about: that race on its step, or Results on the event when no step fixes it.
 */
export function FinalReasonButton({group,onRace,onResults}:{group:Pick<RaceGroup,'event'|'finalReason'>;onRace:(id:string,step:Step)=>void;onResults:(target:ResultsTarget)=>void}) {
  const reason=group.finalReason!;
  return <button type="button" className="rz-heat-reason" onClick={()=>reason.step===null?onResults({event:group.event}):onRace(reason.raceId,reason.step)}><Icon name="warning"/>{reason.line}</button>;
}
/** A step's status in words: "5 checked in" (on a relay "5 teams"), "2 of 8", "10 finished", "Not started". */
export function stepWords(step:Step,status:StepStatus,relay=false) {
  if(status.state==='not started') return 'Not started';
  if(step==='runners') return status.state==='done'?(relay?entryCount(status.count,true):`${status.count} checked in`):`${status.count} so far`;
  // The Did not finish count goes on the step's own meta line: beside two other steps it would not fit on one line at 360px.
  if(step==='positions' && status.state==='done') return finishedCount(status);
  return `${status.count} of ${status.expected}`;
}
/**
 * The race's three steps, as tabs when `onSelect` is given. A volunteer's own step is outlined and starts "You ·"; any
 * other step opens read-only. The own status is short ("You · not yet", "You · 2 of 8", "You · done") so each cell
 * stays on one line at 360px. A lead's selected tab is navy. `notes` puts a short warning on a step ("1 to check").
 * A lead's steps also name whom to ask (`inRole` comes in a lead's read only): the last person who typed, or the people in that role.
 */
export function StepStrip({race,role,selected,onSelect,notes={},label,relay=false,inRole}:{race:Pick<RaceSummary,'kind'|'steps'>;role:Role;selected?:Step;onSelect?:(step:Step)=>void;
  notes?:Partial<Record<Step,string>>;label:string;relay?:boolean;inRole?:Partial<Record<Step,string[]>>}) {
  const own=role==='lead'?null:roleSteps[role],shown=stepsOf(race);
  const cell=(step:Step)=>{
    const status=race.steps[step]!,done=status.state==='done',note=notes[step],people=role==='lead'?stepPeople(step,status,inRole?.[step]):'';
    return <>
      <span className="rz-step__label">{stepLabels[step]}{done && <Icon name="check"/>}</span>
      <span className="rz-step__status">{note?<><Icon name="warning"/>{note}</>:step===own?`You · ${status.state==='not started'?'not yet':done?'done':stepWords(step,status,relay)}`:stepWords(step,status,relay)}</span>
      {people && <span className="rz-step__who">{people}</span>}
    </>;
  };
  if(onSelect) return <div className={shown.length===2?'rz-steps rz-steps--two':'rz-steps'} role="tablist" aria-label={label}>
    {shown.map(step=><button key={step} type="button" role="tab" className={step===own?'rz-step rz-step--mine':'rz-step'} aria-selected={step===selected}
      aria-label={step===own || role==='lead'?undefined:`${stepLabels[step]}, ${stepWords(step,race.steps[step]!,relay)}. View read-only`} onClick={()=>onSelect(step)}>{cell(step)}</button>)}
  </div>;
  return <ul className={shown.length===2?'rz-steps rz-steps--two':'rz-steps'} aria-label={label}>
    {shown.map(step=><li key={step} className={step===own?'rz-step rz-step--mine':'rz-step'}>{cell(step)}</li>)}
  </ul>;
}
/** How long a sheet or the toast takes to leave: shorter than its way in (race-flow.css, "Motion"). */
export const wayOut=150;
export const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Something that leaves the screen with a short way out: `start` marks it `leaving` (the CSS moves it out) and calls
 * `onGone` once it is out; with reduced motion, at once. A second `start` on the way out does nothing.
 */
export function useWayOut(onGone:()=>void) {
  const [leaving,setLeaving]=useState(false),gone=useRef(onGone),timer=useRef(0);
  useEffect(()=>{gone.current=onGone;});
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const [start]=useState(()=>()=>{
    if(timer.current) return;
    if(reducedMotion()) {gone.current();return;}
    setLeaving(true);
    // Still here after onGone (the close was refused): it comes back.
    timer.current=window.setTimeout(()=>{timer.current=0;gone.current();setLeaving(false);},wayOut);
  });
  return {leaving,start};
}
/**
 * A bottom sheet over the screen, closed by its close button, Escape, a tap on the scrim or the phone's Back. The sheet
 * itself takes focus (no field does), Tab stays inside it, and closing gives focus back to what opened it.
 */
export function Sheet({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}) {
  const id=useId(),close=useWayOut(onClose),focus=useSheetFocus(close.start);
  useSheetEntry(close.start);
  return <div className="rz-scrim" data-closing={close.leaving?'':undefined} onClick={event=>{if(event.target===event.currentTarget) close.start();}}>
    <div className="rz-sheet" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={focus.ref} onKeyDown={focus.onKeyDown}>
      <div className="rz-sheet__grip" aria-hidden="true"/>
      <div className="rz-sheet__head"><h2 className="rz-sheet__title" id={id}>{title}</h2><button type="button" className="rz-sheet__close" aria-label="Close" onClick={close.start}><Icon name="close"/></button></div>
      {children}
    </div>
  </div>;
}
/** What a lead's "+ Final" opens: the heat count to check against what they saw, before the final ends the heats. `failure` is why making it was refused. */
export function FinalSheet({group,failure,onMake,onClose}:{group:RaceGroup;failure?:string;onMake:()=>void;onClose:()=>void}) {
  const {title,text}=finalConfirm(group);
  return <Sheet title={title} onClose={onClose}>
    <p className="rz-sheet__text">{text}</p>
    {failure && <Callout message={failure}/>}
    <div className="rz-sheet__actions">
      <button type="button" className="rz-btn rz-btn--primary rz-btn--block" onClick={onMake}>Make the final</button>
      <button type="button" className="rz-btn rz-btn--small rz-btn--block" onClick={onClose}>Not yet</button>
    </div>
  </Sheet>;
}
/** The amber warning with its two actions (Fix / Keep); `status` makes it a calm note rather than an alert. */
export function Callout({message,status=false,actions}:{message:ReactNode;status?:boolean;actions?:ReactNode}) {
  return <div className={status?'rz-callout rz-callout--status':'rz-callout'} role={status?'status':'alert'}>
    <p className="rz-callout__msg"><Icon name="warning"/><span>{message}</span></p>
    {actions && <div className="rz-callout__actions">{actions}</div>}
  </div>;
}
/**
 * A race step's footer: sticky at the foot of the screen and, while the phone is typing, just above the keyboard
 * (flow/keyboard.ts). Docked it leaves the page's flow, so the page keeps room at its end for it (--rz-footer-height).
 */
export function DockedFooter({children}:{children:ReactNode}) {
  const footer=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const element=footer.current!,root=document.documentElement;
    const observer=new ResizeObserver(()=>root.style.setProperty('--rz-footer-height',`${element.offsetHeight}px`));
    observer.observe(element);
    return ()=>{observer.disconnect();root.style.removeProperty('--rz-footer-height');};
  },[]);
  return <footer ref={footer} className="rz-footer rz-footer--sticky rz-footer--docked">{children}</footer>;
}
// The skeleton shows only when a wait outlasts SKELETON_DELAY, counted from where the run of waits began: app start and the
// Races list that follows it are one wait, so the second skeleton carries on instead of hiding for another delay.
const SKELETON_DELAY=300;
let waitStart=0,waitEnd=0;
const delayLeft=()=>{const now=Date.now();if(now-waitEnd>200) waitStart=now;return SKELETON_DELAY-(now-waitStart);};
/** The race a Races card opens, by id, so its screen can title itself before its own read arrives. */
export const raceTitles=new Map<string,{title:string;code:string}>();
const Bar=({width,as:Tag='span',className=''}:{width:number;as?:'span'|'h2'|'h3';className?:string})=><Tag className={`rz-skeleton__bar ${className}`} style={{width:`${width}%`}}>{'\u00a0'}</Tag>;
/**
 * A screen's first read on its way: grey shapes where its content will land, in the real classes' line boxes so nothing moves
 * when it arrives. Hidden for the first 300 ms, so a quick read shows none. Screen readers hear "Opening…" as before.
 * `cards` is Races' cards, `rows` a list, `body` one step's or page's content.
 */
export function Opening({words='Opening…',shape='rows'}:{words?:string;shape?:'cards'|'rows'|'body'}) {
  const [delay]=useState(delayLeft);
  useEffect(()=>()=>{waitEnd=Date.now();},[]);
  const row=(key:number)=><div key={key} className="rz-listrow rz-skeleton__tile"><span className="rz-listrow__main"><Bar width={55} className="rz-listrow__label"/><Bar width={35} className="rz-listrow__meta"/></span></div>;
  const card=(key:number)=><div key={key} className="rz-racecard rz-skeleton__tile"><Bar width={60} as="h3" className="rz-racecard__title"/><Bar width={40} className="rz-racecard__status"/>
    <div className="rz-heats">{[0,1,2].map(chip=><span key={chip} className="rz-chip rz-skeleton__chip">{'\u00a0\u00a0\u00a0\u00a0'}</span>)}</div></div>;
  return <div className="rz-skeleton" role="status" aria-busy="true" data-shape={shape} style={{animationDelay:`${delay}ms`}}>
    <span className="rz-visually-hidden">{words}</span>
    <div className="rz-skeleton__shapes" aria-hidden="true">
      {shape==='cards'?<><Bar width={30} as="h2" className="rz-section"/>{[0,1,2].map(card)}</>
        :shape==='body'?<>{card(0)}{card(1)}</>:[0,1,2,3,4,5].map(row)}
    </div></div>;
}
/**
 * A save button's label with its pending look: while `busy`, a spinner and `words` take the label's place. Both sit in one
 * grid cell, so the button keeps the width of its longer label and never jumps.
 */
export const Pending=({busy,words='Saving…',children}:{busy:boolean;words?:string;children:ReactNode})=><span className="rz-pending">
  <span className="rz-pending__label" data-hidden={busy||undefined}>{children}</span>
  {busy && <span className="rz-pending__busy"><span className="rz-spinner rz-spinner--small" aria-hidden="true"/>{words}</span>}</span>;
/** The amber error callout with its warning icon, for a request that failed. */
export const ErrorCallout=({error,action}:{error:unknown;action:'read'|'save'})=><Callout message={failureLine(error,action)}/>;

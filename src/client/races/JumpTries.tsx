import { useId,useState,type ReactNode } from 'react';
import { eventTitle } from '../../shared/day.js';
import { type Job } from '../../shared/race-flow.js';
import { bothTriesLine,jumpBoard,jumpPlaceText,jumpSavedLine,jumpValueRefusal,jumpWarningLines,jumpWarnings,nextTry,recordedCountLine,recordsTries,topThree,triesWords,tryText,type JumpEntry,type JumpingRead,type JumpRow,type TryNumber,type TriesMeasure } from '../../shared/jump-tries.js';
import { api } from '../api.js';
import { digitsOnly } from '../flow/NumberBox.js';
import { useSubmit } from '../flow/useSubmit.js';
import { useLive } from '../live.js';
import { useScreenName } from '../shell/addresses.js';
import { Pending,Callout,DockedFooter,Icon,JobBand,Opening,RaceBar,Sheet,Star } from './parts.js';
import { DigitsField,KeepFocus } from './Steps.js';
/**
 * The tries screen of a Speed Bounce or Long Jump event: the live top 3, the box for the next wristband or try, and every
 * child recorded so far. A recorder types a wristband, then each of the 2 tries (a value, or Foul); a warning waits for Fix or
 * Keep. A lead taps a child to correct a try or the number, which leaves an audit note. Another phone's tries appear live.
 */
export function JumpTries({code,job,avatar,onBack,onRole}:{code:string;job:Job;avatar:ReactNode;onBack:()=>void;onRole?:()=>void}) {
  const {snapshot,error,offer}=useLive<JumpingRead>(`live/jumping/${encodeURIComponent(code)}`);
  useScreenName(snapshot?eventTitle(snapshot.event):'Jumping');
  const lead=job==='lead';
  const bar=<><RaceBar title={snapshot?eventTitle(snapshot.event):'Jumping'} code={snapshot?.event.code??''} role={job} onBack={onBack}>{avatar}</RaceBar><JobBand role={job} onOpen={onRole}/></>;
  if(!snapshot) return <>{bar}<main className="rz-main">{error?<Callout message={error}/>:<Opening shape="body"/>}</main></>;
  if(!recordsTries(snapshot.event.measure)) return <>{bar}<main className="rz-main"><Callout message={`${snapshot.event.name} is not recorded by tries`}/></main></>;
  return <>{bar}<TriesBody read={snapshot} lead={lead} error={error} onRead={offer}/></>;
}
function TriesBody({read,lead,error,onRead}:{read:JumpingRead;lead:boolean;error:string;onRead:(next:JumpingRead)=>void}) {
  const {event}=read,measure=event.measure as TriesMeasure,words=triesWords[measure];
  const board=jumpBoard(read.entries),top=topThree(board);
  // The wristband being recorded, once typed and checked; `kept` is a Keep on its warning.
  const [active,setActive]=useState<{wristband:number;kept:boolean}|null>(null);
  const [band,setBand]=useState(''),[value,setValue]=useState('');
  // A warning waiting for Fix or Keep: what it says, and what Keep carries on with.
  const [held,setHeld]=useState<{message:string;keep?:()=>void}|null>(null);
  const [said,setSaid]=useState(''),[correcting,setCorrecting]=useState<JumpEntry|null>(null);
  const saving=useSubmit();
  const entry=active?read.entries.find(item=>item.wristband===active.wristband):undefined,n=active?nextTry(entry):null;
  function next(kept=false) {
    const wristband=Number(band),existing=read.entries.find(item=>item.wristband===wristband);
    setHeld(null);setSaid('');
    if(!band || Number.isNaN(wristband)) return;
    if(nextTry(existing)===null) {setHeld({message:bothTriesLine(wristband)});return;}
    const refusal=jumpValueRefusal(wristband);
    if(refusal) {saving.setError(refusal);return;}
    // A child already listed was checked at try 1; a new wristband is checked now, so a wrong number is fixed before any try.
    const warnings=existing?[]:jumpWarnings(event,wristband,1,null);
    if(warnings.length && !kept) {setHeld({message:jumpWarningLines(warnings,wristband,event.section),keep:()=>next(true)});return;}
    setActive({wristband,kept:warnings.length>0});setValue('');saving.setError('');
  }
  /** Saves the typed value (null: Foul) as the child's next try; an unusual value waits for Keep first. */
  async function save(typed:number|null,kept=false) {
    if(!active || n===null) return;
    const refusal=typed===null?null:jumpValueRefusal(typed);
    if(refusal) {saving.setError(refusal);return;}
    const own=jumpWarnings(event,active.wristband,n,typed).filter(warning=>warning.kind==='unusual-value');
    if(own.length && !kept) {setHeld({message:jumpWarningLines(own,active.wristband,event.section),keep:()=>void save(typed,true)});return;}
    setHeld(null);
    await saving.submit(async()=>{
      const answer=await api<JumpingRead>(`jumping/${encodeURIComponent(event.code)}/tries`,{wristband:active.wristband,try:n,...(typed===null?{foul:true}:{value:typed}),...(kept||active.kept?{keep:true}:{})});
      onRead(answer);
      const saved=answer.entries.find(item=>item.wristband===active.wristband)!;
      setValue('');
      if(nextTry(saved)!==null) return;
      setSaid(jumpSavedLine(jumpBoard(answer.entries).find(item=>item.wristband===active.wristband)!,measure));
      setActive(null);setBand('');
    });
  }
  const stopped=()=>{setActive(null);setBand('');setValue('');setHeld(null);saving.setError('');};
  const typed=value!=='' && !held;
  return <>
    <main className="rz-main">
      {error && <p className="rz-note" role="status">{error}</p>}
      <div className="rz-prompt rz-prompt--compact">
        <p className="rz-prompt__meta">{recordedCountLine(read.entries.length,measure)}</p>
        <h2 className="rz-prompt__q">{active?<>{active.wristband}: try <em>{n}</em> of 2</>:'Wristband number?'}</h2>
      </div>
      {said && !active && <p className="rz-note" role="status">{said}</p>}
      {saving.error && <Callout message={saving.error}/>}
      {active && entry && entry.tries.length>0 && <ul className="rz-chips" aria-label={`${active.wristband}'s tries`}>{entry.tries.map(item=><li key={item.n}><span className="rz-chip">Try {item.n}: {tryText(item.value,measure)}</span></li>)}</ul>}
      {!active
        ?<DigitsField id="wristband" label="Wristband number" value={band} held={held!==null} warn={held!==null} busy={saving.busy} onChange={digits=>{setBand(digits);setHeld(null);setSaid('');}} onEnter={()=>next()} onRelease={()=>setHeld(null)}/>
        :<DigitsField id="try" label={words.box} value={value} held={held!==null} warn={held!==null} busy={saving.busy} selectKey={String(n)} onChange={digits=>{setValue(digits);setHeld(null);saving.setError('');}} onEnter={()=>{if(typed) void save(Number(value));}} onRelease={()=>setHeld(null)}
          hint={`Type the ${words.unit==='cm'?'distance':'count'}, or press Foul.`}/>}
      {held && <Callout message={held.message} actions={<>{held.keep && <button type="button" className="rz-btn" onClick={held.keep}>Keep</button>}
        <button type="button" className="rz-btn rz-btn--primary" onClick={()=>setHeld(null)}>{active?'Fix value':'Fix number'}</button></>}/>}
      {active && <button type="button" className="rz-btn rz-btn--small" onClick={stopped}>{n===2?'Next child, try 2 later':'Change number'}</button>}
      <TopThree rows={top} measure={measure}/>
      <Recorded board={board} measure={measure} lead={lead} onOpen={setCorrecting}/>
    </main>
    <DockedFooter>{active
      ?<div className="rz-footer__pair">
        <KeepFocus className="rz-btn" disabled={held!==null || saving.busy} onClick={()=>void save(null)}>Foul</KeepFocus>
        <KeepFocus className="rz-btn rz-btn--primary" disabled={!typed || saving.busy} onClick={()=>void save(Number(value))}><Pending busy={saving.busy} words={'Saving…'}>{`Save try ${n}`}</Pending></KeepFocus>
      </div>
      :<KeepFocus className="rz-btn rz-btn--primary rz-btn--block" disabled={!band || held!==null} onClick={()=>next()}>Next</KeepFocus>}
    </DockedFooter>
    {correcting && <CorrectSheet event={read.event} entry={read.entries.find(item=>item.wristband===correcting.wristband)??correcting} onSaved={next=>{onRead(next);setCorrecting(null);}} onClose={()=>setCorrecting(null)}/>}
  </>;
}
/** The live top 3 on the scoreboard surface; a tie shares its place, and each row shows the best try. */
function TopThree({rows,measure}:{rows:readonly JumpRow[];measure:TriesMeasure}) {
  return <section className="rz-scoreboard rz-scoreboard--tab" aria-label="Top 3">
    <div className="rz-board-head"><p className="rz-board-note">Top 3 so far</p></div>
    {rows.length===0?<p className="rz-board-note rz-board-empty">The top 3 appear as tries are recorded.</p>
      :<ol className="rz-board" aria-label="Top 3 by best try">{rows.map(row=><li key={row.wristband} className="rz-board__row">
        <div className="rz-lb rz-lb--q"><span className="rz-lb__rank"><Star/><span>{row.place}</span></span>
          <span className="rz-lb__who"><span className="rz-lb__band"><span>{row.wristband}</span>{row.tied && <span className="rz-tag rz-tag--tie">Tie</span>}</span>
            <span className="rz-lb__detail">{row.tries.map(item=>`Try ${item.n}: ${tryText(item.value,measure)}`).join(' · ')}</span></span>
          <span className="rz-lb__end"><span className="rz-lb__time">{row.best}</span><span className="rz-lb__detail">{triesWords[measure].unit}</span></span></div>
      </li>)}</ol>}
  </section>;
}
/** Every child recorded, best first, with their tries; a lead taps one to correct it. A child with no mark says so and has no place. */
function Recorded({board,measure,lead,onOpen}:{board:readonly JumpRow[];measure:TriesMeasure;lead:boolean;onOpen:(entry:JumpEntry)=>void}) {
  if(!board.length) return null;
  return <>
    <h2 className="rz-section">Recorded</h2>
    <ul className="rz-recorded" aria-label="Recorded">{board.map(row=>{
      const kept=row.tries.some(item=>item.warnings.length>0),text=`${jumpPlaceText(row)} · ${row.tries.map(item=>`try ${item.n} ${tryText(item.value,measure)}`).join(', ')}`;
      const inside=<><span className="rz-recorded__band">{row.wristband}{kept && <span className="rz-tag rz-tag--warn">Kept</span>}</span>
        <span className="rz-recorded__tries">{row.tries.map(item=><span key={item.n}>{tryText(item.value,measure)}</span>)}</span>
        <span className="rz-recorded__best">{row.place===null?'No mark':<>{row.best} <small>{triesWords[measure].unit}</small></>}</span></>;
      return <li key={row.wristband}>{lead
        ?<button type="button" className="rz-recorded__row" aria-label={`${row.wristband}, ${text}. Correct`} onClick={()=>onOpen(row)}>{inside}<Icon name="pencil"/></button>
        :<div className="rz-recorded__row" role="group" aria-label={`${row.wristband}, ${text}`}>{inside}</div>}</li>;
    })}</ul>
  </>;
}
/**
 * A lead's correction of one child: each recorded try (a value, or Foul) and the wristband number, with an optional comment.
 * Save sends only what changed; the server leaves an audit note for each change.
 */
function CorrectSheet({event,entry,onSaved,onClose}:{event:JumpingRead['event'];entry:JumpEntry;onSaved:(next:JumpingRead)=>void;onClose:()=>void}) {
  const measure=event.measure as TriesMeasure,words=triesWords[measure],id=useId(),submit=useSubmit();
  const [values,setValues]=useState<Record<number,string>>(()=>Object.fromEntries(entry.tries.map(item=>[item.n,item.value===null?'':String(item.value)])));
  const [fouls,setFouls]=useState<Record<number,boolean>>(()=>Object.fromEntries(entry.tries.map(item=>[item.n,item.value===null])));
  const [number,setNumber]=useState(String(entry.wristband)),[comment,setComment]=useState('');
  const changes=entry.tries.flatMap(item=>{
    const now=fouls[item.n]?null:values[item.n]===''?undefined:Number(values[item.n]);
    return now===undefined || now===item.value?[]:[{try:item.n as TryNumber,...(now===null?{foul:true}:{value:now})}];
  });
  const renumbered=number!=='' && Number(number)!==entry.wristband,ready=(changes.length>0 || renumbered) && entry.tries.every(item=>fouls[item.n] || values[item.n]!=='');
  return <Sheet title={`Correct ${entry.wristband}`} onClose={onClose}>
    {entry.tries.map(item=><div key={item.n} className="rz-correct">
      <div className="rz-field"><label className="rz-field__label" htmlFor={`${id}-${item.n}`}>Try {item.n} · {words.box}</label>
        <input className="rz-field__input" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" id={`${id}-${item.n}`} value={fouls[item.n]?'':values[item.n]!} disabled={fouls[item.n]} onChange={event=>setValues({...values,[item.n]:digitsOnly(event.target.value)})}/></div>
      <button type="button" className="rz-btn rz-btn--small" aria-pressed={fouls[item.n]} onClick={()=>setFouls({...fouls,[item.n]:!fouls[item.n]})}>Foul</button>
    </div>)}
    <div className="rz-field"><label className="rz-field__label" htmlFor={`${id}-number`}>Wristband number</label>
      <input className="rz-field__input" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" id={`${id}-number`} value={number} onChange={event=>setNumber(digitsOnly(event.target.value))}/></div>
    <div className="rz-field rz-field--text"><label className="rz-field__label" htmlFor={`${id}-why`}>Why? (optional)</label>
      <textarea className="rz-field__input rz-field__input--comment" id={`${id}-why`} value={comment} maxLength={1000} onChange={event=>setComment(event.target.value)}/></div>
    {submit.error && <Callout message={submit.error}/>}
    <div className="rz-sheet__pair">
      <button type="button" className="rz-btn" onClick={onClose}>Cancel</button>
      <button type="button" className="rz-btn rz-btn--primary" disabled={!ready || submit.busy} onClick={()=>void submit.submit(async()=>onSaved(await api<JumpingRead>(`jumping/${encodeURIComponent(event.code)}/correct`,
        {wristband:entry.wristband,tries:changes,...(renumbered?{number:Number(number)}:{}),...(comment.trim()?{comment}:{})})))}><Pending busy={submit.busy} words={'Saving…'}>{'Save'}</Pending></button>
    </div>
  </Sheet>;
}

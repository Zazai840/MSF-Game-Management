import { useCallback,useEffect,useRef,useState,type ReactNode } from 'react';
import { eventTitle } from '../../shared/day.js';
import type { Job } from '../../shared/race-flow.js';
import { barLimits,canRaise,jumpersAt,standingLine,type Attempt,type HighJumpRead,type Jumper } from '../../shared/high-jump.js';
import { plainWristbandWarning } from '../../shared/wristband-checks.js';
import { failureLine } from '../../shared/request-failure.js';
import { api,StaleRequest } from '../api.js';
import { NumberBox } from '../flow/NumberBox.js';
import { useSubmit } from '../flow/useSubmit.js';
import { Comment } from '../lead/Comment.js';
import { Pending,Callout,Icon,JobBand,Opening,RaceBar,Sheet } from './parts.js';
import { DigitsField } from './Steps.js';
import { useWristbandEntry } from './wristband-entry.js';
import { useScreenName } from '../shell/addresses.js';
/** How often another phone's marks reach this one: the screen asks again while it is open. */
const refreshMs=3000;
/** A child's tries grouped by bar height, as the paper card draws them: "115 ✓", "120 ✗ ✗". */
function heights(attempts:readonly Attempt[]) {
  const groups:{height:number;marks:boolean[]}[]=[];
  for(const attempt of attempts) {
    const last=groups.at(-1);
    if(last?.height===attempt.height) last.marks.push(attempt.cleared);else groups.push({height:attempt.height,marks:[attempt.cleared]});
  }
  return groups;
}
const word=(cleared:boolean)=>cleared?'cleared':'failed';
/** What a lead picks for one try: its other result, or take it back. */
type Choice={n:number;cleared:boolean|null};
/**
 * High Jump, bar by bar (/jumping/J11): set the bar, tap Cleared or Failed for each child's try, raise the bar once
 * everyone still in has cleared it. The app counts fails in a row and puts a child out after 2 (shared/high-jump.ts).
 */
export function HighJump({code,role,avatar,onBack,onRole}:{code:string;role:Job;avatar:ReactNode;onBack:()=>void;onRole?:()=>void}) {
  const [read,setRead]=useState<HighJumpRead|null>(null),[loadError,setLoadError]=useState('');
  const latest=useRef(0),path=`jumping/${encodeURIComponent(code)}/high-jump`;
  const write=useSubmit(),lead=role==='lead',[correcting,setCorrecting]=useState<number|null>(null);
  useScreenName('High Jump');
  // The newest answer wins: a refresh that began before a write must not put the old marks back.
  const show=useCallback((next:HighJumpRead,ticket:number)=>{if(ticket===latest.current) {setRead(next);setLoadError('');}},[]);
  const refresh=useCallback(()=>{
    const ticket=++latest.current;
    api<HighJumpRead>(path).then(next=>show(next,ticket),failure=>{if(!(failure instanceof StaleRequest) && ticket===latest.current) setLoadError(failureLine(failure,'read'));});
  },[path,show]);
  useEffect(()=>{refresh();const timer=setInterval(()=>{if(!document.hidden) refresh();},refreshMs);return ()=>clearInterval(timer);},[refresh]);
  /** Whether the server took the write; a refusal is shown above and the screen keeps what it had. */
  const send=async(step:string,body:object)=>{
    let saved=false;
    await write.submit(async()=>{const ticket=++latest.current;show(await api<HighJumpRead>(`${path}/${step}`,body),ticket);saved=true;});
    return saved;
  };
  const bar=read?.bar??null,jumpers=read?jumpersAt(read.attempts,bar):[];
  const [raise,setRaise]=useState(''),[start,setStart]=useState(''),raiseBox=useRef<HTMLInputElement>(null);
  // A new child takes their number and the outcome of their first try at the bar; the outcome is read when the check has passed.
  const outcome=useRef(true);
  const entry=useWristbandEntry(read?.event??{code,section:'Boy Scouts'},null,[],wristband=>send('mark',{wristband,cleared:outcome.current}));
  const bareHeader=<><RaceBar title={read?eventTitle(read.event):'High Jump'} code={code} role={role} onBack={onBack}>{avatar}</RaceBar><JobBand role={role} onOpen={onRole}/></>;
  if(!read) return <>{bareHeader}<main className="rz-main">{loadError?<Callout message={loadError}/>:<Opening shape="body"/>}</main></>;
  const raiseTo=Number(raise||bar!+barLimits.raise);
  const raiseable=bar!==null && canRaise(jumpers);
  return <>{bareHeader}
    <main className="rz-main">
      {(write.error||loadError) && <Callout message={write.error||loadError}/>}
      {bar===null?<section className="rz-racecard" aria-label="Set the bar">
        <DigitsField id="hj-start" label="Starting bar (cm)" value={start} onChange={setStart} onEnter={()=>void send('bar',{height:Number(start)})} onRelease={()=>{}} busy={write.busy}/>
        <button type="button" className="rz-btn rz-btn--primary rz-btn--block" disabled={!start||write.busy} onClick={()=>void send('bar',{height:Number(start)}).then(()=>setStart(''))}><Pending busy={write.busy}>{'Set the bar'}</Pending></button>
      </section>:<>
        <section className="rz-racecard rz-jumpbar" aria-label="The bar">
          <p className="rz-jumpbar__height" aria-live="polite">Bar <strong>{bar} cm</strong></p>
          <p className="rz-jumpbar__line">{raiseable?'Everyone still in has cleared it.':`${jumpers.filter(jumper=>jumper.standing==='waiting' || jumper.standing==='one-fail').length} still to jump`}</p>
          {raiseable && <div className="rz-jumpbar__raise">
            <label className="rz-field__label" htmlFor="hj-raise">Raise the bar to (cm)</label>
            <NumberBox ref={raiseBox} id="hj-raise" className="rz-field__input" value={raise||String(bar+barLimits.raise)} onChange={setRaise}/>
            <button type="button" className="rz-btn rz-btn--primary rz-btn--block" disabled={write.busy || raiseTo<=bar} onClick={()=>void send('bar',{height:raiseTo}).then(()=>setRaise(''))}><Pending busy={write.busy}>{`Raise the bar to ${raiseTo} cm`}</Pending></button>
          </div>}
        </section>
        <section className="rz-racecard" aria-label="A child's try">
          <DigitsField id="hj-wristband" label="Wristband number" value={entry.current} onChange={entry.type} onEnter={()=>{}} onRelease={entry.fix} held={entry.held} busy={entry.checking || write.busy} warn={entry.held}/>
          {entry.held && <Callout message={entry.pending.map(warning=>plainWristbandWarning(warning,Number(entry.current),read.event.section)).join(' ')}
            actions={<><button type="button" className="rz-btn" onClick={()=>void entry.keep()}>Keep</button><button type="button" className="rz-btn rz-btn--primary" onClick={entry.fix}>Fix number</button></>}/>}
          {entry.error && <p role="alert" className="rz-note">{entry.error}</p>}
          <div className="rz-jumprow__buttons">
            {[true,false].map(cleared=><button key={String(cleared)} type="button" className={cleared?'rz-btn rz-btn--primary':'rz-btn'} disabled={!entry.current||entry.held||entry.checking||write.busy} onClick={()=>{outcome.current=cleared;void entry.next();}}><Icon name={cleared?'check':'close'}/>{cleared?'Cleared':'Failed'} {bar} cm</button>)}
          </div>
        </section>
      </>}
      {jumpers.length>0 && <ol className="rz-list" aria-label="Children on the bar">{jumpers.map(jumper=><Row key={jumper.wristband} jumper={jumper} bar={bar} busy={write.busy} onMark={cleared=>void send('mark',{wristband:jumper.wristband,cleared})} onUndo={()=>void send('undo',{wristband:jumper.wristband})} onCorrect={lead?()=>setCorrecting(jumper.wristband):undefined}/>)}</ol>}
      {correcting!==null && read && <CorrectSheet path={path} wristband={correcting} attempts={read.attempts.filter(attempt=>attempt.wristband===correcting)} onSaved={next=>{show(next,++latest.current);setCorrecting(null);}} onClose={()=>setCorrecting(null)}/>}
    </main></>;
}
function Row({jumper,bar,busy,onMark,onUndo,onCorrect}:{jumper:Jumper;bar:number|null;busy:boolean;onMark:(cleared:boolean)=>void;onUndo:()=>void;onCorrect?:()=>void}) {
  const jumping=!jumper.out && jumper.standing!=='cleared' && bar!==null,last=jumper.attempts.at(-1);
  return <li className={jumper.out?'rz-listrow rz-listrow--out':'rz-listrow'} aria-label={`${jumper.wristband}: ${standingLine(jumper,bar)}`}>
    <div className="rz-listrow__main"><span className="rz-listrow__label">{jumper.wristband}</span>
      <span className="rz-listrow__meta">{standingLine(jumper,bar)}</span>
      <span className="rz-jumprow__marks">{heights(jumper.attempts).map(group=><span key={group.height} className="rz-chip">{group.height} {group.marks.map((cleared,index)=><span key={index} role="img" aria-label={word(cleared)}>{cleared?'✓':'✗'}</span>)}</span>)}</span>
    </div>
    <div className="rz-jumprow__buttons">
      {jumping && [true,false].map(cleared=><button key={String(cleared)} type="button" className={cleared?'rz-btn rz-btn--primary rz-btn--small':'rz-btn rz-btn--small'} disabled={busy} aria-label={`${jumper.wristband} ${word(cleared)} ${bar} cm`} onClick={()=>onMark(cleared)}><Icon name={cleared?'check':'close'}/></button>)}
      {last?.height===bar && <button type="button" className="rz-btn rz-btn--small" disabled={busy} aria-label={`Take back ${jumper.wristband}'s last try`} onClick={onUndo}>Undo</button>}
      {onCorrect && <button type="button" className="rz-btn rz-btn--small" disabled={busy} aria-label={`Change ${jumper.wristband}'s tries`} onClick={onCorrect}>Change</button>}
    </div>
  </li>;
}
/** A lead's correction of one child's try at any bar: flip it or take it back, with a comment the audit note keeps. The server works out who is out and who stands again. */
function CorrectSheet({path,wristband,attempts,onSaved,onClose}:{path:string;wristband:number;attempts:readonly Attempt[];onSaved:(next:HighJumpRead)=>void;onClose:()=>void}) {
  const submit=useSubmit(),[pick,setPick]=useState<Choice|null>(null),[comment,setComment]=useState('');
  const choose=(n:number,cleared:boolean|null)=>setPick(pick?.n===n && pick.cleared===cleared?null:{n,cleared});
  return <Sheet title={`Change ${wristband}'s tries`} onClose={onClose}>
    {attempts.map((attempt,index)=>{
      const n=index+1,mine=pick?.n===n?pick.cleared:undefined;
      return <div key={n} className="rz-correct"><span className="rz-listrow__label">{attempt.height} cm · {word(attempt.cleared)}</span>
        <div className="rz-jumprow__buttons">
          {[true,false].filter(cleared=>cleared!==attempt.cleared).map(cleared=><button key={String(cleared)} type="button" className="rz-btn rz-btn--small" aria-pressed={mine===cleared} aria-label={`Make try ${n} at ${attempt.height} cm ${word(cleared)}`} onClick={()=>choose(n,cleared)}>{cleared?'Cleared':'Failed'}</button>)}
          <button type="button" className="rz-btn rz-btn--small" aria-pressed={mine===null} aria-label={`Take back try ${n} at ${attempt.height} cm`} onClick={()=>choose(n,null)}>Take back</button>
        </div></div>;
    })}
    <Comment value={comment} onChange={setComment} required/>
    {submit.error && <Callout message={submit.error}/>}
    <div className="rz-sheet__pair">
      <button type="button" className="rz-btn" onClick={onClose}>Cancel</button>
      <button type="button" className="rz-btn rz-btn--primary" disabled={!pick || !comment.trim() || submit.busy} onClick={()=>void submit.submit(async()=>onSaved(await api<HighJumpRead>(`${path}/correct`,
        {wristband,n:pick!.n,...(pick!.cleared===null?{remove:true}:{cleared:pick!.cleared}),comment})))}><Pending busy={submit.busy} words={'Saving…'}>{'Save'}</Pending></button>
    </div>
  </Sheet>;
}

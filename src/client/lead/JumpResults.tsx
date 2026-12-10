import { useState } from 'react';
import { api } from '../api.js';
import { addedWords,reopenMedalsNote,type AddedStatus } from '../../shared/added-mark.js';
import { eventTitle } from '../../shared/day.js';
import { jumpResultsLine,jumpRowPlace,type JumpEventRead,type JumpResultRow,type JumpResultsRead,type JumpTie } from '../../shared/jump-results.js';
import { resultsSections } from '../../shared/lead-results.js';
import { ordinal } from '../../shared/ordinal.js';
import { clock } from '../../shared/clock.js';
import { dayExportLine } from '../../shared/stages.js';
import { toastLine } from '../../shared/toast-lines.js';
import { SortableList } from '../flow/SortableList.js';
import { usePolledRead } from '../live.js';
import { Pending,ErrorCallout,Icon,Opening,Star } from '../races/parts.js';
import { UpdatedAt } from '../races/UpdatedAt.js';
import { useToast } from '../races/Toast.js';
import type { View } from '../shell/addresses.js';
import { Comment } from './Comment.js';
import { LeadHeader } from './LeadHeader.js';
/**
 * Results in the jumping zone: the list of the day's jumping events (`code` unset) or one event's screen. A jumping event
 * has no heats or final: a lead settles any tie that touches a medal place, confirms the medals, and marks them Added.
 */
export function JumpResults({code,onOpen}:{code?:string;onOpen:(view:View)=>void}) {
  return code?<JumpEvent code={code}/>:<JumpList onOpen={onOpen}/>;
}
function JumpList({onOpen}:{onOpen:(view:View)=>void}) {
  const {read:list,updated,error,refresh}=usePolledRead<JumpResultsRead>('lead/jumping/results');
  const events=list?.groups.flatMap(group=>group.events)??[];
  const inSection=(title:typeof resultsSections[number])=>events.filter(item=>item.results.section===title);
  const cards=(items:typeof events)=><ul className="rz-events">{items.map(({event,results})=><li key={event.id}>
    <button type="button" className={`rz-event rz-event--${results.completed?'done':results.rows.length?'running':'idle'}`} onClick={()=>onOpen({kind:'event',code:event.code})}>
      <span className="rz-event__head"><span className="rz-event__name">{eventTitle(event)}</span><span className="rz-code-tag">{event.code}</span></span>
      <span className="rz-event__status">{results.completed && <Icon name="check"/>}{jumpResultsLine(results)}{results.inputJumping?` · ${dayExportLine(results.inputJumping)}`:''}</span>
    </button></li>)}</ul>;
  const idle=inSection('Not started');
  return <LeadHeader title="Results" wide body={<><main className="rz-main">
    {error!==null && <ErrorCallout error={error} action="read"/>}
    {!list?error===null && <Opening/>:<>
      {resultsSections.filter(title=>title!=='Not started').map((title,index)=>{const items=inSection(title);return items.length>0 && <section key={title} aria-labelledby={`jump-results-${index}`}><h2 className="rz-section" id={`jump-results-${index}`}>{title}</h2>{cards(items)}</section>;})}
      {idle.length>0 && <details className="rz-disclosure"><summary>Not started ({idle.length})</summary>{cards(idle)}</details>}</>}
  </main><footer className="rz-footer"><UpdatedAt time={updated} onRefresh={()=>void refresh()}/></footer></>}/>;
}
function JumpEvent({code}:{code:string}) {
  const {read:detail,updated,error,refresh,offer}=usePolledRead<JumpEventRead>(`lead/jumping/events/${encodeURIComponent(code)}/results`);
  const results=detail?.results;
  const body=<><main className="rz-main rz-main--event">
    {error!==null && <ErrorCallout error={error} action="read"/>}
    {!detail||!results?error===null && <Opening/>:<>
      {results.ties.map(tie=><TieCard key={tie.id} code={code} tie={tie} measure={detail.event.measure} onSaved={offer}/>)}
      <h2 className="rz-section">Places</h2>
      {results.rows.length===0?<p className="rz-empty">Children appear here once their tries are recorded.</p>
        :<ol className="rz-lead-rows" aria-label="Places">{results.rows.map(row=><Place key={row.wristband} row={row}/>)}</ol>}
      {results.worthALook.length>0 && <><h3 className="rz-section">Worth a look</h3><ul className="rz-issues" aria-label="Worth a look">{results.worthALook.map(line=><li key={line} className="rz-issue"><p className="rz-issue__title">{line}</p></li>)}</ul></>}
      <Medals code={code} read={detail} onSaved={offer}/>
      {detail.auditNotes.length>0 && <details className="rz-disclosure"><summary>Notes ({detail.auditNotes.length})</summary>
        <ol className="rz-notes" aria-label="Audit notes">{[...detail.auditNotes].reverse().map(note=><li key={note.id}><time dateTime={note.at}>{clock(note.at)}</time><span>{note.message}</span></li>)}</ol></details>}</>}
  </main><footer className="rz-footer"><UpdatedAt time={updated} onRefresh={()=>void refresh()}/></footer></>;
  return <LeadHeader title={detail?eventTitle(detail.event):code} code={detail?.event.code} up="Results" body={body}/>;
}
/** A child's row: their place (a star on a medal place), their tries or heights, and a Tie tag while their tie is open. */
function Place({row}:{row:JumpResultRow}) {
  return <li className="rz-lead-row">
    <span className="rz-lead-row__place">{row.position!==null && row.position<=3?<span className="rz-lead-row__medal"><Star/><span>{row.position}</span></span>:<span>{row.position??'-'}</span>}</span>
    <span className="rz-lead-row__who"><span className="rz-lead-row__num">{row.wristband}</span><span className="rz-lead-row__note">{jumpRowPlace(row)} · {row.line}</span></span>
    <span className="rz-lead-row__end">{row.tied && !row.settled && <span className="rz-tag rz-tag--tie">Tie</span>}</span>
  </li>;
}
/** An open tie: drag the children into the order they place in, say how it was decided (a jump-off, or the lead's decision), and save. */
function TieCard({code,tie,measure,onSaved}:{code:string;tie:JumpTie;measure:JumpEventRead['event']['measure'];onSaved:(next:JumpEventRead)=>void}) {
  const [order,setOrder]=useState(tie.wristbands),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null),toast=useToast();
  const reason=comment.trim()?'':'Write how it was decided.';
  async function save() {
    if(reason || busy) return;
    setBusy(true);setError(null);
    try {onSaved(await api<JumpEventRead>(`lead/jumping/events/${encodeURIComponent(code)}/settle-tie`,{tieId:tie.id,order,comment}));toast({message:toastLine({kind:'tie-saved'})});}
    catch(failure) {setError(failure);setBusy(false);}
  }
  return <section className="rz-issue" aria-label={`Tie for ${ordinal(tie.place)}`}>
    <h3 className="rz-section">Tie for {ordinal(tie.place)}</h3>
    <p className="rz-empty">{tie.wristbands.join(', ')} {tie.wristbands.length>2?'all':'both'} reached {tie.best} {measure==='count'?'jumps':'cm'}. Drag a handle to put them in the order they place, {ordinal(tie.place)} first.</p>
    <SortableList label="Tie order" items={order} itemKey={wristband=>wristband} itemName={String} disabled={busy} onReorder={setOrder}
      look={{list:'rz-orderrows',row:'rz-orderrow',handle:'rz-orderrow__handle',icon:<Icon name="drag"/>,handleName:name=>`Move ${name}`}}
      renderItem={(wristband,place)=><><span className="rz-orderrow__place">{ordinal(tie.place+place-1)}</span><span className="rz-orderrow__num">{wristband}</span></>}/>
    <Comment value={comment} onChange={setComment} required/>
    {error!==null && <ErrorCallout error={error} action="save"/>}
    {reason && <p className="rz-footer__reason">{reason}</p>}
    <button type="button" className="rz-btn rz-btn--primary rz-btn--block" aria-disabled={reason || busy?true:undefined} onClick={()=>void save()}><Pending busy={busy} words={'Saving…'}>{'Save tie'}</Pending></button>
  </section>;
}
/** The medal decision: what the medals are (or would be), the Added mark once confirmed, and Confirm the medals or Reopen the medals. */
function Medals({code,read,onSaved}:{code:string;read:JumpEventRead;onSaved:(next:JumpEventRead)=>void}) {
  const {results}=read,toast=useToast(),[reopening,setReopening]=useState(false),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState<unknown>(null);
  async function send(command:string,body:object,then?:string) {
    setBusy(true);setError(null);
    try {onSaved(await api<JumpEventRead>(`lead/jumping/events/${encodeURIComponent(code)}/${command}`,body));setReopening(false);setComment('');if(then) toast({message:then});}
    catch(failure) {setError(failure);}
    setBusy(false);
  }
  const settle=results.mustSettleFirst.length;
  return <>
    {results.inputJumping?<p className="rz-export-line"><b>Day export</b> {dayExportLine(results.inputJumping)}</p>
      :results.podium && results.rows.length>0 && <p className="rz-export-line"><b>Medals would be</b> {dayExportLine(results.podium)}</p>}
    {error!==null && <ErrorCallout error={error} action="save"/>}
    {results.inputJumping && <AddedLine added={results.added} busy={busy} onSend={added=>void send('added',{added})}/>}
    {!results.completed?<>
      {settle>0 && <p className="rz-footer__reason">Settle {settle===1?'1 tie':`${settle} ties`} first.</p>}
      <button type="button" className="rz-btn rz-btn--primary rz-btn--block" aria-disabled={settle>0 || busy?true:undefined} onClick={()=>{if(!settle && !busy) void send('confirm-medals',{},toastLine({kind:'stage-complete'}));}}><Pending busy={busy}>{'Confirm the medals'}</Pending></button></>
    :!reopening?<button type="button" className="rz-btn rz-btn--block" onClick={()=>setReopening(true)}><Pending busy={busy}>{'Reopen the medals'}</Pending></button>
    :<><p className="rz-empty">{reopenMedalsNote}</p><Comment value={comment} onChange={setComment} required/>
      <button type="button" className="rz-btn rz-btn--primary rz-btn--block" aria-disabled={!comment.trim() || busy?true:undefined} onClick={()=>{if(comment.trim() && !busy) void send('reopen-medals',{comment},toastLine({kind:'reopened',stage:'event'}));}}>Reopen the medals</button>
      <button type="button" className="rz-btn rz-btn--block" onClick={()=>setReopening(false)}>Cancel</button></>}
  </>;
}
/** The scoring team's mark that the confirmed medals are in the scoring database, as on a running event. */
function AddedLine({added,busy,onSend}:{added:AddedStatus;busy:boolean;onSend:(added:boolean)=>void}) {
  const on=added.state==='added';
  return <>
    {added.state==='added' && <p className="rz-export-line"><b>{addedWords.tag}</b> by {added.by} {clock(added.at)}</p>}
    {added.state==='changed' && <p className="rz-note">{addedWords.changed}</p>}
    <button type="button" className="rz-btn rz-btn--block" disabled={busy} onClick={()=>onSend(!on)}><Pending busy={busy}>{on?addedWords.unmark:addedWords.mark}</Pending></button>
  </>;
}

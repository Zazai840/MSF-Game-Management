import { useId,useState,type FormEvent,type ReactNode } from 'react';
import { jobLabels,zoneJobs,type Job } from '../../shared/race-flow.js';
import { zones,zoneNames,type Zone } from '../../shared/day.js';
import { api } from '../api.js';
import { failureLine } from '../../shared/request-failure.js';
import { Callout,DockedFooter,Icon,Sheet,Star,roleDescriptions,roleIcons,zoneIcons } from './parts.js';
/** A job as a radio card: its job star, name and one line. */
export function JobCard({role,checked,onChoose}:{role:Job;checked:boolean;onChoose:()=>void}) {
  return <button type="button" role="radio" aria-checked={checked} className={`rz-jobcard rz-jobcard--${role}`} onClick={onChoose}>
    <span className="rz-jobcard__icon"><Star/><Icon name={roleIcons[role]}/></span>
    <span><span className="rz-jobcard__title">{jobLabels[role]}</span><span className="rz-jobcard__desc">{roleDescriptions[role]}</span></span>
    <span className="rz-jobcard__mark" aria-hidden="true"/>
  </button>;
}
const zoneBlurbs:Record<Zone,string>={running:'Races and relays',jumping:'Speed bounce, long jump, high jump'};
/** The zones, as one radio group of cards in the zone's colour: Join and a lead's role sheet. */
export function ZoneChoice({zone,onChoose,label,compact=false}:{zone:Zone;onChoose:(zone:Zone)=>void;label:string;compact?:boolean}) {
  // Compact is Join's: two names side by side, so the Join form still fits a phone screen without scrolling.
  return <div role="radiogroup" aria-label={label} className={compact?'rz-zonerow':undefined} style={compact?undefined:{display:'flex',flexDirection:'column',gap:10}}>
    {zones.map(next=><button key={next} type="button" role="radio" aria-checked={zone===next} className={`rz-jobcard rz-jobcard--${next}`} onClick={()=>onChoose(next)}>
      <span className="rz-jobcard__icon"><Star/><Icon name={zoneIcons[next]}/></span>
      <span><span className="rz-jobcard__title">{zoneNames[next]}</span><span className="rz-jobcard__desc">{zoneBlurbs[next]}</span></span>
      <span className="rz-jobcard__mark" aria-hidden="true"/>
    </button>)}
  </div>;
}
/** The zone's volunteer jobs, as one radio group (Running has three, Jumping one). */
export function JobChoice({role,onChoose,label,zone='running'}:{role:Job|null;onChoose:(role:Job)=>void;label:string;zone?:Zone}) {
  return <div role="radiogroup" aria-label={label} style={{display:'flex',flexDirection:'column',gap:10}}>
    {zoneJobs[zone].map(job=><JobCard key={job} role={job} checked={role===job} onChoose={()=>onChoose(job)}/>)}
  </div>;
}
/**
 * Switch job, from the job band on Races or a race: tapping a job switches at once and closes the sheet (a race stays
 * open, in the new view). Zone lead asks for the lead code once per day, then switches. A lead also switches zone here.
 */
export function RoleSheet({role,zone,lead,onChoose,onZone,onLead,onClose}:{role:Job;zone:Zone;lead:boolean;onChoose:(role:Job)=>void;onZone:(zone:Zone)=>void;onLead:()=>Promise<void>;onClose:()=>void}) {
  const [asking,setAsking]=useState(false);
  return <Sheet title="What's your job today?" onClose={onClose}>
    <p className="rz-sheet__text">This changes what you see on every {zone==='running'?'race':'event'}. Switch back any time.</p>
    <JobChoice role={role} zone={zone} label="What's your job today?" onChoose={onChoose}/>
    <div style={{borderTop:'1.5px solid var(--line)',paddingTop:12}}>
      <JobCard role="lead" checked={role==='lead'} onChoose={()=>lead?onChoose('lead'):setAsking(true)}/>
    </div>
    {asking && !lead && <LeadCode onLead={async()=>{await onLead();onChoose('lead');}}/>}
    {lead && <div style={{borderTop:'1.5px solid var(--line)',paddingTop:12,display:'flex',flexDirection:'column',gap:10}}>
      <h3 className="rz-section">Zone</h3>
      <ZoneChoice zone={zone} label="Which zone?" onChoose={onZone}/>
    </div>}
    <button type="button" className="rz-btn rz-btn--small rz-btn--block" onClick={onClose}>Close</button>
  </Sheet>;
}
/**
 * The lead code, asked once per day before a volunteer can switch to Zone lead. With a `prompt` it is a screen's body
 * (Lead access needed): the prompt and field, and "Become lead" in the docked footer, greyed with its reason until a
 * code is typed.
 */
export function LeadCode({onLead,prompt}:{onLead:()=>Promise<void>;prompt?:ReactNode}) {
  const docked=prompt!==undefined;
  const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),id=useId();
  async function become(event:FormEvent) {
    event.preventDefault();if(!code) return;
    setBusy(true);setError('');
    try {await api('become-lead',{code});await onLead();}
    catch(failure) {setError(failureLine(failure,'read'));}
    finally {setBusy(false);}
  }
  const button=<button className="rz-btn rz-btn--primary rz-btn--block" form={`${id}-form`} disabled={busy} aria-disabled={docked && !code || undefined}>{busy?'Checking…':docked?'Become lead':'Switch to Zone lead'}</button>;
  const form=<form id={`${id}-form`} className="rz-field" onSubmit={become}>
    <label className="rz-field__label" htmlFor={id}>Lead code</label>
    <input className="rz-field__input" id={id} type="password" autoComplete="off" value={code} onChange={event=>setCode(event.target.value)} required={!docked}/>
    {error && <Callout message={error}/>}
    {!docked && button}
  </form>;
  return docked?<><main className="rz-main rz-main--form">{prompt}{form}</main>
    <DockedFooter>{!code && <p className="rz-footer__reason">Type the code first.</p>}{button}</DockedFooter></>:form;
}

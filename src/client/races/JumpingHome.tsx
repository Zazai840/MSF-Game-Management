import { Fragment,useEffect,useState } from 'react';
import { eventTitle,measureLines,type ZoneEvent } from '../../shared/day.js';
import { api,StaleRequest } from '../api.js';
import { recordsTries } from '../../shared/jump-tries.js';
import { failureLine } from '../../shared/request-failure.js';
import { Callout,CodeTag,Opening } from './parts.js';
import { useScreenName } from '../shell/addresses.js';
/**
 * Home in the jumping zone: the day's jumping events, a heading per kind (Speed Bounce, Long Jump, High Jump) in the
 * programme's order, each card showing what its result is. Speed Bounce and Long Jump cards open their tries screen. An event's code is shown only to a lead, as on Races.
 */
export function JumpingHome({lead,onOpen}:{lead:boolean;onOpen:(code:string,tries:boolean)=>void}) {
  const [events,setEvents]=useState<ZoneEvent[]|null>(null),[error,setError]=useState('');
  useScreenName('Races');
  useEffect(()=>{
    let live=true;
    api<{events:ZoneEvent[]}>('events?zone=jumping').then(read=>{if(live) {setEvents(read.events);setError('');}},failure=>{if(live && !(failure instanceof StaleRequest)) setError(failureLine(failure,'read'));});
    return ()=>{live=false;};
  },[]);
  const kinds=[...new Set(events?.map(event=>event.name))];
  return <main className="rz-main rz-main--cards">
    {!events?error?<Callout message={error}/>:<Opening shape="cards"/>:!events.length?<p className="rz-empty">This day has no jumping events.</p>:kinds.map(kind=><Fragment key={kind}>
      <h2 className="rz-section">{kind}</h2>
      {events.filter(event=>event.name===kind).map(event=><article key={event.id} className="rz-racecard" aria-label={eventTitle(event)}>
        <div className="rz-racecard__head"><h3 className="rz-racecard__title">{eventTitle(event)}</h3><CodeTag code={event.code} role={lead?'lead':'recorder'}/></div>
        <p className="rz-racecard__status">{measureLines[event.measure]}</p>
        {event.measure==='height' && <button type="button" className="rz-btn rz-btn--block" onClick={()=>onOpen(event.code,false)}>Record {eventTitle(event)}</button>}
        {recordsTries(event.measure) && <button type="button" className="rz-btn rz-btn--block" onClick={()=>onOpen(event.code,true)}>Record tries</button>}
      </article>)}
    </Fragment>)}
  </main>;
}

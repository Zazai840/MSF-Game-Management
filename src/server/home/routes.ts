import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { atRevision,readResults,resultsSnapshot } from '../results/read.js';
import { readResultsGrid } from '../results/routes.js';
import { actions } from '../access/permissions.js';
import { readJumpResults } from '../jumping/results.js';
import { heldRole } from '../../shared/race-flow.js';
/** Home's poll: who the phone is and, for a lead, the To check count and how many events are in Action required (the Results tab's count). The races come live from `/api/live/races`. */
export function homeRoutes(app: FastifyInstance, pool: pg.Pool) {
  const action = actions(app, pool);
  // `waiting: {}` is for the switch-over release only: an older build still open reads `waiting[job]` and goes white
  // without it. Remove it in the release after.
  action('GET', '/api/home', 'Volunteer', (request, _reply, phone) => resultsSnapshot(pool,phone.dayId,async db=>({phone,waiting:{},
    // The role this phone last reported (ADR 0007), its own only: the phone reports again when it is not the one it shows.
    role:heldRole((await db.query('SELECT reported_role FROM sign_ins WHERE id=$1',[phone.id])).rows[0]?.reported_role??null,phone.level!=='Volunteer'),
    ...(phone.level === 'Volunteer' ? {} : {needsYou:await atRevision(db,phone.dayId,'results',()=>readResults(db,phone.dayId)).then(read=>read.needsYou.length),
      // One lead code leads both zones, so an open jumping tie raises the running badge too; a jumping phone (`?zone=jumping`) counts jumping events only.
      actionRequired:await (async()=>{
        const jumping=(await readJumpResults(db,phone.dayId)).groups.flatMap(group=>group.events).filter(item=>item.results.section==='Action required').length;
        if((request.query as {zone?:string}).zone==='jumping') return jumping;
        return (await readResultsGrid(db,phone.dayId)).groups.flatMap(group=>group.events).filter(item=>item.card.actionRequired).length+jumping;
      })()})})));
  action('GET', '/api/lead', 'Lead', (_request,_reply,phone)=>resultsSnapshot(pool,phone.dayId,db=>atRevision(db,phone.dayId,'results',()=>readResults(db,phone.dayId))));
}

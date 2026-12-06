import { AsyncLocalStorage } from 'node:async_hooks';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
interface Timing { start:number; queries:number; dbMs:number }
const current=new AsyncLocalStorage<Timing>();
/** Counts, for the request that is running, each query the pool's connections make and how long they take. */
export function countQueries(pool:pg.Pool) {
  pool.on('connect',client=>{
    const run=client.query.bind(client) as (...args:unknown[])=>unknown;
    (client as unknown as {query:unknown}).query=(...args:unknown[])=>{
      const timing=current.getStore();
      if(!timing) return run(...args);
      const began=performance.now(),finish=()=>{timing.dbMs+=performance.now()-began;};
      timing.queries++;
      const last=args.at(-1);
      // Pool.query reaches its connection with a callback; everything else takes the promise.
      if(typeof last==='function') {args[args.length-1]=(...done:unknown[])=>{finish();(last as (...a:unknown[])=>void)(...done);};return run(...args);}
      const result=run(...args) as Promise<unknown>;
      result.then(finish,finish);
      return result;
    };
  });
}
/** Every reply says how long the server took and how much of that was the database: `Server-Timing: total;dur=7.1, db;dur=5.2;desc="5 queries"`. */
export function serverTiming(app:FastifyInstance) {
  app.addHook('onRequest',(_request,_reply,done)=>{current.run({start:performance.now(),queries:0,dbMs:0},done);});
  app.addHook('onSend',async(_request,reply,payload)=>{
    const timing=current.getStore();
    if(timing) reply.header('server-timing',`total;dur=${(performance.now()-timing.start).toFixed(1)}, db;dur=${timing.dbMs.toFixed(1)};desc="${timing.queries} ${timing.queries===1?'query':'queries'}"`);
    return payload;
  });
}
/** Runs `run` outside the request's timing: a change told to the open streams makes their reads, which are not the tap's own queries. */
export const outsideRequest=(run:()=>void)=>current.exit(run);

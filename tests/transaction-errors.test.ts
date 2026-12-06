import { expect,test,vi } from 'vitest';
import type pg from 'pg';
import { raceChange } from '../src/server/races/records.js';
import { resultsSnapshot } from '../src/server/results/read.js';
import { signInTransaction } from '../src/server/access/sign-in.js';
const phone={id:'00000000-0000-4000-8000-000000000001',dayId:'00000000-0000-4000-8000-000000000002',name:'Ahmed',level:'Volunteer' as const,profileId:'profile'};
// A query of several statements answers with one result each, as pg does.
const answer=(sql:string)=>{const one={rows:[{id:'day'}],rowCount:1};return sql.includes(';')?[one,one,one]:one;};
for(const name of ['raceChange','resultsSnapshot','signInTransaction'] as const) {
  for(const rollbackFails of [false,true]) test(`${name} preserves the original error (rollback failure: ${rollbackFails})`,async()=>{
    const original=new Error('transaction failed'),rollback=new Error('rollback failed');
    const query=vi.fn(async(sql:string)=>{
      if(sql==='ROLLBACK' && rollbackFails) throw rollback;
      return answer(sql);
    });
    const release=vi.fn(),client={query,release} as unknown as pg.PoolClient;
    const pool={connect:async()=>client} as unknown as pg.Pool;
    const fail=async()=>{throw original;};
    const result=name==='raceChange'?raceChange(pool,phone,fail):name==='resultsSnapshot'?resultsSnapshot(pool,phone.dayId,fail):signInTransaction(pool,fail);
    await expect(result).rejects.toBe(original);
    expect(query.mock.calls.some(([sql])=>sql==='ROLLBACK')).toBe(true);
    expect(release).toHaveBeenCalledExactlyOnceWith(name==='signInTransaction'?(rollbackFails?rollback:undefined):original);
  });
  test(`${name} releases successful transactions without an error`,async()=>{
    const query=vi.fn(async(sql:string)=>answer(sql));
    const release=vi.fn(),client={query,release} as unknown as pg.PoolClient;
    const pool={connect:async()=>client} as unknown as pg.Pool;
    const result=name==='raceChange'?raceChange(pool,phone,async()=>42):name==='resultsSnapshot'?resultsSnapshot(pool,phone.dayId,async()=>42):signInTransaction(pool,async()=>42);
    expect(await result).toBe(42);
    expect(release).toHaveBeenCalledExactlyOnceWith(undefined);
  });
}

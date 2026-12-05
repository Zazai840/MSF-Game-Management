import { afterEach,describe,expect,test } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createApp } from '../src/server/app.js';
import { canRaise,failsInARow,isOut,jumpersAt,markRefusal,type Attempt } from '../src/shared/high-jump.js';
import { signInOwner } from './support/sign-in.js';
// Intent: High Jump is recorded bar by bar (the captain's answer to question 2): the bar goes up after each clear, a child is out after
// 2 fails in a row, and the highest cleared height counts (2025 and 2026 rulebooks).
const mark=(wristband:number,height:number,cleared:boolean):Attempt=>({wristband,height,cleared});
// The plan's sketch: bars 110, 115, 120, 125 and three Girl Scouts.
const ladder=[mark(3118,110,true),mark(3071,110,true),mark(3169,110,true),mark(3118,115,true),mark(3071,115,true),mark(3169,115,false),mark(3118,120,true),mark(3071,120,false),mark(3169,115,false),mark(3071,120,false),mark(3118,125,false)];
describe('the 2-fails-in-a-row rule',()=>{
  test('two fails at a bar put a child out; a clear between fails starts the count again',()=>{
    expect(isOut([mark(1,110,false),mark(1,110,false)])).toBe(true);
    expect(isOut([mark(1,110,false),mark(1,110,true),mark(1,115,false)])).toBe(false);
    expect(failsInARow([mark(1,110,true),mark(1,115,false)])).toBe(1);
    expect(failsInARow([])).toBe(0);
  });
  test('a fail at one bar and a fail at the next is still 2 in a row',()=>{
    expect(isOut([mark(1,110,true),mark(1,115,false),mark(1,120,false)])).toBe(true);
  });
  test("each child's best is their highest clear, ranked highest first, and a child with no clear is last",()=>{
    const jumpers=jumpersAt([...ladder,mark(3200,110,false),mark(3200,110,false)],120);
    expect(jumpers.map(jumper=>[jumper.wristband,jumper.best,jumper.out])).toEqual([[3118,120,false],[3071,115,true],[3169,110,true],[3200,null,true]]);
  });
  test('where each child stands at the bar, and when the bar may go up',()=>{
    const at=(bar:number,attempts:Attempt[])=>jumpersAt(attempts,bar).map(jumper=>[jumper.wristband,jumper.standing]);
    expect(at(110,[mark(1,110,true),mark(2,110,false)])).toEqual([[1,'cleared'],[2,'one-fail']]);
    expect(at(115,[mark(1,110,true)])).toEqual([[1,'waiting']]);
    expect(canRaise(jumpersAt([mark(1,110,true),mark(2,110,false),mark(2,110,false)],110))).toBe(true);
    expect(canRaise(jumpersAt([mark(1,110,true),mark(2,110,false)],110))).toBe(false);
    expect(canRaise(jumpersAt([mark(1,110,false),mark(1,110,false)],110))).toBe(false);
  });
  test('a mark is refused with no bar, for a child who is out and for one who has cleared the bar',()=>{
    const jumpers=jumpersAt(ladder,125);
    expect(markRefusal([],null,3118)).toBe('Set the bar first');
    expect(markRefusal(jumpers,125,3169)).toBe('3169 is out');
    expect(markRefusal(jumpersAt([mark(1,110,true)],110),110,1)).toBe('1 has already cleared 110 cm');
    expect(markRefusal(jumpers,125,4000)).toBeNull();
  });
});
// Rule (rulebooks, question 2): a child is out exactly when 2 of their tries in a row failed, and their best is the highest height they cleared.
// Bounded check: every run of 1 to 6 tries (C clear, F fail) a child can really have (none after going out), the bar rising 5 cm after each clear from 110.
test('bounded: for every run of up to 6 tries, out means 2 fails in a row and best is the highest clear',()=>{
  let runs=0;
  for(let length=1;length<=6;length++) for(let bits=0;bits<2**length;bits++) {
    const word=Array.from({length},(_,index)=>bits>>index&1?'C':'F').join('');
    if(word.slice(0,-1).includes('FF')) continue;
    let clears=0;
    const tries=[...word].map(letter=>{const attempt=mark(1,110+5*clears,letter==='C');if(letter==='C') clears++;return attempt;});
    const [jumper]=jumpersAt(tries,tries.at(-1)!.height);
    expect([word,jumper.out,jumper.best]).toEqual([word,word.includes('FF'),clears?110+5*(clears-1):null]);
    runs++;
  }
  expect(runs).toBe(64);
});
let app:FastifyInstance;
afterEach(async()=>{await app?.close();});
const call=(token:string,url:string,body?:unknown)=>app.inject({method:body===undefined?'GET':'POST',url,headers:{authorization:`Bearer ${token}`},...(body===undefined?{}:{payload:body as object})});
async function start() {
  app=await createApp({databaseUrl:process.env.TEST_DATABASE_URL!,ownerPassword:'high-jump-owner',resetTestDay:true});
  const people=await signInOwner(app,'high-jump-owner','Owner');
  const token=(await people.volunteer('Recorder one')).token;
  const jump=async(path:string,body?:unknown)=>call(token,`/api/jumping/J12/high-jump${path}`,body);
  return {token,jump,owner:people.owner.token};
}
describe('the High Jump API',()=>{
  test('records a Girl Scouts competition bar by bar: set, mark, refuse out and cleared, raise only when all are in, take back',async()=>{
    const {jump}=await start();
    expect((await jump('')).json()).toEqual({event:{code:'J12',name:'High Jump',section:'Girl Scouts'},bar:null,attempts:[]});
    expect((await jump('/mark',{wristband:4118,cleared:true})).json().message).toBe('Set the bar first');
    expect((await jump('/bar',{height:5})).statusCode).toBe(400);
    expect((await jump('/bar',{height:110})).json().bar).toBe(110);
    await jump('/mark',{wristband:4118,cleared:true});
    await jump('/mark',{wristband:4071,cleared:false});
    expect((await jump('/mark',{wristband:4118,cleared:true})).json().message).toBe('4118 has already cleared 110 cm');
    // 4071 still has a try, so the bar cannot go up.
    expect((await jump('/bar',{height:115})).json().message).toBe('Everyone still in has to clear 110 cm before the bar goes up');
    await jump('/mark',{wristband:4071,cleared:false});
    expect((await jump('/mark',{wristband:4071,cleared:true})).json().message).toBe('4071 is out');
    expect((await jump('/bar',{height:105})).json().message).toBe('The bar only goes up from 110 cm');
    const raised=(await jump('/bar',{height:115})).json();
    expect(raised.bar).toBe(115);
    // A try at the old bar cannot be taken back once the bar is up; one at the bar now can.
    expect((await jump('/undo',{wristband:4118})).json().message).toBe("4118's last try was at 110 cm. Ask a lead to change it.");
    await jump('/mark',{wristband:4118,cleared:false});
    const undone=(await jump('/undo',{wristband:4118})).json();
    expect(undone.attempts.filter((attempt:Attempt)=>attempt.wristband===4118)).toEqual([mark(4118,110,true)]);
    expect((await jump('/undo',{wristband:4999})).statusCode).toBe(404);
  });
  test('only a High Jump event has this screen; a wristband must be a whole number; a lead and a volunteer both record',async()=>{
    const {token,jump,owner}=await start();
    expect((await call(token,'/api/jumping/J5/high-jump')).statusCode).toBe(404);
    expect((await call(token,'/api/jumping/R1/high-jump')).statusCode).toBe(404);
    await jump('/bar',{height:100});
    expect((await jump('/mark',{wristband:-3,cleared:true})).statusCode).toBe(400);
    expect((await jump('/mark',{wristband:4118,cleared:'yes'})).statusCode).toBe(400);
    expect((await call(owner,'/api/jumping/J12/high-jump/mark',{wristband:4118,cleared:true})).statusCode).toBe(200);
    expect((await jump('')).json().attempts).toEqual([mark(4118,100,true)]);
  });
});

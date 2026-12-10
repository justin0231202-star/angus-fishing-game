import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {arcadeApi} from '../lib/arcade-api.mjs';
import {ArcadeSession} from '../public/arcade-session.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status){super(message);this.status=status;}}
function fixture({score=200000,earned=100000,gm=0}={}){
 const sql=new DatabaseSync(':memory:');
 for(const file of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const player={id:id()};sql.prepare("INSERT INTO players(id,session_hash,name,score,earned,is_gm,caught,created_at,updated_at) VALUES(?,?,'QA',?,?,?,'{}',0,0)").run(player.id,id(),score,earned,gm);
 class Statement{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Statement(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async all(){return {results:sql.prepare(this.text).all(...this.args)};}run(){return sql.prepare(this.text).run(...this.args);}}
 const database={prepare:text=>new Statement(text),async batch(statements){sql.exec('BEGIN');try{const results=statements.map(s=>s.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const accepted=game=>{let n=0;const rolls=game==='tiles'?Array(8).fill(.99):game==='wheel'?[.99,.1]:game==='race'?[.99,.99,.1]:[.99,.99,.99,.1];return ()=>rolls[n++%rolls.length];};
 const call=(input=null,rng=accepted(input?.game))=>arcadeApi({database,player,publicPlayer:r=>({id:r.id,score:r.score,dragonMask:r.dragon_mask,summons:r.summons,caught:JSON.parse(r.caught)}),InputError,input,rng});
 const begin=(game='slots',bet=1000,options={})=>({id:id(),action:'begin',game,bet,options});
 return {sql,player,call,begin};
}
test('server payout, encyclopedia, request replay and permanent unlock',async()=>{
 const {sql,player,call,begin}=fixture();const request=begin();
 let r=await call(request);assert.equal(r.player.score,214000);assert.equal(r.state.unclaimed,1);assert.equal(r.player.caught['boss:0'],true);
 r=await call(request,()=>0);assert.equal(r.player.score,214000);assert.equal(r.state.history.length,1);assert.deepEqual(r.result.outcome.symbols,[4,4,4]);
 sql.prepare('UPDATE players SET score=2000,earned=0 WHERE id=?').run(player.id);
 r=await call();assert.equal(r.state.unlocked,true);await call(begin(),()=>0);sql.close();
});
test('unqualified, insufficient, invalid and cross-player operations cannot debit',async()=>{
 const {sql,call,begin}=fixture({score:99999,earned:99999});
 await assert.rejects(call(begin()),e=>e.status===409);
 for(const bet of [-1,0,99,100001,1.1])await assert.rejects(call(begin('slots',bet)),e=>e.status===400);
 assert.equal((await call()).player.score,99999);
 await assert.rejects(call({id:id(),action:'claim',roundId:id(),star:1}),e=>e.status===404);sql.close();
});
test('concurrent begins never overspend and replay is exactly once',async()=>{
 const {sql,call,begin}=fixture({score:1000});let n=0;const loss=()=>[0,.3,.6][n++%3];
 const requests=[begin(),begin()];const r=await Promise.allSettled(requests.map(q=>call(q,loss)));
 assert.equal(r.filter(v=>v.status==='fulfilled').length,1);assert.equal((await call()).player.score,0);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM arcade_rounds').get().n,1);sql.close();
});
test('all five games use server math; no client-supplied winnings',async()=>{
 const {sql,call,begin}=fixture();
 let r=await call({...begin('race',1000,{fish:3}),payout:99999999});assert.equal(r.result.payout,3600);
 r=await call(begin('wheel'));assert.equal(r.result.payout,1000);assert.equal(r.result.outcome.dragon,true);
 r=await call(begin('dice',1000,{choice:'exact',total:18}));assert.equal(r.result.payout,100000);assert.equal(r.player.caught['boss:4'],true);
 await assert.rejects(call(begin('dice',1000,{choice:'exact',total:19})),e=>e.status===400);sql.close();
});
test('tiles hide traps, survive reload, serialize stale moves and pay cashout once',async()=>{
 const {sql,call,begin}=fixture();const request=begin('tiles');let r=await call(request);assert.equal(r.player.score,199000);assert.deepEqual(r.round.outcome.traps,[]);
 assert.equal((await call()).state.pending.id,request.id);await assert.rejects(call(begin()),e=>e.status===409);
 const reveal={id:id(),action:'reveal',roundId:request.id,step:0,index:4};r=await call(reveal);assert.equal(r.safe,true);assert.deepEqual(r.round.outcome.traps,[]);assert.equal(r.round.outcome.multiplier,1.2);
 assert.equal((await call(reveal)).round.step,1);
 await assert.rejects(call({...reveal,id:id(),index:3}),e=>e.status===409);
 const cash={id:id(),action:'cashout',roundId:request.id,step:1};r=await call(cash);assert.equal(r.player.score,200200);assert.equal(r.result.payout,1200);assert.equal(r.player.caught['boss:3'],true);assert.equal(r.state.pending,null);
 assert.equal((await call(cash)).player.score,200200);sql.close();
});
test('tile trap pays zero; five safe tiles offer a dragon reward',async()=>{
 const {sql,call,begin}=fixture();let q=begin('tiles');await call(q);
 let r=await call({id:id(),action:'reveal',roundId:q.id,step:0,index:0});assert.equal(r.result.payout,0);assert.equal(r.player.score,199000);
 q=begin('tiles');await call(q);
 for(let i=4;i<9;i++)r=await call({id:id(),action:'reveal',roundId:q.id,step:i-4,index:i});
 assert.equal(r.result.payout,3700);assert.equal(r.state.unclaimed,1);sql.close();
});
test('dragon choice is once-only across retries and competing claims; seven stars summon',async()=>{
 const {sql,player,call,begin}=fixture();sql.prepare('UPDATE players SET dragon_mask=63 WHERE id=?').run(player.id);
 const q=begin('wheel');await call(q);const claim={id:id(),action:'claim',roundId:q.id,star:7};
 const replies=await Promise.allSettled([call(claim),call({...claim,id:id()})]);assert.equal(replies.filter(r=>r.status==='fulfilled').length,1);
 let r=await call(claim);assert.equal(r.player.score,300000);assert.equal(r.player.summons,1);assert.equal(r.player.dragonMask,0);assert.equal(r.state.unclaimed,0);sql.close();
});
test('existing old reward must be collected before new wagers',async()=>{
 const {sql,player,call,begin}=fixture();sql.prepare("INSERT INTO dungeon_runs(player_id,id,boss,status,started,beat,expires) VALUES(?,? ,0,'won',0,0,0)").run(player.id,id());
 await assert.rejects(call(begin()),e=>e.status===409);assert.equal((await call()).player.score,200000);sql.close();
});
test('GM can play without charging or crediting the public economy',async()=>{
 const {sql,call,begin}=fixture({score:0,earned:0,gm:1});const r=await call(begin('dice',100000,{choice:'exact',total:18}));assert.equal(r.player.score,1000000000);assert.equal(r.result.payout,10000000);assert.equal(r.state.unlocked,true);sql.close();
});
test('client outbox replays the same request after lost acknowledgement and reload',async()=>{
 let saved=null,fail=true;const attempts=[];const cloud={player:{id:'qa'},mutate:async(_,payload)=>{attempts.push(payload);if(fail)throw new Error('timeout');return {player:{id:'qa'},state:{}};}};
 const options={read:()=>saved,write:v=>saved=v};let session=new ArcadeSession(cloud,options);
 await assert.rejects(session.send('begin',{game:'slots',bet:5000}));assert(saved);
 session=new ArcadeSession(cloud,options);await assert.rejects(session.send('begin',{game:'dice',bet:1000}));
 fail=false;await session.send('sync');assert.equal(saved,null);assert.deepEqual(attempts[0],attempts[1]);
});

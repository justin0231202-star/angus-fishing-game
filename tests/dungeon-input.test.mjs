import test from 'node:test';
import assert from 'node:assert/strict';
import {DungeonClock,DUNGEON_PERIODS,dungeonPhase,dungeonStrikeTime,bindDungeonStrike} from '../public/dungeon-timing.mjs';
import {DungeonSession} from '../public/dungeon-session.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const active=()=>({id:'run',boss:0,status:'active',progress:0,hull:3,step:0,beat:8000,expires:90000,started:3000});

for(let boss=0;boss<5;boss++)test(`boss ${boss}: the displayed green-zone press survives network delay; stale/future inputs cannot advance combat`,()=>{
 const run={...active(),boss},pressedAt=run.beat+DUNGEON_PERIODS[boss]*.5,arrival=pressedAt+600;
 assert.equal(dungeonPhase(boss,run.beat,pressedAt),.5);
 assert.equal(dungeonStrikeTime(run,{pressedAt},arrival).hit,true);
 assert.equal(dungeonStrikeTime(run,{},arrival).hit,false);
 for(const bad of [pressedAt-5000,arrival+151,run.beat-1,NaN,Infinity,'9200'])assert.equal(dungeonStrikeTime(run,{pressedAt:bad},arrival),null);
 for(const phase of [.35,.65]){const at=run.beat+DUNGEON_PERIODS[boss]*phase;assert.equal(dungeonStrikeTime(run,{pressedAt:at},at+300).hit,true);}
 const miss=run.beat+DUNGEON_PERIODS[boss]*.2;assert.equal(dungeonStrikeTime(run,{pressedAt:miss},miss+300).hit,false);
});

test('server clock removes processing time from latency compensation and advances monotonically',()=>{
 let local=0;const clock=new DungeonClock(()=>local);
 // 200 ms each way, with 400 ms server work; the returned server timestamp is
 // 600 ms after send and reaches us at 800 ms.
 local=800;clock.sync({receivedAt:1200,now:1600},0);assert.equal(clock.now(),1800);
 local=900;assert.equal(clock.now(),1900);
 const old=Date.now;Date.now=()=>9999999999999;try{local=950;assert.equal(clock.now(),1950);}finally{Date.now=old;}
});

test('attack timestamp is captured before flushing/network waits and double-click sends once',async()=>{
 let local=0,calls=0;const network=deferred(),flush=deferred(),clock=new DungeonClock(()=>local),stored=[];
 clock.sync({receivedAt:10000,now:10000},0);
 const cloud={flush:()=>flush.promise,mutate:async(_route,payload)=>{calls++;assert.equal(payload.pressedAt,9200);return network.promise;}};
 const s=new DungeonSession(cloud,{clock,writePending:p=>stored.push(p&&structuredClone(p))});s.run=active();
 const attempt=s.send('strike',9200);assert(s.busy);assert.equal(s.pending.pressedAt,9200);assert.equal(await s.send('strike'),null);
 local=400;flush.resolve();await Promise.resolve();await Promise.resolve();assert.equal(calls,1);
 local=800;network.resolve({run:{...active(),step:1,progress:1},outcome:'hit',receivedAt:10500,now:10700});await attempt;
 assert.equal(s.run.progress,1);assert.equal(s.pending,null);assert.equal(stored.at(-1),null);assert.equal(s.busy,false);
});

test('unknown entry result is retried explicitly with the original ID, never by choosing another boss',async()=>{
 const saved=[],sent=[];let fail=true;
 const cloud={flush:async()=>{},mutate:async(_route,payload)=>{sent.push(structuredClone(payload));if(fail)throw new Error('timeout');return {run:active(),receivedAt:10000,now:10000};}};
 const s=new DungeonSession(cloud,{writePending:p=>saved.push(p&&structuredClone(p))});
 await assert.rejects(s.send('enter',0),/timeout/);const original=structuredClone(s.pending);
 await assert.rejects(s.send('enter',4),/重試上次操作/);await assert.rejects(s.send('leave'),/重試上次操作/);assert.equal(sent.length,1);
 fail=false;await s.sync();assert.deepEqual(sent[1],original);assert.equal(s.pending,null);assert.equal(s.run.boss,0);
});

test('stale combat conflicts automatically reload state; an unsuccessful reload blocks further attacks',async()=>{
 let local=0,failSync=false,reads=0;const clock=new DungeonClock(()=>local);clock.sync({receivedAt:10000,now:10000},0);
 const cloud={revision:0,flush:async()=>{},onRecord(){},mutate:async()=>{throw Object.assign(new Error('stale step'),{status:409});},request:async()=>{reads++;if(failSync)throw new Error('offline');return {player:{score:5},run:{...active(),step:2},receivedAt:10000,now:10000};}};
 const s=new DungeonSession(cloud,{clock});s.run=active();await assert.rejects(s.send('strike'),/stale step/);
 assert.equal(reads,1);assert.equal(s.run.step,2);assert.equal(s.pending,null);assert(s.canAct());
 failSync=true;await assert.rejects(s.send('strike'),/stale step/);assert.equal(s.pending,null);assert(s.needsSync);assert(!s.canAct());
 failSync=false;await s.sync();assert(!s.needsSync);assert(s.canAct());
});

test('mouse/touch press and focused Space activate once on keydown, not release or key repeat',()=>{
 const element=tagName=>({tagName,disabled:false,listeners:{},focus(){},addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);},emit(type,options={}){const event={target:this,button:0,detail:0,repeat:false,preventDefault(){this.prevented=true;},...options};for(const fn of this.listeners[type]||[])fn(event);return event;}});
 const button=element('BUTTON'),dialog=element('DIALOG'),other=element('BUTTON');let calls=0;bindDungeonStrike(button,dialog,()=>calls++);
 button.emit('pointerdown');assert.equal(calls,1);button.emit('click',{detail:1});assert.equal(calls,1);
 const down=dialog.emit('keydown',{target:button,code:'Space'});assert(down.prevented);assert.equal(calls,2);
 dialog.emit('keydown',{target:button,code:'Space',repeat:true});dialog.emit('keyup',{target:button,code:'Space'});assert.equal(calls,2);
 assert(!dialog.emit('keydown',{target:other,code:'Space'}).prevented);assert.equal(calls,2);
 button.emit('click',{detail:0});assert.equal(calls,3);button.disabled=true;button.emit('pointerdown');dialog.emit('keydown',{target:button,code:'Space'});assert.equal(calls,3);
});

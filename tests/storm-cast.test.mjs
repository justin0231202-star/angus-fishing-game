import test from 'node:test';
import assert from 'node:assert/strict';
import {StormCast,confirmedStormTargets} from '../public/storm-cast.mjs';
import {StormEffects} from '../public/storm-effects.mjs';
import {FishingEngine} from '../public/engine.mjs';
import {Multiplayer} from '../public/multiplayer.mjs';
const waitForServer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const step=(e,n)=>{for(let i=0;i<n*60;i++)e.update(1/60);};

test('slow thunder requests animate immediately and allow boating without early kills, catches or rewards',async()=>{
  const events=[],e=new FishingEngine({random:()=>.8,onEvent:event=>events.push(event)}),network=waitForServer();
  const cast=new StormCast(e,()=>network.promise),pending=cast.cast(),fish=e.fish[0],start=fish.x,x=e.boat.x;
  assert(e.stormCharge);assert.equal(e.stormTime,0);assert.equal(e.fish.length,14);assert.equal(e.cast(),false);
  e.setBoatInput('right',true);step(e,1);assert(e.boat.x>x);e.clearInputs();step(e,5);
  assert.notEqual(fish.x,start);assert(e.stormCharge.elapsed>5.9);assert.equal(e.fish.length,14);
  assert(!events.some(event=>['caught','thunder','special-cast','visitor-net'].includes(event.type)));
  const elapsed=e.stormCharge.elapsed;e.paused=true;step(e,3);assert.equal(e.stormCharge.elapsed,elapsed);e.paused=false;
  network.resolve({failed:false,points:100,results:[{...cast.pending.targets[0],points:100}]});await pending;
  assert.equal(e.stormCharge,null);assert.equal(e.stormTime,10);assert.equal(e.struck.length,1);assert.equal(e.struck[0].x,fish.x);
  assert.equal(e.fish.length,13);assert.deepEqual(e.stormSummary,{count:1,points:100});assert.equal(events.filter(x=>x.type==='thunder').length,1);
});

test('timeout retries reuse the exact cast; double clicks send once and a confirmed failure preserves fish',async()=>{
  const e=new FishingEngine({random:()=>.8}),first=waitForServer(),second=waitForServer(),sent=[];
  const cast=new StormCast(e,payload=>{sent.push(structuredClone(payload));return sent.length===1?first.promise:second.promise;});
  const pending=cast.cast(),error=new Error('timeout');first.reject(error);await assert.rejects(pending,/timeout/);
  assert.equal(e.stormCharge.status,'retry');step(e,2);assert.equal(e.stormTime,0);assert.equal(e.fish.length,14);
  const retry=cast.cast();assert.equal(await cast.cast(),null);assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);
  second.resolve({failed:true,points:-5000,results:[]});await retry;
  assert.equal(cast.pending,null);assert.equal(e.stormCharge,null);assert(e.isStunned());assert.equal(e.fish.length,14);assert.equal(e.struck.length,0);
});

test('a definitive rejected cast releases the charge UI and never starts a strike',async()=>{
  const e=new FishingEngine(),cast=new StormCast(e,async()=>{throw Object.assign(new Error('not charged'),{status:409});});
  await assert.rejects(cast.cast(),/not charged/);assert.equal(cast.pending,null);assert.equal(cast.busy,false);assert.equal(e.stormCharge,null);assert.equal(e.stormTime,0);assert(e.cast());
});

test('confirmed targets use authoritative IDs/current positions and never animate a fish lost to another player',()=>{
  const requested=[{uid:'a',kind:'fish',index:0,weight:1,x:.2,y:.6},{uid:'b',kind:'fish',index:0,weight:1,x:.4,y:.7}];
  const current=[{...requested[1],x:.8}];
  const results=confirmedStormTargets(requested,current,[{uid:'b',kind:'fish',index:0,weight:1,points:200}]);
  assert.equal(results.length,1);assert.equal(results[0].uid,'b');assert.equal(results[0].x,.8);assert.equal(results[0].points,200);
  assert.equal(confirmedStormTargets(requested,current,[]).length,0);
  assert.equal(confirmedStormTargets(requested,current,[{kind:'fish',index:0,weight:1},{kind:'fish',index:0,weight:1}]).length,2);
});

test('a stale multiplayer poll cannot respawn struck fish during the effect',()=>{
  const e=new FishingEngine(),now=Date.now(),room=Object.create(Multiplayer.prototype);
  const row={kind:'fish',uid:'victim',index:0,weight:.8,x:.3,y:.6,born:now,start:.2,speed:.04,depth:.6,phase:0};
  Object.assign(room,{engine:e,cloud:{queue:[],player:{id:'self'}},claim:null,lastSync:now,offset:0,nextRam:Infinity,realm:e.realm,rows:[row]});
  e.remotePlayers=[];e.sharedEnabled=true;e.activateStorm([row]);
  for(let i=0;i<120;i++){room.tick(1/60);e.update(1/60);assert.equal(e.fish.length,0);}
  step(e,8.1);assert.equal(e.stormTime,0);assert.equal(e.struck.length,0);assert.equal(e.stormVictims.size,0);
});

test('storm rendering has bounded geometry, cached gradients, finite coordinates and a quiet reduced-motion mode',()=>{
  for(const reduced of [false,true]){
    let gradients=0,draws=0,operations=0,minY=Infinity;
    const ctx=new Proxy({createLinearGradient(){gradients++;return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};}},{get(obj,key){if(key in obj)return obj[key];return (...args)=>{operations++;for(const v of args)if(typeof v==='number')assert(Number.isFinite(v));};}});
    const e=new FishingEngine({random:()=>.8});e.swimmers=[e.spawnSwimmer(0),e.spawnSwimmer(1)];e.spawnBoatVisitor('morris');e.spawnBoatVisitor('hamilton');
    const dummy={},renderer={engine:e,ctx,w:1200,h:675,reduced,assets:{fish:Array(19).fill(dummy),npcBoats:[dummy,dummy]},swimmerArtwork:()=>Array(4).fill(dummy),sprite(_sprite,x,y,w,dir,angle,alpha){draws++;minY=Math.min(y,minY);for(const v of [x,y,w,angle,alpha])assert(Number.isFinite(v));assert(alpha>=0&&alpha<=1);}};
    let textures=0;const fx=new StormEffects(renderer,{canvas:()=>{textures++;return {getContext:()=>ctx};}});e.beginStormCharge();step(e,.1);fx.draw(false);fx.draw(true);assert.equal(draws,0);
    e.activateStorm(e.stormTargets(),{points:1500});const count=e.struck.length;
    for(let i=0;i<620;i++){operations=0;e.update(1/60);fx.draw(false);fx.draw(true);assert(operations<1600);assert(fx.bolts.length<=19);if(reduced)assert.equal(fx.shake(),0);}
    assert.equal(gradients,2);assert.equal(textures,2);assert(draws<=count*177);assert.equal(fx.bolts.length,0);
    if(!reduced)assert(minY<675*.3,'victims must visibly leave the water');
  }
});

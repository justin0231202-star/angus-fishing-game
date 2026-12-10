import test from 'node:test';
import assert from 'node:assert/strict';
import {BombCast} from '../public/bomb-cast.mjs';
import {BombEffects} from '../public/bomb-effects.mjs';
import {FishingEngine} from '../public/engine.mjs';
import {Multiplayer} from '../public/multiplayer.mjs';
const step=(e,n)=>{for(let i=0;i<n*60;i++)e.update(1/60);};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {resolve,reject,promise};};
test('a slow bomb drops immediately while fish and boat move; impact waits for the authoritative result',async()=>{
 const events=[],e=new FishingEngine({random:()=>.8,onEvent:event=>events.push(event)}),network=deferred(),cast=new BombCast(e,()=>network.promise);
 const fish=e.fish[0],fishX=fish.x,boatX=e.boat.x,p=cast.cast('player');assert(e.bombCharge);assert.equal(e.bombEffect,null);assert.equal(e.cast(),false);
 e.setBoatInput('right',true);step(e,1);assert(e.boat.x>boatX);e.clearInputs();step(e,5);assert.notEqual(fish.x,fishX);assert.equal(e.fish.length,14);assert.equal(events.filter(x=>x.type==='bomb-blast').length,0);
 const before=e.bombCharge.elapsed;e.paused=true;step(e,3);assert.equal(e.bombCharge.elapsed,before);e.paused=false;
 const now=fish.x;network.resolve({points:80,results:[{...cast.pending.targets[0],points:80}]});await p;step(e,1/60);
 assert.equal(e.bombCharge,null);assert.equal(e.bombEffect.targets.length,1);assert.equal(e.bombEffect.targets[0].x,now);assert.equal(e.bombEffect.points,80);assert.equal(e.fish.length,13);assert.equal(events.filter(x=>x.type==='bomb-blast').length,1);
});
test('fast bomb confirmation completes the same drop instead of replaying it or removing unconfirmed fish',async()=>{
 const e=new FishingEngine({random:()=>.8});const cast=new BombCast(e,async()=>({points:0,results:[]}));await cast.cast('p');
 step(e,.4);assert(e.bombCharge);assert.equal(e.bombEffect,null);assert.equal(e.fish.length,14);
 step(e,.6);assert(e.bombEffect);assert(e.bombEffect.time<.2);assert.equal(e.bombEffect.targets.length,0);assert.equal(e.fish.length,14);
});
test('bomb retry/double click uses the stored event and definitive rejection clears the pending drop',async()=>{
 const e=new FishingEngine(),first=deferred(),second=deferred(),sent=[];let stored;
 const cast=new BombCast(e,p=>{sent.push(structuredClone(p));return sent.length===1?first.promise:second.promise;},{persist:v=>stored=v});
 const request=cast.cast('p');assert.equal(await cast.cast('p'),null);first.reject(new Error('timeout'));await assert.rejects(request);assert.equal(e.bombCharge.status,'retry');assert(stored);
 const restored=new BombCast(e,p=>{sent.push(structuredClone(p));return second.promise;},{pending:stored,persist:v=>stored=v});restored.restore('p');const retry=restored.cast('p');assert.deepEqual(sent[0],sent[1]);
 second.resolve({points:10,results:[{...sent[0].targets[0],points:10}]});await retry;assert.equal(stored,null);step(e,1);assert(e.bombEffect);
 const other=new FishingEngine(),denied=new BombCast(other,async()=>{throw Object.assign(new Error('none'),{status:409});});await assert.rejects(denied.cast('p'));assert.equal(denied.pending,null);assert.equal(other.bombCharge,null);assert.equal(other.bombEffect,null);assert(other.cast());
});
test('confirmed fish stay removed through stale multiplayer responses and the effect cleans itself up',()=>{
 const e=new FishingEngine(),now=Date.now(),room=Object.create(Multiplayer.prototype),row={kind:'fish',uid:'victim',index:0,weight:.3,x:.3,y:.6,born:now,start:.2,speed:.04,depth:.6,phase:0};
 Object.assign(room,{engine:e,cloud:{queue:[],player:{id:'p'}},claim:null,lastSync:now,offset:0,nextRam:Infinity,realm:e.realm,rows:[row]});e.remotePlayers=[];e.sharedEnabled=true;e.activateBomb([row]);
 for(let i=0;i<300;i++){room.tick(1/60);e.update(1/60);assert.equal(e.fish.length,0);}assert.equal(e.bombEffect,null);step(e,5.1);assert.equal(e.bombVictims.size,0);
});
test('Rick changing realms during settlement never wipes the new habitat population',async()=>{
 const e=new FishingEngine(),before=e.bombTargets();e.setRealm('moon');e.beginBombCharge({realm:'sunny'});e.confirmBomb(before,{realm:'sunny',points:10});const count=e.fish.length;step(e,1);assert.equal(e.fish.length,count);assert(e.bombEffect);
});
test('bomb effect has bounded draw work, cached gradients, airborne catches, and reduced motion',()=>{
 for(const reduced of [false,true]){
  let gradients=0,operations=0,minY=Infinity,draws=0,textures=0;
  const ctx=new Proxy({createLinearGradient(){gradients++;return {addColorStop(){}};},createRadialGradient(){return {addColorStop(){}};}},{get(o,k){return k in o?o[k]:(...args)=>{operations++;for(const v of args)if(typeof v==='number')assert(Number.isFinite(v));};}});
  const e=new FishingEngine({random:()=>.8}),dummy={},r={engine:e,ctx,w:1200,h:675,reduced,assets:{fish:Array(63).fill(dummy),junk:Array(6).fill(dummy),chests:[dummy],map:dummy,dragonBalls:Array(7).fill(dummy),npcBoats:[dummy,dummy]},swimmerArtwork:()=>Array(4).fill(dummy),sprite(_sprite,x,y,width,dir,angle,alpha){draws++;minY=Math.min(minY,y);for(const v of [x,y,width,angle,alpha])assert(Number.isFinite(v));assert(alpha>=0&&alpha<=1);}};
  const fx=new BombEffects(r,{canvas:()=>{textures++;return {getContext:()=>ctx};}});e.beginBombCharge();step(e,3);fx.draw(false);fx.draw(true);assert.equal(draws,0);
  e.activateBomb(e.bombTargets(),{points:5000});
  for(let i=0;i<240;i++){operations=0;e.update(1/60);fx.draw(false);fx.draw(true);assert(operations<1600);if(reduced)assert.equal(fx.shake(),0);}
  assert.equal(gradients,1);assert.equal(textures,1);assert.equal(e.bombEffect,null);if(!reduced)assert(minY<675*.3);
 }
});

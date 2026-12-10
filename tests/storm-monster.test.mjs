import test from 'node:test';
import assert from 'node:assert/strict';
import {FishingEngine,MONSTER_INDEX,applyCatchToRecord,swimmerForm} from '../public/engine.mjs';
import {SHOP_ITEMS,stormCharges} from '../public/catalog.mjs';
const make=()=>{const e=new FishingEngine({random:()=>.8});e.nextSpecialIn=Infinity;e.nextMonsterIn=e.nextVisitorIn=e.nextSwimmerIn=e.nextTreasureIn=Infinity;return e;};
const step=(e,n)=>{for(let i=0;i<Math.round(n*100);i++)e.update(.01);};
test('storm selects living only, consumes world targets and lasts 10s',()=>{
 const e=make();e.swimmers=[e.spawnSwimmer(0),e.spawnSwimmer(1)];e.swimmers[1].form='blue';e.spawnBoatVisitor('morris');e.spawnBoatVisitor('hamilton');
 const targets=e.stormTargets();assert.equal(targets.length,18);assert(!targets.some(t=>['junk','treasure'].includes(t.kind)));
 const boat=e.boat.x,junk=e.junk.length;e.activateStorm(targets);assert.equal(e.fish.length,0);assert.equal(e.swimmers.length,0);assert.equal(e.morris,null);assert.equal(e.hamilton,null);assert.equal(e.boat.x,boat);assert.equal(e.junk.length,junk);
 step(e,9.9);assert(e.stormTime>0);assert.equal(e.fish.length,0);step(e,.12);assert.equal(e.stormTime,0);assert(e.fish.length>0);

});
test('5% gold, 3% blue for both swimmers and 10% ultra; ultra cannot hook even at zero distance',()=>{
 for(const [roll,form] of [[.01,'gold'],[.04999,'gold'],[.05,'blue'],[.07999,'blue'],[.08,'ultra'],[.17999,'ultra'],[.18,'normal']]){
  const e=make();e.random=()=>roll;for(const index of [0,1]){const g=e.spawnSwimmer(index);assert.equal(swimmerForm(g),form);}
 }
 const e=make();e.random=()=>.12;const g=e.spawnSwimmer(0);g.x=.5;g.y=g.depth=.6;e.swimmers=[g];e.hook={x:.5,y:.6};e.state='sinking';e.fish=[];e.junk=[];
 for(let i=0;i<100;i++){e.hook={x:g.x,y:g.y};e.update(.01);assert.notEqual(e.target,g);assert.equal(e.state,'sinking');assert(Math.hypot(e.hook.x-g.x,e.hook.y-g.y)>.1);}
});
test('blue burst launches every sea species into sky without score events',()=>{
 const events=[],e=make();e.onEvent=x=>events.push(x);e.fish=Array.from({length:18},(_,index)=>({...e.spawn(index),x:.5,y:.75}));const g=e.spawnSwimmer(0);g.form='blue';g.x=.5;e.superBurst(g);assert(e.fish.every(f=>f.flight&&f.flight.peak<.1));assert.equal(e.seaEnergy,1);assert(e.splashes.length>=5);assert(!events.some(x=>x.type==='caught'));
});
test('Hamilton breaks active lines on collision without awarding catch',()=>{
 for(const state of ['casting','sinking','bite','fight']){
 const e=make();e.state=state;if(['bite','fight'].includes(state))e.target=e.fish[0];e.spawnBoatVisitor('hamilton');e.hamilton.dir=1;e.hamilton.x=e.boat.x-.12;e.updateBoatVisitors(.01);assert.equal(e.state,'escape');assert.equal(e.target,null);assert.equal(e.hamilton.hitAt,.01);
 }
});
test('legacy shop keeps five hooks and eight rods/boats at original prices; lightning cannot recharge',()=>{
 for(const c of ['hook','rod','boat'])assert.equal(SHOP_ITEMS.filter(i=>!i.premium&&!i.journey&&i.category===c).length,c==='hook'?5:8);
 for(const i of SHOP_ITEMS.filter(i=>!i.premium&&i.category==='hook'))assert.equal(i.price,{小:500,中:1000,大:5000}[i.size]);
 const r={score:0,total:0,fish:{},earned:0,stormUses:0};applyCatchToRecord(r,{kind:'monster',index:18,weight:100,points:9999});assert.equal(stormCharges(r),9);
 applyCatchToRecord(r,{kind:'monster',index:18,weight:100,points:9999,lightning:true});assert.equal(stormCharges(r),9);
});

test('blue uses gold teleport/jump movement at four times speed',()=>{
 const gold=make(),blue=make(),base={...gold.spawnSwimmer(0),form:'gold',x:.5,y:.6,depth:.6,speed:.06,dir:1,travelDir:1,teleportIn:10,jumpAge:.1,burstIn:0,age:1};
 gold.swimmers=[structuredClone(base)];blue.swimmers=[{...structuredClone(base),form:'blue'}];gold.nextSwimmerIn=blue.nextSwimmerIn=Infinity;
 gold.updateSwimmers(.01);blue.updateSwimmers(.01);
 assert.ok(Math.abs((blue.swimmers[0].x-.5)/(gold.swimmers[0].x-.5)-4)<1e-9);
 assert.equal(gold.swimmers[0].teleportIn,9.99);assert.equal(blue.swimmers[0].teleportIn,9.96);
 gold.swimmers[0].teleportIn=blue.swimmers[0].teleportIn=.1;gold.updateSwimmers(.03);blue.updateSwimmers(.03);
 assert.equal(gold.swimmers[0].flashes.length,0);assert.equal(blue.swimmers[0].flashes.length,2);
});

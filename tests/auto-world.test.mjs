import test from 'node:test';
import assert from 'node:assert/strict';
import {AutoFishing} from '../public/auto-fishing.mjs';
import {FishingEngine,tensionZone} from '../public/engine.mjs';
import {worldPosition} from '../public/world-state.mjs';
import {receiveWorldEffect} from '../public/world-sync.mjs';
import {drawPistol} from '../public/pistol-art.mjs';

test('auto angler completes actual tension gameplay, pauses, releases hazards and honours result choice',()=>{
 const e=new FishingEngine({random:()=>.99});e.sharedEnabled=true;e.sharedWorld=true;e.swimmers=[];e.junk=[];e.nextTreasureIn=9999;e.nextDragonIn=9999;
 const f={...e.spawn(0),kind:'fish',uid:'auto-fish',x:.5,y:.5,cooldown:0};e.fish=[f];e.claimFish=t=>{e.target=t;e.setState('bite');};
 const a=new AutoFishing(e);a.start();a.tick(1);assert.equal(e.state,'casting');
 for(let i=0;i<3000&&!['landing','result'].includes(e.state);i++){a.tick(.02);e.update(.02);}
 assert.equal(e.state,'landing');assert.equal(e.result.kind,'fish');assert.equal(e.result.index,0);assert(e.progress>=1);
 let closed=0;e.state='result';a.closeResults=false;a.tick(2,{resultReady:true,finishResult:()=>closed++});assert.equal(closed,0);
 a.closeResults=true;a.tick(2,{resultReady:true,finishResult:()=>{closed++;e.reset();}});assert.equal(closed,1);assert.equal(a.catches,1);
 e.target={kind:'swimmer',index:0,form:'gold'};e.state='bite';a.tick(.1);assert.equal(e.state,'escape');
 e.state='fight';e.holding=true;a.tick(.1,{connected:false});assert.equal(e.holding,false);assert.match(a.status,/同步/);a.stop();assert.equal(a.active,false);
});
test('auto angler selects high-value or mission fish, excluding claimed and airborne targets',()=>{
 const e=new FishingEngine({random:()=>.99});e.fish=[{...e.spawn(0),kind:'fish',uid:'a',x:.4,y:.5},{...e.spawn(11),kind:'fish',uid:'b',x:.7,y:.7},{...e.spawn(10),kind:'fish',uid:'c',x:.3,y:.7,owner:'someone'}];
 const a=new AutoFishing(e);a.mode='value';assert.equal(a.choose().uid,'b');a.mode='quest';assert.equal(a.choose(0).uid,'a');e.fish[0].flight={};assert.equal(a.choose(0).uid,'b');
});
test('shared swimmer poses agree across clients and blue travels four times as fast',()=>{
 const f={kind:'swimmer',form:'gold',born:1000,seed:733,start:.3,speed:.07,depth:.6};
 for(const t of [0,.1,.3,1,5,10]){assert.deepEqual(worldPosition(f,1000+t*4000),worldPosition({...f,form:'blue'},1000+t*1000));assert.deepEqual(worldPosition(f,1000+t*1000),worldPosition(structuredClone(f),1000+t*1000));}
 const m={kind:'visitor',index:0,dir:1,moorX:.73,born:1000};assert.equal(worldPosition(m,22000).phase,'leaving');
 const h={kind:'visitor',index:1,dir:1,born:1000};assert.equal(worldPosition(h,24999).phase,'waiting');assert.equal(worldPosition(h,25001).phase,'leaving');
});
test('remote attacks render once, release captured targets and never award observer Token',()=>{
 const e=new FishingEngine();e.state='fight';e.target={kind:'fish',uid:'victim'};let notices=0;const room={engine:e,cloud:{player:{id:'me',score:123}},effectsSeen:new Set(),notice(){notices++;}};
 const event={id:'cast',actorId:'other',actorName:'釣友',kind:'skill',time:10000,data:{skill:'ultimate',targets:[{uid:'victim',kind:'fish',index:0,x:.4,y:.5}],points:80,x:.6}};
 receiveWorldEffect(room,event,10500);assert.equal(e.state,'escape');assert.equal(e.skillEffects.length,1);assert.equal(e.skillEffects[0].recipient,'釣友');assert(e.skillVictims.has('victim'));assert.equal(room.cloud.player.score,123);
 receiveWorldEffect(room,event,11000);assert.equal(e.skillEffects.length,1);assert.equal(notices,1);
 receiveWorldEffect(room,{...event,id:'mine',actorId:'me'},11000);assert.equal(e.skillEffects.length,1);
});
test('black pistol artwork stays finite for both cinematic recoil and shop scales',()=>{
 let paths=0;const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{paths++;for(const v of args)if(typeof v==='number')assert(Number.isFinite(v));};}});
 for(const scale of [.2,1,1.7])for(const recoil of [0,4,12])drawPistol(c,50,40,scale,recoil);assert(paths>200);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {FishingEngine,applyCatchToRecord} from '../public/engine.mjs';
function make(){const e=new FishingEngine({random:()=>.8});e.nextSpecialIn=Infinity;e.nextMonsterIn=e.nextVisitorIn=e.nextSwimmerIn=e.nextTreasureIn=Infinity;e.fish=[];e.junk=[];return e;}
const step=(e,n)=>{for(let i=0;i<n*100;i++)e.update(.01);};
test('5% dragon roll every 20 active seconds, max one; pause preserves lifetime',()=>{
 for(const [roll,spawned]of [[.0499,true],[.05,false]]){const e=make();e.random=()=>roll;step(e,19.9);assert.equal(e.dragonBalls.length,0);step(e,.12);assert.equal(e.dragonBalls.length,spawned?1:0);}
 const e=make();e.random=()=>0;step(e,20.02);assert.equal(e.dragonBalls.length,1);const ball=e.dragonBalls[0];assert.equal(ball.index,0);const age=ball.age;e.paused=true;step(e,20);assert.equal(ball.age,age);e.paused=false;step(e,.2);assert(ball.age>age);assert(!e.stormTargets().some(t=>t.kind==='dragonball'));
});
test('ball can bite, reel and land without counting as fish',()=>{
 const e=make();e.random=()=>.01;e.nextDragonIn=0;e.update(.01);const b=e.dragonBalls[0];e.hook={x:b.x,y:b.y};e.state='sinking';e.update(.01);assert.equal(e.target,b);assert.equal(e.state,'bite');e.action();e.progress=.999;e.holding=true;e.update(.01);assert.equal(e.state,'landing');assert.equal(e.result.kind,'dragonball');step(e,1.7);assert.equal(e.state,'result');assert.equal(e.dragonBalls.length,0);
});
test('client scoring and unlock map match unique-star collection, duplicates and repeated sets',()=>{
 const r={score:0,total:0,fish:{},earned:0,caught:{},dragonMask:0,summons:0};
 for(let i=0;i<6;i++)applyCatchToRecord(r,{kind:'dragonball',index:i,points:0});applyCatchToRecord(r,{kind:'dragonball',index:0,points:0});assert.equal(r.dragonMask,63);assert.equal(r.score,0);
 const seventh={kind:'dragonball',index:6,points:0};applyCatchToRecord(r,seventh);assert.equal(seventh.summoned,true);assert.equal(r.score,100000);assert.equal(r.total,0);assert.equal(r.summons,1);assert.equal(r.dragonMask,0);assert.equal(Object.keys(r.caught).length,7);
 for(let i=0;i<7;i++)applyCatchToRecord(r,{kind:'dragonball',index:i,points:0});assert.equal(r.score,200000);assert.equal(r.summons,2);
 applyCatchToRecord(r,{kind:'fish',index:0,weight:.3,points:100,lightning:true});assert.equal(r.caught['fish:clownfish'],undefined);
 applyCatchToRecord(r,{kind:'fish',index:0,weight:.3,points:100});assert.equal(r.caught['fish:clownfish'],true);
});

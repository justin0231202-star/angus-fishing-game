import test from 'node:test';import assert from 'node:assert/strict';
import {FishingEngine,AKATSUKI_CHANCE,MONSTER_CHANCE,applyCatchToRecord} from '../public/engine.mjs';
function make(events=[]){const e=new FishingEngine({random:()=>.8,onEvent:v=>events.push(v)});e.nextSpecialIn=e.nextMonsterIn=e.nextVisitorIn=e.nextSwimmerIn=e.nextTreasureIn=e.nextDragonIn=Infinity;return e;}
const step=(e,n)=>{for(let i=0;i<Math.round(n*100);i++)e.update(.01);};
test('independent 5% character rolls and retired roaming monster; simultaneous hits queue',()=>{
 assert.equal(AKATSUKI_CHANCE,.05);assert.equal(MONSTER_CHANCE,0);
 for(const [rolls,queue] of [[[.0499,.9],['jiarong']],[[.9,.0499],['morris']],[[.05,.05],[]],[[0,0],['jiarong','morris']]]){const e=make();e.random=()=>rolls.shift();e.rollSpecials();assert.deepEqual(e.specialQueue,queue);}
 const e=make();e.random=()=>0;e.nextSpecialIn=20;step(e,19.9);assert.equal(e.special,null);step(e,.12);assert.equal(e.special.type,'jiarong');assert.deepEqual(e.specialQueue,['morris']);step(e,5.1);assert.equal(e.special.type,'morris');
});
test('each actor casts exactly once, removes all living, preserves items and awards no score',()=>{
 for(const type of ['jiarong','morris']){
 const events=[],e=make(events),record={score:600,total:0,fish:{},caught:{}};e.onEvent=v=>{events.push(v);if(v.type==='caught')applyCatchToRecord(record,v.result);};
 e.swimmers=[e.spawnSwimmer(0),e.spawnSwimmer(1)];e.swimmers[1].form='ultra';e.spawnBoatVisitor('morris');e.spawnBoatVisitor('hamilton');e.morris.netAge=-1;e.morris.age=-50;e.morris.x=-2;e.hamilton.x=-2;e.hamilton.dir=1;
 const junk=e.junk,treasure=e.spawnTreasure();e.treasures=[treasure];e.dragonBalls=[{kind:'dragonball',index:0,x:.3,y:.7,depth:.7,age:0,ttl:40,cooldown:0,phase:0}];
 e.state='fight';e.target=e.fish[0];e.fightDepth=.6;e.tension=.3;e.progress=.1;const player=e.boat;
 e.spawnSpecial(type);step(e,1.7);assert.equal(e.special.cast,false);step(e,.12);assert.equal(e.special.cast,true);assert.equal(e.fish.length,0);assert.equal(e.swimmers.length,0);assert.equal(e.morris,null);assert.equal(e.hamilton,null);assert.equal(e.target,null);assert.equal(e.state,'escape');assert.equal(e.boat,player);assert.equal(e.junk,junk);assert.equal(e.treasures[0],treasure);assert.equal(e.dragonBalls.length,1);assert.equal(e.castSpecial(),false);
 const before=structuredClone(record);step(e,3.3);assert.equal(e.special,null);assert.equal(events.filter(v=>v.type==='special-cast').length,1);assert.deepEqual(record,before);assert(e.fish.length>0);assert.equal(e.activateStorm([]),true);
 }
});
test('pause stops skill, landing catches remain safe, thunder and special do not overlap',()=>{
 const e=make();e.spawnSpecial('morris');step(e,1);const age=e.special.age;e.paused=true;step(e,30);assert.equal(e.special.age,age);assert.equal(e.activateStorm([]),false);e.paused=false;
 e.state='landing';e.target=e.fish[0];e.result={kind:'fish',index:e.target.index,weight:e.target.weight,points:80};e.stateTime=0;step(e,.9);assert.equal(e.special.cast,false);assert(e.target);step(e,.8);assert.equal(e.state,'result');assert.equal(e.special.cast,false);e.reset();e.update(.01);assert(e.special.cast);
 const storm=make();storm.activateStorm([]);assert.equal(storm.spawnSpecial('jiarong'),false);
});
test('failed thunder keeps living targets, stuns only player and ends after 10 seconds',()=>{
 const e=make(),ids=e.fish.map(f=>f.uid),boat=e.boat.x;e.activateStorm(e.stormTargets(),{failed:true});assert(e.isStunned());assert.deepEqual(e.fish.map(f=>f.uid),ids);assert.equal(e.struck.length,0);assert.equal(e.cast(),false);e.keys.add('KeyD');step(e,1);assert.equal(e.boat.x,boat);
 e.paused=true;const elapsed=e.stormElapsed;step(e,10);assert.equal(e.stormElapsed,elapsed);e.paused=false;step(e,1.9);assert.equal(e.isStunned(),false);assert(e.cast());step(e,7.2);assert.equal(e.stormTime,0);
});

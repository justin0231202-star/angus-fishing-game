import test from 'node:test';
import assert from 'node:assert/strict';
import {FishingEngine,MORRIS_CHANCE,HAMILTON_CHANCE,BOAT_VISITOR_INTERVAL,applyCatchToRecord} from '../public/engine.mjs';
const seed=n=>()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
function game(onEvent=()=>{}){const e=new FishingEngine({random:seed(26),onEvent});e.nextSwimmerIn=Infinity;e.nextTreasureIn=Infinity;e.nextVisitorIn=Infinity;e.nextSpecialIn=Infinity;e.nextMonsterIn=Infinity;e.junk=[];return e;}
function step(e,seconds){for(let n=0;n<Math.round(seconds*100);n++)e.update(.01);}

test('independent 20% / 10% rolls and one opportunity every 20 active seconds',()=>{
  assert.equal(MORRIS_CHANCE,.2);assert.equal(HAMILTON_CHANCE,.1);assert.equal(BOAT_VISITOR_INTERVAL,20);
  for(const [roll,morris,hamilton] of [[0,true,true],[.09999,true,true],[.1,true,false],[.19999,true,false],[.2,false,false]]){
    const e=game();e.random=()=>roll;e.rollBoatVisitors();assert.equal(!!e.morris,morris);assert.equal(!!e.hamilton,hamilton);
  }
  const e=game();e.random=seed(831);let m=0,h=0;
  for(let i=0;i<20000;i++){e.morris=e.hamilton=null;e.rollBoatVisitors();m+=!!e.morris;h+=!!e.hamilton;}
  assert(m>3700&&m<4300);assert(h>1800&&h<2200);
  const timed=game();timed.random=()=>.8;timed.nextVisitorIn=20;let rolls=0;timed.rollBoatVisitors=()=>rolls++;
  step(timed,19.99);assert.equal(rolls,0);step(timed,.02);assert.equal(rolls,1);timed.paused=true;step(timed,60);assert.equal(rolls,1);timed.paused=false;step(timed,20);assert.equal(rolls,2);
});

test('Morris nets every underwater species, leaves at 20 seconds and fish return; zero score events',()=>{
  const events=[],record={score:800,total:2,fish:{},treasures:1,realm:'hell'},before=structuredClone(record);
  const e=game(event=>{events.push(event);if(event.type==='caught')applyCatchToRecord(record,event.result);});e.setRealm('hell');
  e.fish=Array.from({length:18},(_,i)=>({...e.spawn(i),speed:0,x:.2+i*.03,y:.65}));
  const swimmer=e.spawnSwimmer(0),junk=e.spawnJunk(),treasure=e.spawnTreasure();
  e.swimmers=[swimmer];e.junk=[junk];e.treasures=[treasure];
  e.spawnBoatVisitor('morris');step(e,4.1);assert.equal(e.fish.length,0);assert.equal(e.morris.captured.length,18);
  assert(e.swimmers.includes(swimmer));assert.equal(e.junk.length,0);assert(e.treasures.includes(treasure));
  step(e,15.8);assert.notEqual(e.morris.phase,'leaving');step(e,.2);assert.equal(e.morris.phase,'leaving');
  step(e,7);assert.equal(e.morris,null);assert.equal(e.fish.length,12);assert.deepEqual(record,before);
  assert.equal(events.filter(v=>v.type==='visitor-leave'&&v.name==='morris').length,1);
  assert(!events.some(v=>v.type==='land'||v.type==='caught'));
});

test('net cancels a hooked fish safely, preserves landed catches and airborne fish',()=>{
  for(const state of ['bite','fight','landing']){
    const e=game(),f=e.fish[0];f.y=.5;e.target=f;e.hook={x:f.x,y:.5};e.state=state;e.holding=true;
    if(state==='landing')e.result={kind:'fish',index:f.index,weight:f.weight,points:80};
    const airborne=e.fish[1];airborne.y=.2;airborne.flight={time:.2};e.spawnBoatVisitor('morris');e.morrisSweep(e.morris);
    assert(e.fish.includes(airborne));
    if(state==='landing'){assert.equal(e.target,f);assert(e.fish.includes(f));assert.equal(e.state,'landing');}
    else{assert.equal(e.target,null);assert.equal(e.state,'escape');assert.equal(e.holding,false);assert(!e.fish.includes(f));e.update(.01);}
  }
});

test('Hamilton pushes to either edge despite opposite input; leaves 20 seconds AFTER impact',()=>{
  for(const dir of [-1,1])for(const realm of ['sunny','hell']){
    const events=[],e=game(event=>events.push(event));e.setRealm(realm);e.boat.x=.48;e.cast(.5);e.nextVisitorIn=Infinity;
    e.random=()=>dir===1?0:.99;e.spawnBoatVisitor('hamilton');const h=e.hamilton;
    // Keep the hook in active casting/sinking states while the ram approaches.
    e.fish=[];e.keys.add(dir===1?'KeyA':'KeyD');
    for(let i=0;i<600&&h.hitAt===null;i++)e.update(.01);
    assert(h.hitAt!==null);assert(h.hitAt>0);const hookBefore=e.hook.x,boatBefore=e.boat.x;
    for(let i=0;i<300&&h.phase==='pushing';i++)e.update(.01);
    assert.equal(h.phase,'waiting');assert(Math.abs(e.boat.x-(dir===1?.83:.13))<1e-6);
    assert.equal(e.state,'escape');assert.equal(e.hook.x,hookBefore);
    assert.equal(events.filter(v=>v.type==='visitor-collision').length,1);
    e.keys.clear();const elapsed=h.age-h.hitAt;step(e,19.8-elapsed);assert.notEqual(h.phase,'leaving');
    e.paused=true;const paused=JSON.stringify({h,boat:e.boat,time:e.time});step(e,40);assert.equal(JSON.stringify({h,boat:e.boat,time:e.time}),paused);
    e.paused=false;step(e,.25);assert.equal(h.phase,'leaving');step(e,3);assert.equal(e.hamilton,null);
    assert(!events.some(v=>v.type==='land'||v.type==='caught'));
  }
});

test('visitors coexist and do not duplicate while present',()=>{
  const e=game();e.random=()=>0;e.rollBoatVisitors();const m=e.morris,h=e.hamilton;
  e.rollBoatVisitors();assert.equal(e.morris,m);assert.equal(e.hamilton,h);step(e,4.1);assert.equal(e.fish.length,0);assert(h.hitAt!==null);
});

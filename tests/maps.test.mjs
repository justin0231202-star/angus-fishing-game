import test from 'node:test';
import assert from 'node:assert/strict';
import {FishingEngine,TRAVEL_SCENES,applyCatchToRecord,collectionKey} from '../public/engine.mjs';
test('map appears at 5% per cast only and never expires or changes scene by time',()=>{
 const e=new FishingEngine({random:()=>.5});e.random=()=>.05;e.cast();assert.equal(e.maps.length,0);
 e.reset();e.random=()=>.049;e.cast();assert.equal(e.maps.length,1);assert.equal(e.realm,'sunny');
 const m=e.maps[0];for(let i=0;i<100;i++)e.updateMaps(1);assert.equal(e.maps[0],m);assert.equal(e.realm,'sunny');
 e.reset();e.cast();assert.equal(e.maps.length,1);
});
test('only landing map selects a different scene and unlocks map without score or fish counts',()=>{
 const e=new FishingEngine({random:()=>.5});e.random=()=>0;e.cast();const m=e.maps[0];e.target=m;e.state='fight';e.progress=1;e.holding=true;e.fightDepth=.7;m.phase=0;
 e.update(.01);assert.equal(e.state,'landing');assert.equal(e.realm,'sunny');assert.equal(e.result.kind,'map');assert.notEqual(TRAVEL_SCENES[e.result.index].id,'sunny');
 e.stateTime=2;e.update(.01);assert.equal(e.state,'result');assert.equal(e.maps.length,0);assert.equal(e.realm,TRAVEL_SCENES[e.result.index].id);
 const r={score:123,total:2,earned:50,fish:{},caught:{}};applyCatchToRecord(r,e.result);assert.equal(r.score,123);assert.equal(r.total,2);assert.equal(r.earned,50);assert.equal(r.caught.map,true);assert.equal(collectionKey(e.result),'map');
 for(let i=0;i<100;i++)e.update(.05);assert.equal(e.realm,r.realm);
});

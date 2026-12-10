import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FishingEngine,SPECIES,TRAVEL_SCENES,habitatFish,habitatKing,fishAllowedInRealm,pickHabitatFish,catchPoints,tensionZone} from '../public/engine.mjs';
import {botPose,botRealm,botSeed} from '../public/offline-bots.mjs';
import {BOSSES} from '../public/dungeon.mjs';

test('13 habitats have mutually exclusive species, 18 original plus 36 endemic plus 12 kings; five bosses stay separate',()=>{
 assert.equal(TRAVEL_SCENES.length,13);assert.equal(habitatFish('sunny').length,18);assert.equal(habitatKing('sunny'),-1);
 const seen=new Set(habitatFish('sunny'));
 for(const {id} of TRAVEL_SCENES.filter(s=>s.id!=='sunny')){
  const pool=habitatFish(id);assert.equal(pool.length,3);const king=habitatKing(id);assert(king>18);assert.equal(tensionZone({kind:'fish',index:king}).width,.18);
  for(const index of [...pool,king]){assert(!seen.has(index));seen.add(index);assert(fishAllowedInRealm(index,id));assert(!fishAllowedInRealm(index,'sunny'));assert(fs.statSync(new URL(`../public/assets/habitats/${SPECIES[index].id}.webp`,import.meta.url)).size>1000);}
  assert.deepEqual([.0,.54999,.55,.84999,.85,.9999].map(r=>pickHabitatFish(id,()=>r)),[pool[0],pool[0],pool[1],pool[1],pool[2],pool[2]]);
  for(let i=0;i<100;i++)assert(pool.includes(pickHabitatFish(id,()=>i/100)));
 }
 assert.equal(seen.size,66);assert(!seen.has(18));assert.equal(BOSSES.length,5);
 for(const b of BOSSES)assert(!SPECIES.some(s=>s.name===b.name));
});
test('switching maps replaces the population, interrupts active fishing and does not repopulate foreign junk',()=>{
 const e=new FishingEngine({random:()=>.5});const ids=e.fish.map(f=>f.uid);e.target=e.fish[0];e.state='fight';e.setRealm('moon');
 assert.equal(e.state,'escape');assert.equal(e.target,null);assert.equal(e.fish.length,12);assert(e.fish.every(f=>SPECIES[f.index].habitat==='moon'&&!ids.includes(f.uid)));
 assert.equal(e.junk.length,0);e.random=()=>0;e.rollMap();assert.equal(e.maps.length,0);
 e.activateBomb([]);e.updateSea(4);assert.equal(e.junk.length,0);
 e.setRealm('sunny');assert.equal(e.fish.length,14);assert(e.fish.every(f=>f.index<18));assert.equal(e.junk.length,3);
});
test('retired encounter never returns; king spawn is 2%, once per habitat, and hooked king survives its timer',()=>{
 for(const realm of TRAVEL_SCENES){const e=new FishingEngine({random:()=>0});e.setRealm(realm.id);e.nextMonsterIn=0;e.updateWeather(1);assert.equal(e.monster,null);assert.equal(e.spawnMonster(),false);}
 for(const [roll,expected] of [[.019999,true],[.02,false]]){
  const e=new FishingEngine({random:()=>.5});e.setRealm('moon');e.random=()=>roll;e.nextKingIn=0;e.updateHabitat(.01);assert.equal(e.fish.some(f=>SPECIES[f.index].king),expected);
 }
 const e=new FishingEngine({random:()=>.5});e.setRealm('moon');e.random=()=>0;e.nextKingIn=0;e.updateHabitat(.01);const k=e.fish.find(f=>SPECIES[f.index].king);
 e.nextKingIn=0;e.updateHabitat(.01);assert.equal(e.fish.filter(f=>SPECIES[f.index].king).length,1);
 e.target=k;e.time=40;e.updateHabitat(.01);assert(e.fish.includes(k));e.target=null;e.updateHabitat(.01);assert(!e.fish.includes(k));
 assert.equal(catchPoints(k),15000);assert.equal(catchPoints({...k,weight:60}),15000);
});
test('offline bot landing images belong to their assigned maps, never a king or legacy creature',()=>{
 for(let i=0;i<200;i++){const id='ecology-bot-'+i,pose=botPose(botSeed(id),Date.now());assert(fishAllowedInRealm(pose.fishIndex,botRealm(id)));assert(!SPECIES[pose.fishIndex].king);}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture,InputError,id} from './profession-fixture.mjs';
import {useTravelMap} from '../lib/map-travel.mjs';
import {FishingEngine,SPECIES,TRAVEL_SCENES,habitatFish,habitatKing,fishAllowedInRealm,pickHabitatFish} from '../public/engine.mjs';
import {hostileSpecies} from '../public/player-combat.mjs';
import {petDefinition,publicPet} from '../public/pet-rules.mjs';
import {signatures} from '../public/pet-signatures.mjs';
import {captureApi} from '../lib/capture-api.mjs';
import {deadBranchApi} from '../lib/dead-branch.mjs';

test('new habitat appends identities without changing saved map or species indexes',()=>{
 assert.deepEqual(TRAVEL_SCENES.slice(0,12).map(s=>s.id),['mtk','konoha','moon','hawaii','bathhouse','wafer','hotpot','cat','underworld','toilet','hell','sunny']);
 assert.equal(TRAVEL_SCENES[12].id,'mist-bay');
 assert.equal(SPECIES[18].id,'leviathan');assert.equal(SPECIES[62].id,'golden-drain-eel');
 assert.deepEqual(habitatFish('mist-bay'),[63,64,65]);assert.equal(habitatKing('mist-bay'),66);
 const e=new FishingEngine({random:()=>.5});e.setRealm('mist-bay');
 assert.equal(e.realm,'mist-bay');assert.equal(e.fish.length,12);
 assert(e.fish.every(f=>fishAllowedInRealm(f.index,'mist-bay')));
 assert.deepEqual([0,.54999,.55,.84999,.85,.99999].map(n=>pickHabitatFish('mist-bay',()=>n)),[63,63,64,64,65,65]);
 assert.deepEqual(hostileSpecies('mist-bay'),[64,65]);
});

test('direct travel consumes one map and survives concurrent retry after arrival',async t=>{
 const f=fixture(t),p=f.player();f.sql.prepare('UPDATE players SET maps=2 WHERE id=?').run(p.id);
 const input={id:id(),destination:'mist-bay'},run=()=>useTravelMap({database:f.database,player:f.get(p),input,InputError});
 assert.deepEqual(await Promise.all([run(),run()]),['mist-bay','mist-bay']);
 assert.equal(f.get(p).realm,'mist-bay');assert.equal(f.get(p).maps,1);
 await run();assert.equal(f.get(p).maps,1);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM map_uses').get().n,1);
});

test('empty stock, invalid routes and a trip to the current map consume nothing',async t=>{
 const f=fixture(t),p=f.player();
 const run=destination=>useTravelMap({database:f.database,player:f.get(p),input:{id:id(),destination},InputError});
 await assert.rejects(run('mist-bay'));assert.equal(f.get(p).realm,'sunny');
 f.sql.prepare('UPDATE players SET maps=2 WHERE id=?').run(p.id);
 await assert.rejects(run('made-up'));await assert.rejects(run('moon'));assert.equal(f.get(p).maps,2);
 f.realm(p,'mist-bay');await assert.rejects(run('mist-bay'));assert.equal(f.get(p).maps,2);
});

test('random maps include mist bay and can take players back out',async t=>{
 const f=fixture(t),p=f.player();f.sql.prepare('UPDATE players SET maps=2 WHERE id=?').run(p.id);
 const run=random=>useTravelMap({database:f.database,player:f.get(p),input:{id:id()},InputError,random});
 assert.equal(await run(()=>.99999),'mist-bay');assert.equal(await run(()=>.99999),'sunny');assert.equal(f.get(p).maps,0);
});

test('all new creatures capture into level-one pets with individual skills and bounded shared health',async t=>{
 const f=fixture(t);
 for(const index of [63,64,65,66]){
  const p=f.player(),uid=id(),now=Date.now();f.realm(p,'mist-bay');
  f.sql.prepare('UPDATE players SET ball_basic=1 WHERE id=?').run(p.id);
  const target={kind:'fish',index,uid,born:now,start:.5,speed:0,depth:.6,phase:0,weight:1};
  f.sql.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('mist-bay',?,?,?)").run(index,uid,JSON.stringify(target));
  const input={id:id(),uid,client:p.client,ballId:'capture-basic'};
  const call=()=>captureApi({database:f.database,player:f.get(p),input,publicPlayer:p=>p,InputError,random:()=>0});
  assert.equal((await call()).capture.success,true);await call();assert.equal(f.get(p).ball_basic,0);
  const row=f.sql.prepare('SELECT * FROM pet_companions WHERE player_id=?').get(p.id),pet=publicPet(row);
  assert.equal(pet.level,1);assert.equal(pet.stage,0);assert.equal(pet.hp,pet.maxHp);
  const def=petDefinition(target);assert(signatures.has(def.skill));assert.equal(pet.name,SPECIES[index].name);
  assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures WHERE player_id=?').get(p.id).count,1);
 }
});

test('mist bay branch summons are local, persistent, health-bearing and capped at twenty',async t=>{
 const f=fixture(t),p=f.player();f.realm(p,'mist-bay');f.sql.prepare('UPDATE players SET dead_branches=21 WHERE id=?').run(p.id);
 const run=()=>deadBranchApi({database:f.database,player:f.get(p),input:{id:id(),client:p.client},publicPlayer:p=>p,InputError});
 for(let n=0;n<20;n++){const r=await run();assert(hostileSpecies('mist-bay').includes(r.summon.index));}
 await assert.rejects(run());assert.equal(f.get(p).dead_branches,1);
 const rows=f.sql.prepare("SELECT data FROM room_fish WHERE realm='mist-bay'").all();assert.equal(rows.length,20);
 for(const row of rows){const x=JSON.parse(row.data);assert.equal(x.summoned,true);assert.equal(x.expires,undefined);assert.equal(x.hp,x.maxHp);assert(x.maxHp>0);}
});

test('background and normal/hostile art are shipped for the complete habitat',()=>{
 assert(fs.statSync('public/assets/scene-mist-bay.jpg').size>1000);
 for(const index of [63,64,65,66])assert(fs.statSync(`public/assets/habitats/${SPECIES[index].id}.webp`).size>1000);
 for(const index of hostileSpecies('mist-bay'))assert(fs.statSync(`public/assets/hostiles/${SPECIES[index].id}.webp`).size>1000);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {appearanceUnlocked} from '../public/pet-appearance.mjs';
import {readPets} from '../lib/pets-api.mjs';
import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';
test('only GM sees every appearance; species history does not unlock an unevolved individual',()=>{
 for(let stage=1;stage<=3;stage++){
  assert.equal(appearanceUnlocked(stage,{isGm:true}),true);
  assert.equal(appearanceUnlocked(stage,{petStage:0,historyStage:3,catalog:false}),false);
  assert.equal(appearanceUnlocked(stage,{petStage:0,historyStage:3,catalog:true}),true);
  assert.equal(appearanceUnlocked(stage,{petStage:0,historyStage:0,catalog:true,xp:999999}),false);
 }
});
test('consumed evolved pets retain their owner’s species unlock after reload',async()=>{
 const sql=new DatabaseSync(':memory:');try{
  for(const n of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+n,'utf8'));
  sql.prepare("INSERT INTO players(id,session_hash,name,created_at,updated_at) VALUES('p','s','name',1,1)").run();
  sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,created_at,consumed_at) VALUES('p','old','fish:clownfish',?,1,100000,2,1,2)").run(JSON.stringify({kind:'fish',index:0}));
  const db={prepare:text=>({bind:(...args)=>({all:async()=>({results:sql.prepare(text).all(...args)}),first:async()=>sql.prepare(text).get(...args)})})};
  const r=await readPets(db,'p');assert.equal(r.pets.length,0);assert.equal(r.unlocks['fish:clownfish'],2);assert.equal((await readPets(db,'other')).unlocks['fish:clownfish'],undefined);
 }finally{sql.close();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {petsApi,ensurePetCollection,roomPets} from '../lib/pets-api.mjs';
import {FUSION_RECIPES,fusionRecipeForKeys} from '../public/fusion-data.mjs';
import {SPECIES,TRAVEL_SCENES,habitatFish,fishAllowedInRealm} from '../public/engine.mjs';
import {petRequiredXp,petDefinition,publicPet} from '../public/pet-rules.mjs';
import {captureKey,capturable} from '../public/capture-rules.mjs';
import {signatures} from '../public/pet-signatures.mjs';
function setup(t){
 const f=fixture(t),p=f.player(),getPet=pid=>f.sql.prepare('SELECT * FROM pet_companions WHERE id=?').get(pid);
 const add=(speciesId,level=20,owner=p)=>{const pet=id(),target={kind:'fish',index:SPECIES.findIndex(s=>s.id===speciesId)},key=captureKey(target),ordinal=f.sql.prepare('SELECT COALESCE(MAX(ordinal),0)+1 AS n FROM pet_companions WHERE player_id=? AND target_key=?').get(owner.id,key).n;
  f.sql.prepare('INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,loyalty,created_at) VALUES(?,?,?,?,?,?,87,0)').run(owner.id,pet,key,JSON.stringify(target),ordinal,petRequiredXp(level));
  f.sql.prepare("INSERT INTO aquarium_captures VALUES(?,?,?,1,'sunny',0,0) ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1").run(owner.id,key,JSON.stringify(target));return pet;};
 const call=(input,rng=()=>0,owner=p)=>petsApi({database:f.database,player:f.get(owner),publicPlayer:r=>r,InputError,input,rng,now:f.now()});
 const input=materialIds=>({id:id(),action:'fuse',materialIds});
 return {...f,p,add,call,input,getPet};
}
test('all ten recipes are unique, obtainable, non-spawning and have unique rendered skills',()=>{
 assert.equal(FUSION_RECIPES.length,10);const seen=new Set();
 for(const r of FUSION_RECIPES){const target={kind:'fish',index:SPECIES.findIndex(s=>s.id===r.speciesId)},keys=r.parents.map(id=>'fish:'+id);
  assert(!seen.has(keys.sort().join()));seen.add(keys.join());assert.equal(fusionRecipeForKeys(keys).id,r.id);assert.equal(fusionRecipeForKeys([...keys].reverse()).id,r.id);
  for(const parent of r.parents)assert(SPECIES.some(s=>s.id===parent&&!s.fusion&&!s.retired&&TRAVEL_SCENES.some(m=>m.id===s.habitat)));
  assert(petDefinition(target));assert(signatures.has(r.skill));assert(capturable(target));
  for(const m of [...TRAVEL_SCENES,{id:'fusion'}]){assert(!habitatFish(m.id).includes(target.index));assert(!fishAllowedInRealm(target.index,m.id));}
 }
});
test('success consumes both, recalls equipped material, preserves tombstones and unlocks, creates average-level healthy pet once',async t=>{
 const f=setup(t),a=f.add('clownfish',20),b=f.add('sea-turtle',51);f.sql.prepare('UPDATE pet_companions SET stage=2,zombie=1,wounds=10 WHERE id=?').run(b);
 await f.call({action:'equip',petId:a,id:id()});const input=f.input([b,a]),result=await f.call(input);assert(result.event.success);
 const child=result.pets[0];assert.equal(result.pets.length,1);assert.equal(child.level,35);assert.equal(child.stage,0);assert.equal(child.loyalty,50);assert.equal(child.hp,child.maxHp);assert.equal(child.zombie,false);assert.equal(result.equipped,null);assert.equal(result.unlocks['fish:sea-turtle'],2);
 assert(f.getPet(a).consumed_at);assert(f.getPet(b).consumed_at);assert.equal(f.sql.prepare('SELECT SUM(count) AS n FROM aquarium_captures').get().n,1);
 assert.equal(f.get(f.p).score,1000000);assert.equal(JSON.parse(f.get(f.p).caught)[child.key],true);
 const replay=await f.call(input,()=>{throw Error('must not reroll');});assert.deepEqual(replay.event,result.event);
 await ensurePetCollection(f.database,f.p.id);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions').get().n,3);
 await assert.rejects(f.call(f.input([a,b])),e=>e.status===409);
 await f.call({id:id(),action:'equip',petId:child.id});const visible=await roomPets(f.database,'sunny',f.p.id,f.now());assert.equal(visible[0].name,'珊瑚甲魚');assert.equal(visible[0].hp,child.hp);
});
test('failure consumes both permanently, no reward; boundary 0.6 fails and retry cannot turn it into success',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),input=f.input([a,b]);const result=await f.call(input,()=>.6);assert.equal(result.event.success,false);assert.equal(result.pets.length,0);
 assert.equal((await f.call(input,()=>0)).event.success,false);await ensurePetCollection(f.database,f.p.id);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions WHERE consumed_at=0').get().n,0);
 assert.equal(f.sql.prepare('SELECT SUM(count) AS n FROM aquarium_captures').get().n,0);assert.equal(f.get(f.p).score,1000000);
});
test('simultaneous duplicate requests persist one roll, one child, one consumption',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),input=f.input([a,b]);let n=0;
 const results=await Promise.all([f.call(input,()=>n++?1:0),f.call(input,()=>n++?1:0)]);assert.deepEqual(results[0].event,results[1].event);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_events').get().n,1);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions WHERE consumed_at=0').get().n,1);
});
test('racing different requests using a shared material cannot both consume it',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),c=f.add('sea-turtle');const results=await Promise.allSettled([f.call(f.input([a,b])),f.call(f.input([a,c]))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions WHERE consumed_at=0').get().n,2);
});
test('invalid material selections, ownership, death and level cannot consume pets',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),other=f.player(),foreign=f.add('sea-turtle',20,other),low=f.add('sea-turtle',19),wrong=f.add('sardine');
 for(const ids of [[a],[a,a],[a,foreign],[a,low],['missing',b]])await assert.rejects(f.call(f.input(ids)),e=>[400,409].includes(e.status));
 f.sql.prepare('UPDATE pet_companions SET dead=1 WHERE id=?').run(b);await assert.rejects(f.call(f.input([a,b])),e=>e.status===409);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_events').get().n,0);assert.equal(f.getPet(a).consumed_at,0);
});
test('existing transaction cannot be reused for different materials or another action',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),c=f.add('clownfish'),d=f.add('sea-turtle'),input=f.input([a,b]);await f.call(input);
 await assert.rejects(f.call({...input,materialIds:[c,d]}),e=>e.status===409);await assert.rejects(f.call({...input,action:'recall'}),e=>e.status===409);assert.equal(f.getPet(c).consumed_at,0);
 const otherId=id();await f.call({id:otherId,action:'recall'});await assert.rejects(f.call({...f.input([c,d]),id:otherId}),e=>e.status===409);
});
test('stale material changes between read and commit roll back without consuming either',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle'),batch=f.database.batch;
 f.database.batch=async statements=>{f.sql.prepare('UPDATE pet_companions SET dead=1 WHERE id=?').run(b);return batch(statements);};
 await assert.rejects(f.call(f.input([a,b])),e=>e.status===409);assert.equal(f.getPet(a).consumed_at,0);assert.equal(f.getPet(b).consumed_at,0);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_events').get().n,0);
});
test('missing aquarium stock cannot manufacture a fusion and database errors roll back all writes',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sea-turtle');f.sql.prepare("UPDATE aquarium_captures SET count=0 WHERE target_key='fish:sea-turtle'").run();await assert.rejects(f.call(f.input([a,b])),e=>e.status===409);assert.equal(f.getPet(a).consumed_at,0);
 f.sql.prepare("UPDATE aquarium_captures SET count=1 WHERE target_key='fish:sea-turtle'").run();f.sql.exec("CREATE TRIGGER fail_fusion BEFORE INSERT ON pet_companions WHEN NEW.id LIKE 'fusion:%' BEGIN SELECT RAISE(ABORT,'injected');END;");await assert.rejects(f.call(f.input([a,b])),/injected/);assert.equal(f.getPet(a).consumed_at,0);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_events').get().n,0);assert.equal(f.sql.prepare('SELECT SUM(count) AS n FROM aquarium_captures').get().n,2);
});
test('all recipes produce valid full-health identities and may be released with level retained',async t=>{
 const f=setup(t);for(const recipe of FUSION_RECIPES){const ids=recipe.parents.map(s=>f.add(s,100));const result=await f.call(f.input(ids),()=>.59999),child=result.pets.find(p=>p.id===result.event.petId);assert.equal(child.level,100);assert.equal(child.maxHp,600);assert.equal(child.name,recipe.name);assert.equal(publicPet(f.getPet(child.id)).key,child.key);
  const released=await f.call({action:'release',petId:child.id,id:id()});assert(released.event.released);const entity=JSON.parse(f.sql.prepare('SELECT data FROM room_fish WHERE uid=?').get(released.event.uid).data);assert(capturable(entity));assert.equal(entity.pet.level,100);assert.equal(entity.pet.name,recipe.name);
 }
});
test('free hybrids support mixed species, stable evolution identity, inherited stats and same-species stock checks',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sardine'),c=f.add('clownfish'),d=f.add('sardine');
 const first=await f.call(f.input([a,b])),second=await f.call(f.input([c,d]));const child=first.pets.find(p=>p.id===first.event.petId),other=second.pets.find(p=>p.id===second.event.petId);
 assert(child.target.hybrid);assert.equal(child.key,other.key);assert.equal(petDefinition(child.target).mode,petDefinition({kind:'fish',index:0}).mode);assert.equal(child.target.hybrid.parents.length,2);
 const evolved=await f.call({id:id(),action:'evolve',petId:child.id,stage:1,materialIds:[other.id]});assert.equal(evolved.pets.find(p=>p.id===child.id).stage,1);
 const e=f.add('sardine'),g=f.add('sardine');f.sql.prepare("UPDATE aquarium_captures SET count=1 WHERE target_key='fish:sardine'").run();await assert.rejects(f.call(f.input([e,g])),e=>e.status===409);assert.equal(f.getPet(e).consumed_at,0);
});
test('people and previously fused individuals can be combined without recursive metadata growth',async t=>{
 const f=setup(t),a=f.add('clownfish'),b=f.add('sardine');f.sql.prepare('UPDATE pet_companions SET target_key=?,target=? WHERE id=?').run('swimmer:0:gold',JSON.stringify({kind:'swimmer',index:0,form:'gold'}),a);f.sql.prepare("UPDATE aquarium_captures SET target_key=?,target=? WHERE target_key='fish:clownfish'").run('swimmer:0:gold',JSON.stringify({kind:'swimmer',index:0,form:'gold'}));
 const first=await f.call(f.input([a,b])),child=first.pets[0];assert.equal(child.target.kind,'swimmer');assert(petDefinition(child.target).skill.includes('超賽'));
 const c=f.add('sardine');const second=await f.call(f.input([child.id,c]));assert(second.event.target.hybrid.parents.every(p=>!p.hybrid));
});

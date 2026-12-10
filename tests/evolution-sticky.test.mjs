import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {petsApi,ensurePetCollection,readPets} from '../lib/pets-api.mjs';
import {aquariumApi,captureApi} from '../lib/capture-api.mjs';
import {stickyApi} from '../lib/sticky-api.mjs';
import {petRequiredXp} from '../public/pet-rules.mjs';
import {RoomClock} from '../public/room-clock.mjs';
import {JOURNEY_COSTUMES,drawJourneyCostume,drawJourneyPortrait} from '../public/journey-costumes.mjs';
import {drawAvatar} from '../public/wardrobe.mjs';
import {shopItem} from '../public/catalog.mjs';
import {purchaseSupply} from '../lib/commerce-api.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function fixture(t){const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());for(const n of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+n,'utf8'));
 class Stmt{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Stmt(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async all(){return {results:sql.prepare(this.text).all(...this.args)};}async run(){return sql.prepare(this.text).run(...this.args);}}
 const database={prepare:s=>new Stmt(s),async batch(statements){sql.exec('BEGIN');try{const r=statements.map(s=>sql.prepare(s.text).run(...s.args));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};const now=Date.now();
 const player=(name='測試釣友',realm='sunny')=>{const p={id:id(),client:id()};sql.prepare('INSERT INTO players(id,session_hash,name,realm,score,sticky_hands,ball_basic,created_at,updated_at) VALUES(?,?,?,?,200000,3,5,?,?)').run(p.id,id(),name,realm,now,now);return p;};
 const row=p=>sql.prepare('SELECT * FROM players WHERE id=?').get(p.id),publicPlayer=p=>({id:p.id,name:p.name,realm:p.realm,score:p.score,stickyHands:p.sticky_hands});
 const ctx=p=>({database,player:row(p),publicPlayer,InputError,now});
 const specimen=(p,ordinal,{index=0,xp=0,stage=0}={})=>{const pet=id(),key=index?'fish:sardine':'fish:clownfish',target=JSON.stringify({kind:'fish',index});sql.prepare('INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,created_at) VALUES(?,?,?,?,?,?,?,?)').run(p.id,pet,key,target,ordinal,xp,stage,now);sql.prepare("INSERT INTO aquarium_captures VALUES(?,?,?,1,'sunny',?,?) ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1").run(p.id,key,target,now,now);return pet;};
 const evolve=(p,petId,stage,materialIds,event=id())=>petsApi({...ctx(p),input:{id:event,action:'evolve',petId,stage,materialIds}});
 const sticky=(p,target,event=id())=>stickyApi({...ctx(p),input:{id:event,targetId:target.id}});
 return {sql,database,player,row,ctx,specimen,evolve,sticky,now};
}
test('evolution is sequential, consumes exactly 1/2/4 same-name individuals and never lowers XP or resurrects material',async t=>{
 const f=fixture(t),p=f.player(),pet=f.specimen(p,1,{xp:petRequiredXp(100)}),materials=Array.from({length:7},(_,i)=>f.specimen(p,i+2));
 const event=id();let r=await f.evolve(p,pet,1,materials.slice(0,1),event);assert.equal(r.pets.find(p=>p.id===pet).stage,1);assert.equal(r.pets.length,7);
 r=await f.evolve(p,pet,2,materials.slice(1,3));assert.equal(r.pets.find(p=>p.id===pet).stage,2);assert.equal(r.pets.length,5);
 r=await f.evolve(p,pet,3,materials.slice(3));assert.equal(r.pets.length,1);assert.equal(r.pets[0].stage,3);assert.equal(r.pets[0].xp,petRequiredXp(100));assert.equal(f.row(p).score,200000);
 assert.equal((await aquariumApi(f.ctx(p))).total,1);assert.equal(await ensurePetCollection(f.database,p.id),0);assert.equal((await readPets(f.database,p.id)).pets.length,1);assert.equal((await readPets(f.database,p.id)).unlocks['fish:clownfish'],3);
 assert.equal((await f.evolve(p,pet,1,materials.slice(0,1),event)).pets.length,1);await assert.rejects(f.evolve(p,pet,1,[materials[1]],event),e=>e.status===409);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions WHERE consumed_at>0').get().n,7);
 // A later ball must get a fresh specimen ordinal, not collide with consumed rows.
 f.sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','.5','.5','.5','idle',?)").run(p.id,p.client,f.now);const uid=id(),target={kind:'fish',index:0,uid,born:f.now,start:.5,depth:.6,speed:.02,phase:0,weight:.3};f.sql.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('sunny',0,?,?)").run(uid,JSON.stringify(target));
 const caught=await captureApi({...f.ctx(p),input:{id:id(),uid,client:p.client,ballId:'capture-basic'},random:()=>0});assert.equal(caught.capture.success,true);await ensurePetCollection(f.database,p.id);assert.equal((await readPets(f.database,p.id)).pets.length,2);assert.equal(f.sql.prepare('SELECT MAX(ordinal) AS n FROM pet_companions').get().n,9);
});
test('too-low level, skipped stage, wrong species, foreign or equipped materials and self-feeding are rejected without loss',async t=>{
 const f=fixture(t),p=f.player(),other=f.player(),pet=f.specimen(p,1,{xp:petRequiredXp(20)-1}),material=f.specimen(p,2),wrong=f.specimen(p,1,{index:1}),foreign=f.specimen(other,1);
 await assert.rejects(f.evolve(p,pet,1,[material]),e=>e.status===409);f.sql.prepare('UPDATE pet_companions SET xp=? WHERE id=?').run(petRequiredXp(100),pet);
 for(const [stage,ids] of [[2,[material,wrong]],[1,[wrong]],[1,[foreign]],[1,[pet]]])await assert.rejects(f.evolve(p,pet,stage,ids),e=>[400,409].includes(e.status));
 f.sql.prepare('INSERT INTO pet_slots VALUES(?,?,0)').run(p.id,material);await assert.rejects(f.evolve(p,pet,1,[material]),e=>e.status===409);
 assert.equal((await readPets(f.database,p.id)).pets.length,3);assert.equal((await aquariumApi(f.ctx(p))).total,3);
});
test('competing evolutions cannot consume one material twice, and a storage error rolls back the full evolution',async t=>{
 const f=fixture(t),p=f.player(),a=f.specimen(p,1,{xp:petRequiredXp(20)}),b=f.specimen(p,2,{xp:petRequiredXp(20)}),m=f.specimen(p,3);
 const r=await Promise.allSettled([f.evolve(p,a,1,[m]),f.evolve(p,b,1,[m])]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.equal((await readPets(f.database,p.id)).pets.length,2);
 const next=f.specimen(p,4);f.sql.exec("CREATE TRIGGER fail_evolve BEFORE UPDATE OF stage ON pet_companions BEGIN SELECT RAISE(ABORT,'evolution storage failed'); END;");
 const base=f.sql.prepare('SELECT id FROM pet_companions WHERE player_id=? AND stage=0 AND consumed_at=0 AND xp>=?').get(p.id,petRequiredXp(20)).id;
 await assert.rejects(f.evolve(p,base,1,[next]),/evolution storage failed/);assert.equal((await aquariumApi(f.ctx(p))).total,3);assert.equal(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(next).consumed_at,0);
});
test('sticky hand charges one item, changes the selected online/offline account and clears old leases/bindings once',async t=>{
 const f=fixture(t),p=f.player('拉人','moon'),target=f.player('朋友','sunny');
 f.sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','.5','.5','.5','fight',?)").run(target.id,target.client,f.now);f.sql.prepare("INSERT INTO room_fish(realm,slot,uid,data,owner,lease) VALUES('sunny',0,?,'{}',?,?)").run(id(),target.id,f.now+15000);
 f.sql.prepare("INSERT INTO skill_bindings(target_id,caster_id,cast_id,realm,target_kind,started,until) VALUES(?,?,?,'sunny','online',?,?)").run(target.id,p.id,id(),f.now,f.now+50000);
 const event=id(),r=await f.sticky(p,target,event);assert.equal(r.transport.to,'moon');assert.equal(f.row(target).realm,'moon');assert.equal(f.row(p).sticky_hands,2);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM room_presence WHERE player_id=?').get(target.id).n,0);assert.equal(f.sql.prepare('SELECT owner FROM room_fish').get().owner,null);assert.equal(f.sql.prepare('SELECT until FROM skill_bindings').get().until,f.now);
 f.sql.prepare("UPDATE players SET realm='hell' WHERE id=?").run(p.id);await f.sticky(p,target,event);assert.equal(f.row(target).realm,'moon');assert.equal(f.row(p).sticky_hands,2);
 const offline=f.player('離線','sunny');await f.sticky(p,offline);assert.equal(f.row(offline).realm,'hell');assert.equal(f.row(p).sticky_hands,1);
});
test('sticky hand rejects missing stock, same map, self, GM and active challenges without consuming anything',async t=>{
 const f=fixture(t),p=f.player('拉人','moon'),target=f.player('被拉','sunny');await assert.rejects(f.sticky(p,p),e=>e.status===400);
 f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(target.id);await assert.rejects(f.sticky(p,target),e=>e.status===409);f.sql.prepare('UPDATE players SET is_gm=0 WHERE id=?').run(target.id);
 f.sql.prepare('UPDATE players SET sticky_hands=0 WHERE id=?').run(p.id);await assert.rejects(f.sticky(p,target),e=>e.status===409);f.sql.prepare('UPDATE players SET sticky_hands=3 WHERE id=?').run(p.id);
 f.sql.prepare("INSERT INTO arcade_rounds(player_id,id,game,bet,options,outcome,status,created_at) VALUES(?,?,'tiles',100,'{}','{}','active',0)").run(target.id,id());await assert.rejects(f.sticky(p,target),e=>e.status===409);f.sql.prepare('DELETE FROM arcade_rounds').run();
 f.sql.prepare("UPDATE players SET realm='moon' WHERE id=?").run(target.id);await assert.rejects(f.sticky(p,target),e=>e.status===409);assert.equal(f.row(p).sticky_hands,3);
});
test('concurrent sticky requests cannot overspend; purchase/retry uses the exact quantity and stock column',async t=>{
 const f=fixture(t),p=f.player('拉人','moon'),a=f.player('甲'),b=f.player('乙');f.sql.prepare('UPDATE players SET sticky_hands=1 WHERE id=?').run(p.id);
 const r=await Promise.allSettled([f.sticky(p,a),f.sticky(p,b)]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.equal(f.row(p).sticky_hands,0);
 const input={id:id(),quantity:2};await purchaseSupply({...f.ctx(p),input,item:shopItem('sticky-hand')});await purchaseSupply({...f.ctx(p),input,item:shopItem('sticky-hand')});assert.equal(f.row(p).sticky_hands,2);assert.equal(f.row(p).score,140000);
});
test('jittery synchronization and wall-clock changes never make the animation clock jump or run backwards',()=>{
 let mono=0,wall=1e9;const clock=new RoomClock({mono:()=>mono,wall:()=>wall});clock.sample(wall,wall+40,wall+20);let previous=clock.now();
 for(let i=1;i<3600;i++){mono+=1000/60;wall+=1000/60;if(i%60===0){const delay=[20,80,350,1200][i/60%4];clock.sample(wall-delay,wall,wall-delay+10);}if(i===1900)wall-=30000;const now=clock.now(),delta=now-previous;assert(delta>=16&&delta<=17.3,`jump ${delta}`);previous=now;}
});
function context(){return new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k));};}});}
test('17 requested costumes are distinct permanent outfit items and render through the real avatar path',()=>{
 assert.equal(JOURNEY_COSTUMES.length,17);assert.equal(new Set(JOURNEY_COSTUMES.map(x=>x.id)).size,17);assert(JOURNEY_COSTUMES.some(x=>x.name==='阿難'));assert(JOURNEY_COSTUMES.some(x=>x.name==='伽葉'));
 for(const item of JOURNEY_COSTUMES){assert.equal(shopItem(item.id),item);assert.equal(item.category,'outfit');assert(!item.consumable);for(const size of [70,160,320]){drawJourneyCostume(context(),item,100,180,size);drawJourneyPortrait(context(),item,size,size*.66);drawAvatar(context(),{}, {outfit:item.id,hair:'hair-blue',face:'face-smile'},100,180,size);}}
});

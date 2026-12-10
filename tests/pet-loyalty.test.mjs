import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {petLoyalty,petRequiredXp,petLevelSql} from '../public/pet-rules.mjs';
import {petLootApi} from '../lib/pet-loot.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 class Statement{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Statement(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async all(){return {results:sql.prepare(this.text).all(...this.args)};}async run(){return sql.prepare(this.text).run(...this.args);}}
 const db={prepare:s=>new Statement(s),async batch(rows){sql.exec('BEGIN');try{for(const r of rows)sql.prepare(r.text).run(...r.args);sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const pid=id(),pet=id(),client=id();let now=10000000000;
 sql.prepare("INSERT INTO players(id,session_hash,name,realm,score,created_at,updated_at) VALUES(?,?,'甲','sunny',100,0,0)").run(pid,pid);
 sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','.5','.5','.5','idle',?)").run(pid,client,now);
 sql.prepare(`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,loyalty,created_at) VALUES(?,?,'fish:clownfish','{"kind":"fish","index":0}',1,0,85,0)`).run(pid,pet);
 sql.prepare('INSERT INTO pet_slots VALUES(?,?,0)').run(pid,pet);
 const get=()=>sql.prepare('SELECT * FROM players WHERE id=?').get(pid);
 const input=()=>({id:id(),action:'collect',client});
 const call=(payload=input(),rng=()=>.99)=>petLootApi({database:db,player:get(),publicPlayer:p=>p,InputError,input:payload,now,rng});
 const tick=(ms=20000)=>{now+=ms;sql.prepare('UPDATE room_presence SET updated_at=?').run(now);};
 return {sql,db,pid,pet,client,get,input,call,tick,now:()=>now};
}
test('initial loyalty, legacy level credit, hard bounds and SQL level boundaries',t=>{
 assert.equal(petLoyalty({xp:0}),50);assert.equal(petLoyalty({xp:petRequiredXp(19)}),86);assert.equal(petLoyalty({xp:petRequiredXp(100)}),100);assert.equal(petLoyalty({loyalty:0,xp:99999}),0);assert.equal(petLoyalty({loyalty:-2}),0);assert.equal(petLoyalty({loyalty:104}),100);
 const f=fixture(t);for(let level=1;level<=100;level++){f.sql.prepare('UPDATE pet_companions SET xp=?').run(petRequiredXp(level));assert.equal(f.sql.prepare(`SELECT ${petLevelSql()} AS level FROM pet_companions`).get().level,level);}
});
test('85 loyalty opens selected streams; server timing and simultaneous/replayed calls award only once',async t=>{
 const f=fixture(t);await f.call();f.tick();const input=f.input(),roll=()=>0;
 // Roll a dragon and a map chest. A replay returns the original result even after map movement.
 const result=await f.call(input,roll);assert.equal(result.loot.dragon,0);assert.equal(result.loot.chest,'map');assert.equal(f.get().dragon_mask,1);assert.equal(f.get().treasures,1);
 const repeated=await f.call(input,()=>.99);assert.deepEqual(repeated.loot,result.loot);assert.equal(f.get().treasures,1);
 f.sql.exec("UPDATE players SET realm='sunny'; UPDATE room_presence SET realm='sunny'");
 f.tick();const [a,b]=await Promise.all([f.call(f.input(),roll),f.call(f.input(),roll)]);assert.equal([a,b].filter(r=>r.loot).length,1);assert.equal(f.get().treasures,2);
});
test('settings persist and cannot reroll cooldowns; dragon only leaves chest rewards untouched',async t=>{
 const f=fixture(t);await f.call({id:id(),action:'settings',choices:1});assert.equal((await f.call(null)).choices,1);f.tick();await f.call(f.input(),()=>0);assert.equal(f.get().dragon_mask,1);assert.equal(f.get().treasures,0);
 for(let i=0;i<3;i++){await f.call({id:id(),action:'settings',choices:3});await f.call(f.input(),()=>0);await f.call({id:id(),action:'settings',choices:1});}
 assert.equal(f.get().treasures,0);assert.equal(f.get().dragon_mask,1);
});
test('chest only skips dragon rolls, applies coin reward once, and never awards XP',async t=>{
 const f=fixture(t);await f.call({id:id(),action:'settings',choices:2});f.tick();const seq=[0,.6,.5];const input=f.input();await f.call(input,()=>seq.shift()??.5);await f.call(input,()=>0);assert.equal(f.get().score,5100);assert.equal(f.get().treasures,1);assert.equal(f.get().dragon_mask,0);assert.equal(f.get().fishing_xp,0);assert.equal(f.get().earned,5000);
});
test('loyalty below 85, dead/consumed/unequipped pets, stale clients, wrong map and disabled choices cannot collect',async t=>{
 for(const mutation of ['UPDATE pet_companions SET loyalty=84','UPDATE pet_companions SET dead=1','UPDATE pet_companions SET consumed_at=1','UPDATE pet_slots SET pet_id=NULL','UPDATE room_presence SET updated_at=0',"UPDATE room_presence SET client='wrong'","UPDATE players SET realm='moon'",'UPDATE pet_loot_sessions SET choices=0']){
 const f=fixture(t);await f.call();f.tick();f.sql.exec(mutation);const r=await f.call(f.input(),()=>0);assert.equal(r.eligible,false,mutation);assert.equal(f.get().score,100);assert.equal(f.get().treasures,0);assert.equal(f.get().dragon_mask,0);
 }
});
test('a missed offline interval does not backfill rewards, and failed transactions roll back cursor and payout',async t=>{
 const f=fixture(t);await f.call({id:id(),action:'settings',choices:2});f.tick(8*3600000);const roll=()=>0;const state=f.sql.prepare('SELECT * FROM pet_loot_sessions').get();
 f.sql.exec("CREATE TRIGGER fail_loot BEFORE UPDATE ON players BEGIN SELECT RAISE(ABORT,'failed'); END");await assert.rejects(f.call(f.input(),roll),/failed/);assert.deepEqual(f.sql.prepare('SELECT * FROM pet_loot_sessions').get(),state);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM pet_events').get().n,0);
 f.sql.exec('DROP TRIGGER fail_loot');await f.call(f.input(),roll);assert.equal(f.get().treasures,1);
});
test('seven dragon stars grant one summon without XP; Rick never creates a negative balance',async t=>{
 const f=fixture(t);await f.call({id:id(),action:'settings',choices:1});f.sql.exec('UPDATE players SET dragon_mask=126');f.tick();const input=f.input();await f.call(input,()=>0);await f.call(input,()=>0);assert.equal(f.get().dragon_mask,0);assert.equal(f.get().summons,1);assert.equal(f.get().score,100100);assert.equal(f.get().fishing_xp,0);
 await f.call({id:id(),action:'settings',choices:2});f.sql.exec('UPDATE players SET score=2');f.tick();let i=0;await f.call(f.input(),()=>[0,.3,.5][i++]??.5);assert.equal(f.get().score,0);assert.equal(f.get().realm,'sunny');
});

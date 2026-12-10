import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {deadBranchApi} from '../lib/dead-branch.mjs';
import {purchaseSupply} from '../lib/commerce-api.mjs';
import {shopItem} from '../public/catalog.mjs';
import {captureApi} from '../lib/capture-api.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const publicPlayer=p=>({id:p.id,score:p.score,ballBasic:p.ball_basic,ballGreat:p.ball_great,ballUltra:p.ball_ultra,caught:JSON.parse(p.caught||'{}')});
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const name of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
 class Statement{constructor(text,values=[]){this.text=text;this.values=values;}bind(...values){return new Statement(this.text,values);}async first(){return sql.prepare(this.text).get(...this.values)||null;}async all(){return {results:sql.prepare(this.text).all(...this.values)};}async run(){return sql.prepare(this.text).run(...this.values);}}
 const database={prepare:text=>new Statement(text),async batch(statements){sql.exec('BEGIN');try{const out=statements.map(s=>sql.prepare(s.text).run(...s.values));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 const get=pid=>sql.prepare('SELECT * FROM players WHERE id=?').get(pid);
 function player(name='釣友'){
  const pid=id(),client=id(),now=Date.now();sql.prepare("INSERT INTO players(id,session_hash,name,score,ball_basic,ball_great,ball_ultra,created_at,updated_at) VALUES(?,?,?,2000000,5,5,5,?,?)").run(pid,id(),name,now,now);
  sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.8','idle',?)").run(pid,client,now);return {id:pid,client};
 }
 let slot=0;
 function target(overrides={}){const uid=id(),now=Date.now(),f={kind:'fish',index:0,uid,weight:.2,born:now,start:.5,depth:.6,speed:.03,phase:1,...overrides};sql.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?)').run('sunny',slot++,uid,JSON.stringify(f));return f;}
 const attempt=(p,f,ballId='capture-basic')=>({id:id(),uid:f.uid,client:p.client,ballId});
 const run=(p,input,random=()=>0)=>captureApi({database,player:get(p.id),input,random,publicPlayer,InputError});
 const buy=(p,ball,quantity=1,event=id())=>purchaseSupply({database,player:get(p.id),input:{id:event,quantity},item:shopItem(ball),publicPlayer,InputError});
 return {sql,database,get,player,target,attempt,run,buy};
}

test('branch purchase, shared summon, idempotent replay and safe-zone protection',async t=>{
 const f=fixture(t),p=f.player();await f.buy(p,'dead-branch',2);assert.equal(f.get(p.id).score,1900000);assert.equal(f.get(p.id).dead_branches,2);
 const input={id:id(),client:p.client},run=(input)=>deadBranchApi({database:f.database,player:f.get(p.id),input,publicPlayer,InputError});
 await assert.rejects(run(input),e=>e.status===409);assert.equal(f.get(p.id).dead_branches,2);
 f.sql.prepare("UPDATE players SET realm='moon' WHERE id=?").run(p.id);f.sql.prepare("UPDATE room_presence SET realm='moon' WHERE player_id=?").run(p.id);
 const [a,b]=await Promise.all([run(input),run(input)]);assert.equal(a.summon.uid,b.summon.uid);assert.equal(f.get(p.id).dead_branches,1);
 const rows=f.sql.prepare('SELECT * FROM room_fish WHERE realm=?').all('moon');assert.equal(rows.length,1);const monster=JSON.parse(rows[0].data);assert(monster.hostile);assert(monster.hp>0);assert.equal(monster.hp,monster.maxHp);
 assert.equal(monster.expires,undefined);
await run({id:id(),client:p.client});assert.equal(f.get(p.id).dead_branches,0);
 await assert.rejects(run({id:id(),client:p.client}),e=>e.status===409);
});
test('room limit and stale client never consume stock; defeated summon slots can be reused immediately',async t=>{
 const f=fixture(t),p=f.player();f.sql.prepare("UPDATE players SET realm='moon',dead_branches=22 WHERE id=?").run(p.id);f.sql.prepare("UPDATE room_presence SET realm='moon' WHERE player_id=?").run(p.id);
 const run=(client=p.client)=>deadBranchApi({database:f.database,player:f.get(p.id),input:{id:id(),client},publicPlayer,InputError});
 await assert.rejects(run(id()),e=>e.status===409);assert.equal(f.get(p.id).dead_branches,22);
 for(let n=0;n<20;n++){await run();}
 await assert.rejects(run(),e=>e.status===409);assert.equal(f.get(p.id).dead_branches,2);
 f.sql.prepare("UPDATE room_fish SET gone=9999999999999 WHERE slot=200").run();await run();assert.equal(f.get(p.id).dead_branches,1);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM room_fish').get().n,20);
});

test('existing living summons lose expiry without changing HP or reviving defeated ones',t=>{
 const f=fixture(t),a=f.target({summoned:true,hp:123,expires:1}),b=f.target({summoned:true,hp:0,expires:1});f.sql.prepare('UPDATE room_fish SET gone=10 WHERE uid=?').run(b.uid);
 f.sql.exec(fs.readFileSync(new URL('../drizzle/0037_persistent_branches.sql',import.meta.url),'utf8'));
 const living=JSON.parse(f.sql.prepare('SELECT data FROM room_fish WHERE uid=?').get(a.uid).data);assert.equal(living.expires,undefined);assert.equal(living.hp,123);assert.equal(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(b.uid).gone,10);
});

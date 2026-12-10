import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {petsApi} from '../lib/pets-api.mjs';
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


function ownPet(f,p){const pet=id(),target=JSON.stringify({kind:'fish',index:0}),now=Date.now();f.sql.prepare("INSERT INTO aquarium_captures VALUES(?,'fish:0',?,1,'sunny',?,?)").run(p.id,target,now,now);f.sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,zombie,wounds,created_at) VALUES(?,?,'fish:0',?,1,10000,1,1,12,?)").run(p.id,pet,target,now);f.sql.prepare('INSERT INTO pet_slots VALUES(?,?,0)').run(p.id,pet);return pet;}
test('release leaves one 24-hour shared pet and a failed ball leaves it in place; successful capture preserves progression once',async t=>{
 const f=fixture(t),p=f.player(),buyer=f.player('收服者'),pet=ownPet(f,p),input={id:id(),action:'release',petId:pet};const release=()=>petsApi({database:f.database,player:f.get(p.id),input,publicPlayer,InputError});
 await release();await release();assert.equal(f.sql.prepare('SELECT count(*) AS n FROM room_fish').get().n,1);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures WHERE player_id=?').get(p.id).count,0);assert.equal(f.sql.prepare('SELECT pet_id FROM pet_slots WHERE player_id=?').get(p.id).pet_id,null);
 const row=f.sql.prepare('SELECT * FROM room_fish').get(),wild=JSON.parse(row.data);assert.equal(wild.kind,'released-pet');assert.equal(wild.expires-wild.born,86400000);assert.equal(wild.pet.formerOwner,'釣友');assert.equal(wild.pet.xp,10000);
 const failed=f.attempt(buyer,wild);assert.equal((await f.run(buyer,failed,()=>.99)).capture.success,false);assert.equal(f.sql.prepare('SELECT gone FROM room_fish').get().gone,0);
 f.sql.prepare('UPDATE capture_events SET created_at=0').run();const success=f.attempt(buyer,wild);assert.equal((await f.run(buyer,success,()=>0)).capture.success,true);await f.run(buyer,success);const newPet=f.sql.prepare('SELECT * FROM pet_companions WHERE player_id=? AND id=?').get(buyer.id,success.id);assert.equal(newPet.xp,10000);assert.equal(newPet.stage,1);assert.equal(newPet.zombie,1);assert.equal(newPet.wounds,12);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures WHERE player_id=?').get(buyer.id).count,1);
});
test('permanent deletion never spawns an entity and cannot delete somebody else or delete twice',async t=>{
 const f=fixture(t),p=f.player(),other=f.player(),pet=ownPet(f,p),input={id:id(),action:'delete',petId:pet};
 const run=(who,input)=>petsApi({database:f.database,player:f.get(who.id),input,publicPlayer,InputError});await assert.rejects(run(other,input),e=>e.status===404);await run(p,input);await run(p,input);assert.equal(f.sql.prepare('SELECT count(*) AS n FROM room_fish').get().n,0);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures').get().count,0);await assert.rejects(run(p,{...input,id:id()}),e=>e.status===404);
});

test('released pet server capture thresholds get 50 percentage points while ordinary fish retain base odds',async t=>{
 for(const [ballId,rate] of [['capture-basic',.55],['capture-great',.58],['capture-ultra',.70],['capture-master',1]]){
  for(const [roll,expected] of [[rate-.001,true],[rate,false]]){
   if(roll===1)continue;
   const f=fixture(t),owner=f.player(),buyer=f.player(),pet=ownPet(f,owner);
   f.sql.prepare('UPDATE players SET ball_master=2 WHERE id=?').run(buyer.id);
   await petsApi({database:f.database,player:f.get(owner.id),input:{id:id(),action:'release',petId:pet},publicPlayer,InputError});
   const wild=JSON.parse(f.sql.prepare('SELECT data FROM room_fish').get().data),attempt=f.attempt(buyer,wild,ballId);
   const result=await f.run(buyer,attempt,()=>roll);assert.equal(result.capture.success,expected,ballId+' at '+roll);
   assert.equal((await f.run(buyer,attempt,()=>0)).capture.success,expected,'retry must preserve the first roll');
  }
 }
 const f=fixture(t),p=f.player(),fish=f.target();assert.equal((await f.run(p,f.attempt(p,fish),()=>.1)).capture.success,false);
});

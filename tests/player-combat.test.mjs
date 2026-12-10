import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';
import {updatePlayerCombat,readPlayerHealth} from '../lib/player-combat.mjs';
import {hostileSpecies,hostileSpawn,playerMaxHp,drawPlayerHealth} from '../public/player-combat.mjs';
import {MAP_SCENES,SPECIES} from '../public/engine.mjs';
import {decayPetPixels} from '../public/undead-art.mjs';
import {PET_CATALOG} from '../public/pet-rules.mjs';
import {attackNearbyPet} from '../lib/pet-battle.mjs';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 class Statement{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Statement(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async all(){return {results:sql.prepare(this.text).all(...this.args)};}async run(){return sql.prepare(this.text).run(...this.args);}}
 const db={prepare:s=>new Statement(s),async batch(rows){sql.exec('BEGIN');try{for(const r of rows)sql.prepare(r.text).run(...r.args);sql.exec('COMMIT');}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const now=10000000000,pid=crypto.randomUUID(),uid=crypto.randomUUID();
 sql.prepare("INSERT INTO players(id,session_hash,name,realm,score,created_at,updated_at) VALUES(?,?,'甲','moon',12345,0,0)").run(pid,pid);
 sql.prepare("INSERT INTO room_presence VALUES(?,?,'moon','.5','.5','.5','idle',?)").run(pid,pid,now);
 const index=hostileSpecies('moon')[0],f={kind:'fish',uid,index,hostile:true,born:now,start:.5,depth:.6,speed:0,phase:0,weight:1};
 sql.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('moon',0,?,?)").run(uid,JSON.stringify(f));return {sql,db,now,pid,uid,f};
}
test('all hazardous maps have two local species; sunny has none; chance boundary is exactly 0.5%',()=>{
 for(const realm of [...MAP_SCENES.map(s=>s.id),'hell'].filter(r=>r!=='sunny')){const pool=hostileSpecies(realm);assert.equal(pool.length,2,realm);for(const i of pool)assert.equal(SPECIES[i].habitat,realm);assert.equal(hostileSpawn(realm,.00499,0),pool[0]);assert.equal(hostileSpawn(realm,.00499,.999),pool[1]);assert.equal(hostileSpawn(realm,.005,0),-1);}
 assert.deepEqual(hostileSpecies('sunny'),[]);assert.equal(hostileSpawn('sunny',0,0),-1);assert.equal(playerMaxHp(0),100);
});
test('shared hostile attack applies once per fish/cooldown, health persists and next beat can hit again',async t=>{
 const f=fixture(t);await Promise.all([updatePlayerCombat(f.db,'moon',f.now),updatePlayerCombat(f.db,'moon',f.now)]);
 const health=await readPlayerHealth(f.db,f.pid,0);assert(health.hp<100&&health.hp>0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM room_effects').get().n,1);
 await updatePlayerCombat(f.db,'moon',f.now+1000);assert.equal((await readPlayerHealth(f.db,f.pid,0)).hp,health.hp);
 await updatePlayerCombat(f.db,'moon',f.now+6000);assert((await readPlayerHealth(f.db,f.pid,0)).hp<health.hp);
});
test('defeat atomically returns player to sunny, restores HP, clears lease and never charges inventory or Token',async t=>{
 const f=fixture(t);f.sql.prepare('INSERT INTO player_health(player_id,wounds) VALUES(?,99)').run(f.pid);
 f.sql.prepare("INSERT INTO room_fish(realm,slot,uid,data,owner,client,claim,lease) VALUES('moon',1,'claimed','{}',?,?,?,?)").run(f.pid,f.pid,'claim',f.now+15000);
 await updatePlayerCombat(f.db,'moon',f.now);const p=f.sql.prepare('SELECT * FROM players WHERE id=?').get(f.pid);assert.equal(p.realm,'sunny');assert.equal(p.score,12345);
 assert.equal((await readPlayerHealth(f.db,f.pid,0)).hp,100);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM room_presence').get().n,0);assert.equal(f.sql.prepare("SELECT owner FROM room_fish WHERE uid='claimed'").get().owner,null);
 await updatePlayerCombat(f.db,'moon',f.now+6000);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM room_effects').get().n,1);
});
test('safe zone heals, blocks wild attacks and blocks pet PvP before querying targets',async t=>{
 const f=fixture(t);f.sql.exec("UPDATE players SET realm='sunny'; UPDATE room_presence SET realm='sunny'; UPDATE room_fish SET realm='sunny'");f.sql.prepare('INSERT INTO player_health(player_id,wounds) VALUES(?,90)').run(f.pid);
 await updatePlayerCombat(f.db,'sunny',f.now);assert.equal((await readPlayerHealth(f.db,f.pid,0)).hp,10);await updatePlayerCombat(f.db,'sunny',f.now+5000);assert.equal((await readPlayerHealth(f.db,f.pid,0)).hp,15);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM room_effects').get().n,0);
 assert.equal(await attackNearbyPet({player:{realm:'sunny',is_gm:0}}),null);
});
test('claimed fish, distant boats, expired presence, GM and peaceful specimens cannot deal damage',async t=>{
 for(const mode of ['claimed','distant','stale','gm','peaceful']){
  const f=fixture(t);if(mode==='claimed')f.sql.prepare('UPDATE room_fish SET lease=?').run(f.now+1000);if(mode==='distant')f.sql.exec("UPDATE room_presence SET x='.95'");if(mode==='stale')f.sql.exec('UPDATE room_presence SET updated_at=0');if(mode==='gm')f.sql.exec('UPDATE players SET is_gm=1');if(mode==='peaceful')f.sql.prepare('UPDATE room_fish SET data=?').run(JSON.stringify({...f.f,hostile:false}));
  await updatePlayerCombat(f.db,'moon',f.now);assert.equal((await readPlayerHealth(f.db,f.pid,0)).hp,100,mode);
 }
});
test('undead appearances differ across every identity, remain deterministic and preserve transparent anatomy',()=>{
 const hashes=new Set();for(const pet of PET_CATALOG){
  const original=new Uint8ClampedArray(32*32*4);for(let y=3;y<29;y++)for(let x=3;x<29;x++)original.set([120+x*2,130+y,90,255],(y*32+x)*4);
  const make=()=>decayPetPixels({width:32,height:32,data:original.slice()},pet.target,1).data,a=make(),b=make();assert.deepEqual(a,b);
  for(let i=3;i<a.length;i+=4)if(original[i]===0)assert.equal(a[i],0);
  hashes.add(Buffer.from(a).toString('base64'));
 }assert.equal(hashes.size,PET_CATALOG.length);
});
test('health labels clamp fractional and invalid HP without drawing negative-width bars',()=>{
 const widths=[],labels=[],ctx={save(){},restore(){},fillRect(x,y,w){widths.push(w);},fillText(s){labels.push(s);}};drawPlayerHealth(ctx,10,10,-2,100,true);assert(widths.every(w=>w>=0));assert(labels.length);drawPlayerHealth(ctx,10,10,NaN,100);assert.equal(labels.length,1);
});

test('field pet name shows earned evolution tier rather than inferring it from level',async()=>{
 const {drawRoomPets}=await import('../public/pet-art.mjs');const labels=[];
 const ctx=new Proxy({strokeText(s){labels.push(s);},fillText(){},measureText:()=>({width:100})},{get:(o,k)=>k in o?o[k]:()=>{}});
 const p={id:'own',ownerName:'甲',ownerId:'a',target:{kind:'fish',index:0},level:20,stage:0,boatX:.5};
 const renderer={ctx,w:720,h:480,reduced:true,assets:{fish:[{width:100,height:60}]},engine:{playerId:'a',pets:[p]}};
 drawRoomPets(renderer);assert(labels.some(s=>s.includes('幼生 • LV.20')));labels.length=0;p.stage=1;drawRoomPets(renderer);assert(labels.some(s=>s.includes('成長 • LV.20')));labels.length=0;p.zombie=true;drawRoomPets(renderer);assert(labels.some(s=>s.includes('喪屍・成長 • LV.20')));
});

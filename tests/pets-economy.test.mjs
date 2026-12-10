import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {petsApi,ensurePetCollection,roomPets} from '../lib/pets-api.mjs';
import {PET_CATALOG,petRequiredXp,petProgress,petStats} from '../public/pet-rules.mjs';
import {drawPet,drawRoomPets,receivePetEffect} from '../public/pet-art.mjs';
import {balancedOutcome} from '../lib/arcade-balance.mjs';
import {applyCatchToRecord} from '../public/engine.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 class Statement{constructor(text,args=[]){this.text=text;this.args=args;}bind(...args){return new Statement(this.text,args);}async first(){return sql.prepare(this.text).get(...this.args)||null;}async all(){return {results:sql.prepare(this.text).all(...this.args)};}async run(){return sql.prepare(this.text).run(...this.args);}}
 const database={prepare:s=>new Statement(s),async batch(statements){sql.exec('BEGIN');try{const out=statements.map(s=>sql.prepare(s.text).run(...s.args));sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 let now=1e10;const get=p=>sql.prepare('SELECT * FROM players WHERE id=?').get(p.id);
 const player=(name='釣友')=>{const p={id:id(),client:id(),pet:id()};sql.prepare("INSERT INTO players(id,session_hash,name,score,created_at,updated_at) VALUES(?,?,?,100,0,0)").run(p.id,id(),name);sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','.5','.5','.5','idle',?)").run(p.id,p.client,now);sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,created_at) VALUES(?,?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',1,0,0)").run(p.id,p.pet);return p;};
 const call=(p,input=null,rng=()=>0)=>petsApi({database,player:get(p),input,now,rng,InputError,publicPlayer:r=>({id:r.id,score:r.score})});
 const equip=p=>call(p,{action:'equip',petId:p.pet,id:id()});
 const tick=(ms=6001)=>{now+=ms;sql.prepare('UPDATE room_presence SET updated_at=?').run(now);};
 let slot=0;const target=(extra={})=>{const f={uid:id(),kind:'fish',index:0,weight:.4,born:now,start:.5,depth:.6,speed:.02,phase:0,...extra};sql.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('sunny',?,?,?)").run(slot++,f.uid,JSON.stringify(f));return f;};
 const attack=p=>({id:id(),action:'attack',petId:p.pet,client:p.client});
 return {sql,database,player,get,call,equip,tick,target,attack,now:()=>now};
}
test('Token floor clamps inserts and every write; new credit starts from zero and failed purchases still reject',t=>{
 const f=fixture(t),p=f.player();f.sql.prepare('UPDATE players SET score=score-5000 WHERE id=?').run(p.id);assert.equal(f.get(p).score,0);
 f.sql.prepare('UPDATE players SET score=score+73 WHERE id=?').run(p.id);assert.equal(f.get(p).score,73);
 f.sql.prepare('UPDATE players SET score=score-50000 WHERE id=?').run(p.id);assert.equal(f.get(p).score,0);
 const result=f.sql.prepare('UPDATE players SET score=score-500 WHERE id=? AND score>=500').run(p.id);assert.equal(result.changes,0);
 const p2=id();f.sql.prepare("INSERT INTO players(id,session_hash,name,score,created_at,updated_at) VALUES(?,?,'負數',-999,0,0)").run(p2,id());assert.equal(f.sql.prepare('SELECT score FROM players WHERE id=?').get(p2).score,0);
 const record={score:7,fish:{},total:0};applyCatchToRecord(record,{kind:'swimmer',index:0,points:-500});assert.equal(record.score,0);
});
test('88 identities have unique skills and four precise evolution boundaries with monotonic proc rates',()=>{
 assert.equal(PET_CATALOG.length,88);assert.equal(new Set(PET_CATALOG.map(d=>d.key)).size,88);assert.equal(new Set(PET_CATALOG.map(d=>d.skill)).size,88);
 for(const def of PET_CATALOG){assert(def.skill);for(const [level,stage] of [[1,0],[19,0],[20,1],[49,1],[50,2],[99,2],[100,3]]){const p=petProgress(petRequiredXp(level));assert.equal(p.level,level);assert.equal(p.stage,0);assert.equal(petProgress(petRequiredXp(level),stage).stage,stage);}assert(petStats(def.key,petRequiredXp(100)).proc>petStats(def.key,0).proc);}
});
test('old actual specimens become Lv1 individuals in bounded resumable batches; counts and unrelated inventory stay unchanged',async t=>{
 const f=fixture(t),p=f.player();f.sql.prepare('DELETE FROM pet_companions').run();f.sql.prepare("INSERT INTO aquarium_captures VALUES(?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',120,'sunny',0,0)").run(p.id);
 assert.equal(await ensurePetCollection(f.database,p.id),40);assert.equal(await ensurePetCollection(f.database,p.id),0);assert.equal(await ensurePetCollection(f.database,p.id),0);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_companions').get().n,120);assert.equal(f.sql.prepare('SELECT SUM(xp) AS n FROM pet_companions').get().n,0);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures').get().count,120);assert.equal(f.get(p).score,100);
});
test('equip/recall enforce ownership, replay safely and switching never bypasses cooldown',async t=>{
 const f=fixture(t),p=f.player(),other=f.player();await assert.rejects(f.call(p,{action:'equip',id:id(),petId:other.pet}),e=>e.status===404);
 const input={action:'equip',id:id(),petId:p.pet};assert.equal((await f.call(p,input)).equipped,p.pet);assert.equal((await f.call(p,input)).equipped,p.pet);
 f.target();await assert.rejects(f.call(p,f.attack(p)),e=>e.status===409);f.tick();await f.call(p,f.attack(p));await f.equip(p);await assert.rejects(f.call(p,f.attack(p)),e=>e.status===409);
 await f.call(p,{action:'recall',id:id()});assert.equal((await f.call(p)).equipped,null);
});
test('server attack awards once, adds XP to only the active individual, and room state exposes the same pet to others',async t=>{
 const f=fixture(t),p=f.player('Angus');await f.equip(p);f.tick();const target=f.target(),input=f.attack(p);
 const [a,b]=await Promise.all([f.call(p,input),f.call(p,input)]);assert.deepEqual(a.event,b.event);assert.equal(a.event.collected.length,1);assert.equal(a.pets[0].xp,24);assert.equal(a.pets[0].loyalty,52);assert.equal(a.player.score,100+a.event.points);
 assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM pet_hits').get().n,1);assert(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(target.uid).gone>0);
 const viewers=await roomPets(f.database,'sunny','someone',f.now());assert.equal(viewers[0].ownerName,'Angus');assert.equal(viewers[0].xp,24);
 assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM room_effects WHERE kind='pet'").get().n,1);
});
test('two pets racing the same fish cannot double-award; a hooked fish remains untouched',async t=>{
 const f=fixture(t),a=f.player(),b=f.player();await f.equip(a);await f.equip(b);f.tick();f.target();const results=await Promise.all([f.call(a,f.attack(a)),f.call(b,f.attack(b))]);
 assert.equal(results.reduce((s,r)=>s+r.event.collected.length,0),1);
 f.tick();const hooked=f.target();f.sql.prepare('UPDATE room_fish SET owner=?,lease=? WHERE uid=?').run(a.id,f.now()+10000,hooked.uid);await assert.rejects(f.call(b,f.attack(b)),e=>e.status===409);assert.equal(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(hooked.uid).gone,0);
});
test('forged XP, skill and points are ignored; stale sessions, active arcade and changed realms cannot attack',async t=>{
 const f=fixture(t),p=f.player();await f.equip(p);f.tick();f.target();const input={...f.attack(p),xp:999999999,points:999999999,skill:'instantWin'};const r=await f.call(p,input,()=>.999);assert.equal(r.event.points,0);assert.equal(r.pets[0].xp,12);
 f.tick();await assert.rejects(f.call(p,{...f.attack(p),client:id()}),e=>e.status===409);
 f.sql.prepare("UPDATE players SET realm='moon' WHERE id=?").run(p.id);await assert.rejects(f.call(p,f.attack(p)),e=>e.status===409);f.sql.prepare("UPDATE players SET realm='sunny' WHERE id=?").run(p.id);
 f.sql.prepare("INSERT INTO arcade_rounds(player_id,id,game,bet,options,outcome,status,created_at) VALUES(?,?,'tiles',100,'{}','{}','active',0)").run(p.id,id());await assert.rejects(f.call(p,f.attack(p)),e=>e.status===409);
});
test('failed pet transaction rolls back XP, rewards, world removal and cooldown',async t=>{
 const f=fixture(t),p=f.player();await f.equip(p);f.tick();const target=f.target();f.sql.exec("CREATE TRIGGER reject_pet BEFORE INSERT ON pet_hits BEGIN SELECT RAISE(ABORT,'write failed'); END;");
 await assert.rejects(f.call(p,f.attack(p)),/write failed/);assert.equal(f.get(p).score,100);assert.equal(f.sql.prepare('SELECT xp FROM pet_companions').get().xp,0);assert.equal(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(target.uid).gone,0);
});
test('real battle XP reaches the requirement without automatically evolving and zero Token does not block a pet',async t=>{
 const f=fixture(t),p=f.player();f.sql.prepare('UPDATE players SET score=0 WHERE id=?').run(p.id);f.sql.prepare('UPDATE pet_companions SET xp=?').run(petRequiredXp(20)-10);await f.equip(p);f.tick();f.target();const r=await f.call(p,f.attack(p),()=>.999);assert.equal(r.pets[0].stage,0);assert.equal(r.pets[0].level,20);assert.equal(r.player.score,0);
});
test('server odds reduction is statistically lower for every immediate game and pays exactly the shown outcome',()=>{
 let state=97307;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(const [game,options,expected] of [['slots',{},.024],['race',{fish:0},.15],['wheel',{},.15],['dice',{choice:'small'},.30],['dice',{choice:'exact',total:10},.075]]){
  let wins=0;for(let i=0;i<80000;i++){const o=balancedOutcome(game,options,rng);wins+=Number(o.multiplier>1||o.dragon);if(game==='race')assert.equal(o.multiplier>0,o.winner===options.fish);if(game==='dice')assert.equal(o.multiplier>0,options.choice==='small'?o.sum<=10:o.sum===options.total);}
  assert(Math.abs(wins/80000-expected)<.008,`${game} ${wins/80000}`);
 }
});
function context(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k));};}});}
test('all 88 four-stage appearances and battle effects render with finite coordinates',()=>{
 const img={width:120,height:80},assets={fish:Array(70).fill(img),swimmers:[img,img],superSwimmers:[img,img],blueSwimmers:[img,img],ultraSwimmers:[img,img],npcBoats:[img,img],akatsuki:[img,img]},ctx=context();
 for(const def of PET_CATALOG)for(let stage=0;stage<4;stage++)for(const reduced of [false,true])drawPet(ctx,assets,def.target,120,90,130,stage,15,-1,reduced);
 const def=PET_CATALOG[0],now=Date.now(),pet={id:'test',target:def.target,stage:3,level:100,ownerId:'me',ownerName:'測試',boatX:.5},engine={time:1,playerId:'me',pets:[pet]};
 receivePetEffect(engine,{id:'event',pet,ownerId:'me',at:now,mode:'chain',targets:[{uid:'fish',x:.4,y:.6}],collected:[{uid:'fish'}]},now);drawRoomPets({ctx,assets,engine,w:360,h:600,reduced:false});assert(engine.skillVictims.has('fish'));
});

test('nearby PvP knockout, bilateral reports, card purchase and zombie branch persist and cannot double-spend',async t=>{
 const f=fixture(t),a=f.player('甲'),b=f.player('乙');
 f.sql.exec("UPDATE players SET realm='moon'; UPDATE room_presence SET realm='moon'");
 // Same local ID across different owners is valid for legacy specimens; same pose guarantees contact.
 for(const p of [a,b]){f.sql.prepare('UPDATE pet_companions SET id=? WHERE player_id=?').run('legacy:clownfish:1',p.id);p.pet='legacy:clownfish:1';await f.equip(p);}
 const act=(p,action)=>({action,id:id(),petId:p.pet});
 await f.call(a,act(a,'duel-on'));f.tick();
 // Combat is automatic for both equipped pets, regardless of legacy opt-in flags.
 await f.call(b,act(b,'duel-on'));f.sql.prepare("UPDATE room_presence SET x='.95' WHERE player_id=?").run(b.id);
 await assert.rejects(f.call(a,f.attack(a)));f.sql.prepare("UPDATE room_presence SET x='.5' WHERE player_id=?").run(b.id);
 f.sql.prepare("UPDATE room_presence SET realm='elsewhere' WHERE player_id=?").run(b.id);await assert.rejects(f.call(a,f.attack(a)));
 f.sql.prepare("UPDATE room_presence SET realm='moon' WHERE player_id=?").run(b.id);
 const first=await f.call(a,f.attack(a));assert(first.event.damage>0);assert(!first.event.killed);assert((await f.call(b)).pets[0].hp<105);
 f.tick();f.sql.prepare('UPDATE pet_companions SET wounds=104 WHERE player_id=?').run(b.id);
 const blow=f.attack(a);await Promise.all([f.call(a,blow),f.call(a,blow)]);
 let roster=await f.call(b);assert.equal(roster.pets[0].hp,0);assert(roster.pets[0].dead);assert.equal(roster.pets[0].loyalty,45);assert.equal(roster.equipped,null);
 const notes=f.sql.prepare('SELECT recipient,message FROM pet_battle_notices').all();assert.equal(notes.length,2);assert(notes.find(n=>n.recipient===b.id).message.includes('甲'));assert(notes.find(n=>n.recipient===a.id).message.includes('乙'));
 await assert.rejects(f.equip(b));await assert.rejects(f.call(b,act(b,'revive')));
 const {purchaseSupply}=await import('../lib/commerce-api.mjs'),{shopItem}=await import('../public/catalog.mjs');
 f.sql.prepare('UPDATE players SET score=50000 WHERE id=?').run(b.id);
 const purchase={database:f.database,player:f.get(b),input:{id:id(),quantity:1},item:shopItem('rebirth-card'),publicPlayer:r=>r,InputError};
 await purchaseSupply(purchase);await purchaseSupply(purchase);assert.equal(f.get(b).score,0);assert.equal(f.get(b).rebirth_cards,1);
 const revive=act(b,'revive');await Promise.all([f.call(b,revive),f.call(b,revive)]);assert.equal(f.get(b).rebirth_cards,0);assert.equal((await f.call(b)).pets[0].hp,105);
 assert.equal((await f.call(b)).pets[0].dead,false);
 await f.equip(b);assert.equal((await f.call(b)).equipped,(await f.call(b)).pets[0].id);
 f.sql.prepare('UPDATE pet_companions SET dead=1,wounds=105 WHERE player_id=?').run(b.id);
 f.sql.prepare('UPDATE players SET gold_axes=1 WHERE id=?').run(b.id);await assert.rejects(f.call(b,act(b,'zombify')));assert.equal(f.get(b).gold_axes,1);
 f.sql.prepare('UPDATE players SET silver_axes=1 WHERE id=?').run(b.id);
 const zombie=act(b,'zombify');await Promise.all([f.call(b,zombie),f.call(b,zombie)]);roster=await f.call(b);
 assert(roster.pets[0].zombie);assert.equal(roster.pets[0].hp,210);assert.equal(roster.pets[0].maxHp,210);assert.equal(f.get(b).gold_axes+f.get(b).silver_axes,0);
});

test('peaceful pets show proportional HP bars to owners and spectators',()=>{
 const bars=[],ctx=context();ctx.fillRect=(...args)=>bars.push([ctx.fillStyle,...args]);
 const img={width:120,height:80},assets={fish:Array(70).fill(img)};
 const pet={id:'sample',target:{kind:'fish',index:0},level:1,stage:0,ownerId:'owner',ownerName:'甲',boatX:.5,hp:42,maxHp:105,dueling:false};
 for(const [playerId,color] of [['owner','#5de4de'],['spectator','#fb6877']]){
  bars.length=0;drawRoomPets({ctx,assets,w:720,h:480,reduced:true,engine:{pets:[pet],playerId}});
  const track=bars.find(([fill])=>fill==='#344954');assert(track);
  assert(bars.some(([fill,x,y,w,h])=>fill===color&&Math.abs(w-track[3]*.4)<.001&&h===track[4]));
 }
});

test('100k candy purchase and feed can retry without charging twice, preserve XP progress and stop at 100',async t=>{
 const f=fixture(t),p=f.player(),other=f.player(),{purchaseSupply}=await import('../lib/commerce-api.mjs'),{shopItem}=await import('../public/catalog.mjs');
 f.sql.prepare('UPDATE players SET score=200000 WHERE id=?').run(p.id);
 const buy={database:f.database,player:f.get(p),input:{id:id(),quantity:2},item:shopItem('pet-candy'),publicPlayer:r=>r,InputError};
 await purchaseSupply(buy);await purchaseSupply(buy);assert.equal(f.get(p).score,0);assert.equal(f.get(p).pet_candy,2);
 const feed={action:'feed-candy',petId:p.pet,id:id()};
 await assert.rejects(f.call(p,{...feed,petId:other.pet}));
 f.sql.prepare('UPDATE pet_companions SET xp=? WHERE player_id=?').run(petRequiredXp(19)+9,p.id);
 const [one,two]=await Promise.all([f.call(p,feed),f.call(p,feed)]);assert.equal(one.pets[0].level,20);assert.equal(two.pets[0].into,9);assert.equal(two.pets[0].stage,0);assert.equal(f.get(p).pet_candy,1);
 f.sql.prepare('UPDATE pet_companions SET xp=? WHERE player_id=?').run(petRequiredXp(99)+100,p.id);
 assert.equal((await f.call(p,{...feed,id:id()})).pets[0].xp,petRequiredXp(100));
 f.sql.prepare('UPDATE players SET pet_candy=1 WHERE id=?').run(p.id);await assert.rejects(f.call(p,{...feed,id:id()}));assert.equal(f.get(p).pet_candy,1);
});

test('field combat is automatic and candy quantity upgrades exactly that many levels',async t=>{
 const f=fixture(t),a=f.player(),b=f.player();
 f.sql.exec("UPDATE players SET realm='moon'; UPDATE room_presence SET realm='moon'");
 for(const p of [a,b]){f.sql.prepare("UPDATE pet_companions SET id='same' WHERE player_id=?").run(p.id);p.pet='same';await f.equip(p);}
 f.tick();assert((await f.call(a,f.attack(a))).event.damage>0);
 await assert.rejects(f.call(a,{id:id(),action:'duel-off',petId:a.pet}));
 f.sql.prepare('UPDATE players SET pet_candy=10 WHERE id=?').run(a.id);
 const input={id:id(),action:'feed-candy',petId:a.pet,quantity:5};
 await f.call(a,input);const retry=await f.call(a,input);
 assert.equal(retry.pets[0].level,6);assert.equal(retry.pets[0].loyalty,60);assert.equal(f.get(a).pet_candy,5);
 await assert.rejects(f.call(a,{...input,id:id(),quantity:6}));
 assert.equal(f.get(a).pet_candy,5);
});

test('GM can revive with zero physical cards and retry without spending; ordinary revival still requires one card',async t=>{
 const f=fixture(t),gm=f.player('管理員'),ordinary=f.player('釣友');
 f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 f.sql.prepare('UPDATE pet_companions SET dead=1,wounds=105').run();
 const revive={id:id(),action:'revive',petId:gm.pet};
 const revived=await f.call(gm,revive);assert.equal(revived.pets[0].dead,false);assert.equal(revived.pets[0].hp,revived.pets[0].maxHp);
 await f.call(gm,revive);assert.equal(f.get(gm).rebirth_cards,0);await f.equip(gm);assert.equal((await f.call(gm)).equipped,gm.pet);
 await assert.rejects(f.call(ordinary,{id:id(),action:'revive',petId:ordinary.pet}),e=>e.status===409);assert.equal((await f.call(ordinary)).pets[0].dead,true);
});

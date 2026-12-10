import {JOB_QUESTS,TRANSFER_XP} from '../public/professions.mjs';
// Memory-only integration test: native workerd, D1 transactions and account sessions.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),runtime=createRequire(require.resolve('wrangler/package.json')),{Miniflare}=runtime('miniflare');
const files=new Map();
function include(name){if(files.has(name))return;const contents=fs.readFileSync(name,'utf8');files.set(name,{type:'ESModule',path:path.resolve(name),contents});for(const m of contents.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g))if(m[1].startsWith('.'))include(path.normalize(path.join(path.dirname(name),m[1])));}
for(const name of ['lib/sticky-api.mjs','lib/pets-api.mjs','lib/accounts-api.mjs','lib/capture-api.mjs','lib/commerce-api.mjs','lib/professions-api.mjs','lib/profession-combat.mjs','lib/backpack-api.mjs'])include(name);
const mf=new Miniflare({compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],modulesRoot:process.cwd(),modules:[
 {type:'ESModule',path:path.resolve('tests/capture-worker-entry.mjs'),contents:`
 import {backpackApi} from '../lib/backpack-api.mjs';
 import {professionsApi} from '../lib/professions-api.mjs';import {professionCombat} from '../lib/profession-combat.mjs';
 import {stickyApi} from '../lib/sticky-api.mjs';
 import {petsApi} from '../lib/pets-api.mjs';
 import {accountsApi,accountSession} from '../lib/accounts-api.mjs';import {captureApi,aquariumApi} from '../lib/capture-api.mjs';import {purchaseSupply} from '../lib/commerce-api.mjs';import {shopItem} from '../public/catalog.mjs';
 const publicPlayer=p=>({id:p.id,name:p.name,score:p.score,ballBasic:p.ball_basic,ballGreat:p.ball_great,ballUltra:p.ball_ultra,profession:p.profession,jobXp:p.job_xp,fishingXp:p.fishing_xp});
 class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 export default{async fetch(request,env){const route=new URL(request.url).pathname,database=env.DB;if(route==='/account')return accountsApi(request,{database,publicPlayer});const player=await accountSession(database,request);if(!player)return Response.json({error:'登入'}, {status:401});try{if(route==='/backpack')return Response.json(await backpackApi({database,player,publicPlayer,InputError,input:request.method==='POST'?await request.json():null}));if(route==='/professions')return Response.json(await professionsApi({database,player,publicPlayer,InputError,input:request.method==='POST'?await request.json():null}));if(route==='/skills')return Response.json(await professionCombat({database,player,publicPlayer,InputError,input:await request.json()}));if(route==='/sticky')return Response.json(await stickyApi({database,player,publicPlayer,InputError,input:request.method==='POST'?await request.json():null}));if(route==='/pets')return Response.json(await petsApi({database,player,publicPlayer,InputError,input:request.method==='POST'?await request.json():null,rng:()=>0}));if(route==='/aquarium')return Response.json(await aquariumApi({database,player}));const input=await request.json(),ctx={database,player,input,publicPlayer,InputError};if(route==='/shop')return Response.json(await purchaseSupply({...ctx,item:shopItem(input.itemId)}));return Response.json(await captureApi({...ctx,...(route==='/capture-success'?{random:()=>0}:{})}));}catch(e){return Response.json({error:e.message},{status:e.status||500});}}};`},...files.values()
]});
try{
 const db=await mf.getD1Database('DB');
 const migrations=fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort();
 const apply=async names=>{for(const name of names)for(const sql of fs.readFileSync('drizzle/'+name,'utf8').split('--> statement-breakpoint').map(s=>s.replace(/^\s*--.*$/gm,'').trim()).filter(Boolean))await db.prepare(sql).run();};
 await apply(migrations.filter(n=>Number(n.slice(0,4))<=26));
 const oldId=crypto.randomUUID();await db.prepare("INSERT INTO players(id,session_hash,name,score,inventory,dragon_mask,created_at,updated_at) VALUES(?,?,'原玩家',123456,'[\"rod-coral\"]',37,1,2)").bind(oldId,crypto.randomUUID()).run();
 const old=await db.prepare('SELECT * FROM players WHERE id=?').bind(oldId).first();
 await apply(migrations.filter(n=>Number(n.slice(0,4))>26));
 assert.deepEqual(await db.prepare('SELECT * FROM players WHERE id=?').bind(oldId).first(),{...old,ball_basic:0,ball_great:0,ball_ultra:0,ball_master:0,dead_branches:0,pet_sale_cards:0,sticky_hands:0,journey_split_version:0,rebirth_cards:0,pet_candy:0,profession:'',job_xp:0,job_cooldowns:'{}',red_potions:0,pet_red_potions:0,profession_change_cards:0,pvp_enabled:0,challenge_letters:0});
 const call=async(route,input,cookie='')=>{const r=await mf.dispatchFetch('https://fishing.example'+route,{method:input?'POST':'GET',headers:{Origin:'https://fishing.example','Content-Type':'application/json',Cookie:cookie},...(input?{body:JSON.stringify(input)}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')};};
 const credentials={username:'capture_test',password:'abcd1234',confirmPassword:'abcd1234',name:'捕捉測試',recoveryQuestion:'寵物',recoveryAnswer:'Oreo'};
 const account=await call('/account',{...credentials,action:'register'});assert.equal(account.status,201);const p=account.data.player.id;
 await db.prepare('UPDATE players SET score=2000000 WHERE id=?').bind(p).run();
 const purchase={id:crypto.randomUUID(),itemId:'capture-ultra',quantity:2};assert.equal((await call('/shop',purchase,account.cookie)).data.player.score,1000000);assert.equal((await call('/shop',purchase,account.cookie)).data.player.ballUltra,2);
 assert.equal((await call('/shop',{...purchase,id:crypto.randomUUID(),itemId:'capture-master'},account.cookie)).status,409);
 const now=Date.now(),uid=crypto.randomUUID(),client=crypto.randomUUID(),target={kind:'fish',index:0,weight:.3,start:.5,depth:.6,speed:.02,born:now,phase:0,uid};
 await db.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.5','idle',?)").bind(p,client,now).run();
 await db.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('sunny',0,?,?)").bind(uid,JSON.stringify(target)).run();
 const input={id:crypto.randomUUID(),uid,client,ballId:'capture-ultra'};
 assert.equal((await call('/capture',input)).status,401);assert.equal((await call('/aquarium')).status,401);
 const caught=await call('/capture-success',input,account.cookie);assert.equal(caught.status,200,JSON.stringify(caught.data));assert.equal(caught.data.capture.success,true);assert.equal(caught.data.player.ballUltra,1);
 assert.deepEqual((await call('/capture',input,account.cookie)).data.capture,caught.data.capture);
 const nextLogin=await call('/account',{action:'login',username:credentials.username,password:credentials.password});const tank=await call('/aquarium',null,nextLogin.cookie);assert.equal(tank.data.total,1);assert.equal(tank.data.entries[0].target.index,0);
 const other=await call('/account',{...credentials,username:'someone_else',action:'register'});assert.equal((await call('/aquarium',null,other.cookie)).data.total,0);
 // The unmodified native crypto roll also runs in workerd, without client-supplied probability.
 await db.prepare('UPDATE capture_events SET created_at=0 WHERE player_id=?').bind(p).run();const uid2=crypto.randomUUID();
 await db.prepare("UPDATE room_fish SET uid=?,data=?,gone=0 WHERE realm='sunny' AND slot=0").bind(uid2,JSON.stringify({...target,uid:uid2,born:Date.now()})).run();
 const native=await call('/capture',{id:crypto.randomUUID(),uid:uid2,client,ballId:'capture-ultra',rate:1,success:true},account.cookie);assert.equal(native.status,200,JSON.stringify(native.data));assert.equal(typeof native.data.capture.success,'boolean');assert.equal(native.data.player.ballUltra,0);assert.equal(native.data.player.score,1000000);
 assert.equal((await call('/aquarium',null,nextLogin.cookie)).data.total,native.data.capture.success?2:1);
 const companions=await call('/pets',null,nextLogin.cookie);assert.equal(companions.status,200);assert(companions.data.pets.length>=1);const pet=companions.data.pets[0];assert.equal(pet.level,1);
 assert.equal((await call('/pets')).status,401);assert.equal((await call('/pets',{action:'equip',id:crypto.randomUUID(),petId:pet.id},other.cookie)).status,404);
 assert.equal((await call('/pets',{action:'equip',id:crypto.randomUUID(),petId:pet.id},nextLogin.cookie)).status,200);
 await db.prepare('UPDATE pet_slots SET last_attack=0 WHERE player_id=?').bind(p).run();await db.prepare('UPDATE room_presence SET updated_at=? WHERE player_id=?').bind(Date.now(),p).run();
 const petTarget=crypto.randomUUID();await db.prepare("UPDATE room_fish SET uid=?,data=?,gone=0 WHERE realm='sunny' AND slot=0").bind(petTarget,JSON.stringify({...target,uid:petTarget,born:Date.now()})).run();
 const attack={action:'attack',id:crypto.randomUUID(),petId:pet.id,client};const attacked=await call('/pets',attack,nextLogin.cookie);assert.equal(attacked.status,200,JSON.stringify(attacked.data));assert.equal(attacked.data.event.collected.length,1);assert.equal(attacked.data.pets.find(x=>x.id===pet.id).xp,24);assert.deepEqual((await call('/pets',attack,nextLogin.cookie)).data.event,attacked.data.event);
 await db.prepare('UPDATE players SET score=score-99999999 WHERE id=?').bind(p).run();assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(p).first()).score,0);
 // Native D1 validates explicit evolution, permanent material consumption, and the pull transaction.
 const material=crypto.randomUUID();await db.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at) SELECT player_id,?,target_key,target,(SELECT MAX(ordinal)+1 FROM pet_companions WHERE player_id=? AND target_key=c.target_key),? FROM pet_companions c WHERE player_id=? AND id=?").bind(material,p,Date.now(),p,pet.id).run();
 await db.prepare('UPDATE aquarium_captures SET count=count+1 WHERE player_id=? AND target_key=?').bind(p,pet.key).run();await db.prepare('UPDATE pet_companions SET xp=5415 WHERE player_id=? AND id=?').bind(p,pet.id).run();
 const evolution={action:'evolve',id:crypto.randomUUID(),petId:pet.id,stage:1,materialIds:[material]};const evolved=await call('/pets',evolution,nextLogin.cookie);assert.equal(evolved.status,200,JSON.stringify(evolved.data));assert.equal(evolved.data.pets.find(x=>x.id===pet.id).stage,1);assert(!evolved.data.pets.some(x=>x.id===material));assert.equal((await call('/pets',evolution,nextLogin.cookie)).status,200);
 await db.prepare("UPDATE players SET realm='moon',sticky_hands=2 WHERE id=?").bind(p).run();const pull={id:crypto.randomUUID(),targetId:other.data.player.id};assert.equal((await call('/sticky',pull,nextLogin.cookie)).status,200);assert.equal((await call('/sticky',pull,nextLogin.cookie)).status,200);assert.equal((await db.prepare('SELECT sticky_hands FROM players WHERE id=?').bind(p).first()).sticky_hands,1);assert.equal((await db.prepare('SELECT realm FROM players WHERE id=?').bind(other.data.player.id).first()).realm,'moon');
 // Native D1 revival restores full HP, consumes one card once, and permits re-equipping.
 await db.prepare('UPDATE pet_companions SET dead=1,wounds=99999 WHERE player_id=? AND id=?').bind(p,pet.id).run();
 await db.prepare('UPDATE pet_slots SET pet_id=NULL WHERE player_id=?').bind(p).run();
 await db.prepare('UPDATE players SET rebirth_cards=1 WHERE id=?').bind(p).run();
 const revival={action:'revive',id:crypto.randomUUID(),petId:pet.id},revived=await call('/pets',revival,nextLogin.cookie);
 assert.equal(revived.status,200,JSON.stringify(revived.data));const living=revived.data.pets.find(x=>x.id===pet.id);assert.equal(living.dead,false);assert.equal(living.hp,living.maxHp);
 assert.equal((await call('/pets',revival,nextLogin.cookie)).status,200);assert.equal((await db.prepare('SELECT rebirth_cards FROM players WHERE id=?').bind(p).first()).rebirth_cards,0);
 assert.equal((await call('/pets',{action:'equip',id:crypto.randomUUID(),petId:pet.id},nextLogin.cookie)).data.equipped,pet.id);

 // Native D1 + authenticated session: underwater quest collection through permanent transfer.
 await db.prepare("UPDATE players SET fishing_xp=?,realm='sunny' WHERE id=?").bind(TRANSFER_XP,p).run();
 const start=await call('/professions',{action:'start',id:crypto.randomUUID(),profession:'pirate'},nextLogin.cookie);assert.equal(start.status,200,JSON.stringify(start.data));
 for(const material of JOB_QUESTS.pirate.materials){await db.prepare('UPDATE players SET realm=? WHERE id=?').bind(material.realm,p).run();await db.prepare('UPDATE room_presence SET realm=?,updated_at=? WHERE player_id=?').bind(material.realm,Date.now(),p).run();const collect={id:crypto.randomUUID(),action:'collect',materialId:material.id};const collected=await call('/professions',collect,nextLogin.cookie);assert.equal(collected.status,200,JSON.stringify(collected.data));assert.equal((await call('/professions',collect,nextLogin.cookie)).status,200);}
 await db.prepare("UPDATE players SET realm='sunny' WHERE id=?").bind(p).run();await db.prepare("UPDATE room_presence SET realm='sunny',updated_at=? WHERE player_id=?").bind(Date.now(),p).run();
 let trial=(await call('/professions',{id:crypto.randomUUID(),action:'trial-start'},nextLogin.cookie)).data.quest;
 for(let step=0;step<JOB_QUESTS.pirate.steps;step++){const saved={...trial,trial:{...trial.trial,due:Date.now()-1,deadline:Date.now()+5000}};await db.prepare('UPDATE profession_quests SET data=? WHERE player_id=?').bind(JSON.stringify(saved),p).run();const next=await call('/professions',{id:crypto.randomUUID(),action:'trial-step',trialId:trial.trial.id,step},nextLogin.cookie);assert.equal(next.status,200,JSON.stringify(next.data));trial=next.data.quest;}
 const transfer={id:crypto.randomUUID(),action:'complete'},transferred=await call('/professions',transfer,nextLogin.cookie);assert.equal(transferred.status,200,JSON.stringify(transferred.data));assert.equal(transferred.data.player.profession,'pirate');assert.equal(transferred.data.player.jobXp,0);assert.equal((await call('/professions',transfer,nextLogin.cookie)).status,200);
 assert.equal((await call('/skills',{id:crypto.randomUUID(),action:'cast',skill:'job-pirate-4'},nextLogin.cookie)).status,403);
 const foeId=crypto.randomUUID();await db.prepare("UPDATE players SET realm='mtk' WHERE id=?").bind(p).run();await db.prepare("UPDATE room_presence SET realm='mtk',updated_at=? WHERE player_id=?").bind(Date.now(),p).run();
 await db.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('mtk',200,?,?)").bind(foeId,JSON.stringify({kind:'fish',hostile:true,summoned:true,index:19,hp:10000,maxHp:10000,start:.5,depth:.65,speed:.01,born:Date.now(),phase:0})).run();
 const castJob={id:crypto.randomUUID(),action:'cast',skill:'job-pirate-0',targetUid:foeId};const jobHit=await call('/skills',castJob,nextLogin.cookie);assert.equal(jobHit.status,200,JSON.stringify(jobHit.data));assert(jobHit.data.context.hits[0].damage>0);assert.equal((await call('/skills',castJob,nextLogin.cookie)).data.context.hits[0].hp,jobHit.data.context.hits[0].hp);


 // Native D1 potion transactions heal exactly once and do not overspend inventory.
 await db.prepare('UPDATE players SET red_potions=2,pet_red_potions=1 WHERE id=?').bind(p).run();await db.prepare('INSERT INTO player_health(player_id,wounds,revision,defeated_at) VALUES(?,80,0,0) ON CONFLICT(player_id) DO UPDATE SET wounds=80').bind(p).run();
 const drink={id:crypto.randomUUID(),action:'use-potion',itemId:'red-potion'},drinkResult=await call('/backpack',drink,nextLogin.cookie);assert.equal(drinkResult.status,200,JSON.stringify(drinkResult.data));assert.equal(drinkResult.data.outcome.healed,50);await call('/backpack',drink,nextLogin.cookie);assert.equal((await db.prepare('SELECT red_potions FROM players WHERE id=?').bind(p).first()).red_potions,1);
 await db.prepare('UPDATE pet_companions SET wounds=40,dead=0 WHERE player_id=? AND id=?').bind(p,pet.id).run();const petDrink={id:crypto.randomUUID(),action:'use-potion',itemId:'pet-red-potion',petId:pet.id};const petDrank=await call('/backpack',petDrink,nextLogin.cookie);assert.equal(petDrank.status,200,JSON.stringify(petDrank.data));assert.equal(petDrank.data.outcome.healed,40);await call('/backpack',petDrink,nextLogin.cookie);assert.equal((await db.prepare('SELECT pet_red_potions FROM players WHERE id=?').bind(p).first()).pet_red_potions,0);

 // Exercise the map-wide charge in native D1 with a live recipient in 晴日海灣.
 const at=Date.now();
 await db.prepare("UPDATE players SET profession='beggar',job_xp=232500,realm='sunny' WHERE id=?").bind(p).run();
 await db.prepare("UPDATE room_presence SET realm='sunny',updated_at=? WHERE player_id=?").bind(at,p).run();
 await db.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.8','idle',?)").bind(oldId,crypto.randomUUID(),at).run();
 const beforeBeg=(await db.prepare('SELECT score FROM players WHERE id=?').bind(oldId).first()).score;
 const beg={id:crypto.randomUUID(),action:'cast',skill:'job-beggar-1'};
 const begged=await call('/skills',beg,nextLogin.cookie);assert.equal(begged.status,200,JSON.stringify(begged.data));
 assert.equal((await call('/skills',beg,nextLogin.cookie)).status,200);
 const hits=(await db.prepare('SELECT * FROM profession_beg_hits WHERE recipient=? AND event_id=?').bind(oldId,beg.id).all()).results;
 assert.equal(hits.length,1);assert(hits[0].amount>=0&&hits[0].amount<=5000);
 assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(oldId).first()).score,beforeBeg-hits[0].amount);
 console.log('PASS: v52 data preserved through additive migration, real workerd/D1 purchases, master-ball lock, atomic capture, native crypto roll, duplicate replay, new-device login and private aquarium, pet ownership/XP/replay, explicit evolution/consumption, sticky-hand movement/replay and Token floor.');
}finally{await mf.dispose();}

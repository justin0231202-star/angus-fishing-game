import {accountsApi} from '../lib/accounts-api.mjs';
import test,{after} from 'node:test';
const originalRandom=Math.random;Math.random=()=>.99;after(()=>{Math.random=originalRandom;});
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import ts from 'typescript';
import {SPECIES,catchPoints,TRAVEL_SCENES} from '../public/engine.mjs';
import {sharedPosition} from '../public/multiplayer.mjs';
const root=new URL('../',import.meta.url);
const sqlite=new DatabaseSync(':memory:');
for(const name of fs.readdirSync(new URL('drizzle/',root)).filter(n=>n.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync(new URL('drizzle/'+name,root),'utf8'));
class Statement{constructor(sql,values=[]){this.sql=sql;this.values=values;}bind(...values){return new Statement(this.sql,values);}async first(){return sqlite.prepare(this.sql).get(...this.values)||null;}async all(){return {results:sqlite.prepare(this.sql).all(...this.values)};}async run(){return sqlite.prepare(this.sql).run(...this.values);}}
globalThis.__gameTestEnv={DB:{prepare:sql=>new Statement(sql),async batch(statements){sqlite.exec('BEGIN');try{const result=[];for(const statement of statements)result.push(/^\s*(SELECT|WITH)\b/i.test(statement.sql)?await statement.all():await statement.run());sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}}}};
let source=fs.readFileSync(new URL('lib/game-api.ts',root),'utf8').replace("import { env } from 'cloudflare:workers';",'const env=globalThis.__gameTestEnv;').replaceAll("'../public/engine.mjs'",JSON.stringify(new URL('public/engine.mjs',root).href)).replaceAll("'../public/catalog.mjs'",JSON.stringify(new URL('public/catalog.mjs',root).href));
source=source.replaceAll("'../public/offline-bots.mjs'",JSON.stringify(new URL('public/offline-bots.mjs',root).href));
source=source.replaceAll("'../public/dungeon-timing.mjs'",JSON.stringify(new URL('public/dungeon-timing.mjs',root).href));
source=source.replaceAll("'./arcade-api.mjs'",JSON.stringify(new URL("lib/arcade-api.mjs",root).href));
source=source.replaceAll("'./skills-api.mjs'",JSON.stringify(new URL("lib/skills-api.mjs",root).href));
source=source.replaceAll("'./skill-bindings.mjs'",JSON.stringify(new URL("lib/skill-bindings.mjs",root).href));
source=source.replaceAll("'./room-world.mjs'",JSON.stringify(new URL('lib/room-world.mjs',root).href));
source=source.replaceAll("'./commerce-api.mjs'",JSON.stringify(new URL('lib/commerce-api.mjs',root).href));
source=source.replaceAll("'./axe-api.mjs'",JSON.stringify(new URL('lib/axe-api.mjs',root).href));
source=source.replaceAll("'./accounts-api.mjs'",JSON.stringify(new URL('lib/accounts-api.mjs',root).href));
source=source.replaceAll("'./capture-api.mjs'",JSON.stringify(new URL('lib/capture-api.mjs',root).href));
source=source.replaceAll("'./pets-api.mjs'",JSON.stringify(new URL('lib/pets-api.mjs',root).href));
source=source.replaceAll("'./sticky-api.mjs'",JSON.stringify(new URL("lib/sticky-api.mjs",root).href));
source=source.replaceAll("'./journey-upgrade.mjs'",JSON.stringify(new URL("lib/journey-upgrade.mjs",root).href));
source=source.replaceAll("'./player-combat.mjs'",JSON.stringify(new URL('lib/player-combat.mjs',root).href)).replaceAll("'../public/player-combat.mjs'",JSON.stringify(new URL('public/player-combat.mjs',root).href));
source=source.replaceAll("'../public/hostile-rules.mjs'",JSON.stringify(new URL('public/hostile-rules.mjs',root).href));
source=source.replaceAll("'./background-fishing.mjs'",JSON.stringify(new URL('lib/background-fishing.mjs',root).href));
source=source.replaceAll("'./dead-branch.mjs'",JSON.stringify(new URL('lib/dead-branch.mjs',root).href));
source=source.replaceAll("'./auctions-api.mjs'",JSON.stringify(new URL('lib/auctions-api.mjs',root).href));
const js=ts.transpileModule(source.replace(/(from\s*['"])(\.{1,2}\/[^'"]+)(['"])/g,(_,a,p,b)=>a+new URL(p,new URL('lib/',root)).href+b),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {gameApi,publicPlayer}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
let cookie='';
async function call(route,payload){const registration=route==='player'&&payload&&!cookie;
 const input=registration?{action:'register',username:'qa_'+crypto.randomUUID().replaceAll('-','').slice(0,9),password:'fixture123',confirmPassword:'fixture123',recoveryQuestion:'測試問題',recoveryAnswer:'fixture',name:payload.name}:payload;
 const request=new Request('https://fishing.test/api/'+route,{method:input?'POST':'GET',headers:{'Content-Type':'application/json',Origin:'https://fishing.test','CF-Connecting-IP':registration?'fixture-'+input.username:'fixture-current',Cookie:cookie},...(input?{body:JSON.stringify(input)}:{})});
 const response=registration?await accountsApi(request,{database:globalThis.__gameTestEnv.DB,publicPlayer}):await gameApi(request,route);if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return {status:response.status,...await response.json()};}
const id=()=>crypto.randomUUID();
test('production game routes reject anonymous or unbound legacy sessions without creating a new character',async()=>{
 const before=sqlite.prepare('SELECT count(*) AS n FROM players').get().n;
 for(const session of ['', 'angus_player='+'42'.repeat(32)]){
  for(const [route,payload] of [['player',{name:'不可偷偷建角',legacy:{score:999999}}],['catches',{id:id(),kind:'fish',index:0,weight:.3}],['shop',{action:'buy',itemId:'hook-silver'}]]){
   const request=new Request('https://fishing.test/api/'+route,{method:'POST',headers:{Origin:'https://fishing.test','Content-Type':'application/json',Cookie:session},body:JSON.stringify(payload)});
   assert.equal((await gameApi(request,route)).status,401);
  }
 }
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM players').get().n,before);
});
test('D1 migration, catch charging, atomic purchases and idempotent thunder',async()=>{
 let r=await call('player',{name:'QA漁夫'});assert.equal(r.status,201);assert.equal(r.player.earned,0);assert.deepEqual(r.player.inventory,[]);
 for(const marker of [{lightning:true},{source:'storm'}])assert.equal((await call('catches',{id:id(),kind:'fish',index:11,weight:9,...marker})).status,400);
 let denied=await call('storm',{id:id(),targets:[]});assert.equal(denied.status,409);
 const capture={id:id(),kind:'fish',index:11,weight:9};r=await call('catches',capture);const awarded=r.player.score;assert.equal(awarded,1950);assert.equal(r.player.earned,1950);r=await call('catches',capture);assert.equal(r.player.score,1950);assert.equal(r.player.earned,1950);
 let purchase=await call('shop',{action:'buy',itemId:'hook-dragon'});assert.equal(purchase.status,409);
 purchase=await call('shop',{action:'buy',itemId:'hook-silver'});assert.equal(purchase.player.score,1450);assert.equal(purchase.player.equipment.hook,'hook-silver');
 purchase=await call('shop',{action:'buy',itemId:'hook-silver'});assert.equal(purchase.player.score,1450);assert.deepEqual(purchase.player.inventory,['hook-silver']);assert.equal(purchase.player.earned,1950);
 assert.equal((await call('shop',{action:'equip',itemId:'rod-dragon'})).status,409);
 r=await call('shop',{action:'equip',itemId:'starter',category:'hook'});assert.equal(r.player.equipment.hook,undefined);
 r=await call('shop',{action:'equip',itemId:'hook-silver'});assert.equal(r.player.equipment.hook,'hook-silver');
 const targets=[{kind:'fish',index:0,weight:.3},{kind:'swimmer',index:0,form:'gold'},{kind:'swimmer',index:1,form:'blue'},{kind:'visitor',index:0}];
 const payload={id:id(),targets},points=targets.reduce((n,t)=>n+catchPoints(t),0);
 r=await call('storm',payload);assert.equal(r.status,200);assert.equal(r.player.score,1450+points);assert.equal(r.player.stormUses,1);assert.equal(r.player.earned,1950);assert.equal(r.player.total,2);assert.equal(r.player.fish.clownfish.count,1);
 const balance=r.player.score;r=await call('storm',payload);assert.equal(r.player.score,balance);assert.equal(r.player.stormUses,1);assert.equal(r.player.fish.clownfish.count,1);
 assert.equal((await call('storm',{id:id(),targets:[]})).status,409);
 assert.equal((await call('catches',{id:id(),kind:'swimmer',index:0,form:'ultra'})).status,400);
 assert.equal((await call('catches',{id:id(),kind:'fish',index:18,weight:100})).status,400);
 r=await call('catches',{id:id(),kind:'monster',index:18,weight:100});assert.equal(r.player.score,balance+9999);assert.equal(r.player.earned,11949);
 r=await call('storm',{id:id(),targets:[{kind:'monster',index:18,weight:100}]});assert.equal(r.points,9999);assert.equal(r.player.earned,11949);assert.equal(r.player.stormUses,2);assert.equal(r.player.fish.leviathan.count,2);
 assert.equal((await call('storm',{id:id(),targets:[{kind:'junk',index:0}]})).status,400);
 assert.equal((await call('storm',{id:id(),targets:[{kind:'fish',index:0,weight:999}]})).status,400);
 r=await call('storm',{id:id(),targets:[{kind:'swimmer',index:0,form:'ultra'}]});assert.equal(r.points,0);
 const saved=r.player;r=await call('player');assert.deepEqual(r.player,saved);
 r=await call('leaderboard');assert.equal(r.me.score,saved.score);assert(r.entries.every(p=>!('score' in p)));
 // Existing pre-migration profile seeds charging once, without changing score.
 sqlite.prepare('UPDATE players SET earned = -1, score = 2100 WHERE id = ?').run(saved.id);
 r=await call('player');assert.equal(r.player.earned,2100);sqlite.prepare('UPDATE players SET score = 100 WHERE id = ?').run(saved.id);r=await call('player');assert.equal(r.player.earned,2100);
});
test('dragon balls persist unique stars, seventh grants 100000 once, and fish encyclopedia requires catches',async()=>{
 cookie='';let r=await call('player',{name:'七星測試'});assert.deepEqual(r.player.caught,{});assert.equal(r.player.dragonMask,0);
 r=await call('catches',{id:id(),kind:'swimmer',index:0,form:'blue'});assert.equal(r.player.caught['swimmer:0:blue'],true);assert.equal(r.player.caught['swimmer:0:normal'],undefined);
 r=await call('storm',{id:id(),targets:[{kind:'fish',index:1,weight:.2}]});assert.equal(r.player.caught['fish:sardine'],undefined);
 for(let i=0;i<6;i++){r=await call('catches',{id:id(),kind:'dragonball',index:i});assert.equal(r.player.dragonMask,(1<<(i+1))-1);assert.equal(r.player.summons,0);assert.equal(r.player.caught['dragonball:'+i],true);}
 const before=r.player.score;r=await call('catches',{id:id(),kind:'dragonball',index:2});assert.equal(r.player.dragonMask,63);assert.equal(r.player.score,before);
 const seventh={id:id(),kind:'dragonball',index:6};r=await call('catches',seventh);assert.equal(r.player.score,before+100000);assert.equal(r.player.dragonMask,0);assert.equal(r.player.summons,1);
 r=await call('catches',seventh);assert.equal(r.player.score,before+100000);assert.equal(r.player.summons,1);assert.equal(r.player.dragonMask,0);
 const record=r.player;r=await call('player');assert.deepEqual(r.player,record);assert.equal(Object.keys(r.player.caught).filter(k=>k.startsWith('dragonball:')).length,7);
 assert.equal((await call('catches',{id:id(),kind:'dragonball',index:7})).status,400);
 r=await call('catches',{id:id(),kind:'junk',index:2});assert.equal(r.player.caught['junk:2'],true);
 // Existing fish and kept chest records migrate once, including browser legacy imports.
 sqlite.prepare("UPDATE players SET caught = '', fish = ?, treasures = 1 WHERE id = ?").run(JSON.stringify({clownfish:{count:1,best:.3}}),r.player.id);
 r=await call('player');assert.equal(r.player.caught['fish:clownfish'],true);assert.equal(r.player.caught.treasure,true);
});

test('30% thunder failure costs exactly 5000 once, consumes charge and preserves collection',async()=>{
 cookie='';let r=await call('player',{name:'觸電測試'});r=await call('catches',{id:id(),kind:'monster',index:18,weight:100});const original=r.player;
 const request={id:id(),targets:[{kind:'fish',index:0,weight:.3}]};Math.random=()=>.29999;
 r=await call('storm',request);assert.equal(r.failed,true);assert.equal(r.points,-5000);assert.equal(r.player.score,original.score-5000);assert.equal(r.player.stormUses,1);assert.equal(r.player.earned,original.earned);assert.deepEqual(r.player.fish,original.fish);assert.deepEqual(r.results,[]);
 Math.random=()=>.99;r=await call('storm',request);assert.equal(r.failed,true);assert.equal(r.player.score,original.score-5000);assert.equal(r.player.stormUses,1);
 Math.random=()=>.30;r=await call('storm',{id:id(),targets:[]});assert.equal(r.failed,false);assert.equal(r.points,0);assert.equal(r.player.stormUses,2);Math.random=()=>.99;
});

test('map destination persists, retries cannot change it, and it does not award points',async()=>{
 const before=(await call('player')).player, event={id:id(),kind:'map',index:2};
 let r=await call('catches',event);assert.equal(r.status,200);assert.equal(r.player.realm,'moon');assert.equal(r.player.score,before.score);assert.equal(r.player.total,before.total);assert.equal(r.player.caught.map,true);
 r=await call('catches',{...event,index:3});assert.equal(r.player.realm,'moon');assert.equal((await call('player')).player.realm,'moon');
 assert.equal((await call('catches',{id:id(),kind:'map',index:TRAVEL_SCENES.length})).status,400);
});

test('server chest outcomes have exact 20/30/30/10/10 boundaries and retry once',async()=>{
 const oldRandom=Math.random;
 try{
  for(const [roll,outcome,points]of [[0,'map',0],[.19999,'map',0],[.2,'rick',-500],[.49999,'rick',-500],[.5,'coins',5000],[.79999,'coins',5000],[.8,'pistol',0],[.89999,'pistol',0],[.9,'hand',0],[.999,'hand',0]]){
   const before=(await call('player')).player;Math.random=()=>roll;
   const event={id:id(),kind:'treasure',index:0,version:2};let r=await call('catches',event);
   assert.equal(r.status,200);assert.equal(r.treasure.outcome,outcome);assert.equal(r.player.score,before.score+points);assert.equal(r.player.pistols,before.pistols+(outcome==='pistol'?1:0));assert.equal(r.player.hands,before.hands+(outcome==='hand'?1:0));
   if(outcome==='map'){assert.notEqual(r.player.realm,before.realm);assert.equal(r.player.caught.map,true);}
   if(outcome==='rick')assert.equal(r.player.realm,'sunny');
   const saved=r.player,treasure=r.treasure;Math.random=()=>.01;r=await call('catches',event);assert.deepEqual(r.player,saved);assert.deepEqual(r.treasure,treasure);
  }
 }finally{Math.random=oldRandom;}
});
test('pistol consumes once, damages only chosen player and persists private read-once notices',async()=>{
 const shooterCookie=cookie,shooter=(await call('player')).player;
 cookie='';let r=await call('player',{name:'被指定玩家'});const target=r.player,targetCookie=cookie;
 assert.equal((await call('shoot',{id:id(),targetId:shooter.id})).status,409);
 cookie=shooterCookie;assert.equal((await call('shoot',{id:id(),targetId:shooter.id})).status,400);
 assert.equal((await call('shoot',{id:id(),targetId:crypto.randomUUID()})).status,409);
 const event={id:id(),targetId:target.id};r=await call('shoot',event);assert.equal(r.status,200);assert.equal(r.player.pistols,shooter.pistols-1);assert.equal(r.player.score,shooter.score);
 const ammo=r.player.pistols;r=await call('shoot',event);assert.equal(r.player.pistols,ammo);
 cookie=targetCookie;r=await call('notices');assert.equal(r.notices.length,1);assert.equal(r.notices[0].name,shooter.name);assert.equal(r.player.score,Math.max(0,target.score-5000));const note=r.notices[0];
 assert.equal((await call('notices')).notices.length,1); // reading alone never loses notification
 assert.equal(note.animated,0);assert.deepEqual(note.shooterEquipment,shooter.equipment);
 cookie=shooterCookie;await call('notices',{events:[],animations:[{id:note.id,shooterId:note.shooterId}]});
 cookie=targetCookie;assert.equal((await call('notices')).notices[0].animated,0);
 r=await call('notices',{events:[],animations:[{id:note.id,shooterId:note.shooterId}]});
 assert.equal(r.notices[0].animated,1);assert.equal(r.player.score,Math.max(0,target.score-5000));
 r=await call('notices',{events:[],animations:[{id:note.id,shooterId:note.shooterId}]});
 assert.equal(r.notices.length,1);assert.equal(r.notices[0].animated,1);assert.equal(r.player.score,Math.max(0,target.score-5000));

 cookie=shooterCookie;await call('notices',{events:[{id:note.id,shooterId:note.shooterId}]});
 cookie=targetCookie;assert.equal((await call('notices')).notices.length,1); // other players cannot acknowledge
 r=await call('notices',{events:[{id:note.id,shooterId:note.shooterId}]});assert.equal(r.notices.length,0);assert.equal(r.player.score,Math.max(0,target.score-5000));
 cookie='';assert.equal((await call('shoot',event)).status,401);assert.equal((await call('notices')).status,401);
 cookie=shooterCookie;
});

test('consumable shop purchases are atomic/idempotent, cosmetics persist and rename consumes card',async()=>{
 let me=(await call('player')).player;
 sqlite.prepare('UPDATE players SET score=43000 WHERE id=?').run(me.id);
 let before=(await call('player')).player;
 const pistol={action:'buy',itemId:'pistol',id:id()};let r=await call('shop',pistol);assert.equal(r.status,200);assert.equal(r.player.score,23000);assert.equal(r.player.pistols,before.pistols+1);
 r=await call('shop',pistol);assert.equal(r.player.score,23000);assert.equal(r.player.pistols,before.pistols+1);
 assert.equal((await call('shop',{...pistol,itemId:'rename-card'})).status,409);
 const card={action:'buy',itemId:'rename-card',id:id()};r=await call('shop',card);assert.equal(r.player.score,13000);assert.equal(r.player.renameCards,1);r=await call('shop',card);assert.equal(r.player.renameCards,1);
 r=await call('shop',{action:'buy',itemId:'outfit-ninja'});assert.equal(r.player.equipment.outfit,'outfit-ninja');assert.equal(r.player.score,9000);
 r=await call('shop',{action:'buy',itemId:'hair-blue'});assert.equal(r.player.equipment.hair,'hair-blue');
 r=await call('shop',{action:'buy',itemId:'face-silly'});assert.equal(r.player.equipment.face,'face-silly');
 r=await call('shop',{action:'equip',itemId:'starter',category:'hair'});assert.equal(r.player.equipment.hair,undefined);assert.equal(r.player.equipment.outfit,'outfit-ninja');
 assert.equal((await call('player',{name:'免費改名繞過'})).status,409);
 const rename={id:id(),name:'改名後玩家'};r=await call('rename',rename);assert.equal(r.status,200);assert.equal(r.player.name,rename.name);assert.equal(r.player.renameCards,0);
 const tokens=r.player.score;r=await call('rename',rename);assert.equal(r.player.renameCards,0);assert.equal(r.player.score,tokens);
 assert.equal((await call('rename',{id:id(),name:'再改一次'})).status,409);
 assert.equal((await call('player',{name:rename.name})).status,200);
 sqlite.prepare('UPDATE players SET score=19999 WHERE id=?').run(me.id);assert.equal((await call('shop',{action:'buy',itemId:'pistol',id:id()})).status,409);
});
test('public broadcasts include both name snapshots and survive rename',async()=>{
 const shooterCookie=cookie,shooter=(await call('player')).player;cookie='';const target=(await call('player',{name:'跑馬燈目標'})).player;const targetCookie=cookie;
 cookie=shooterCookie;const event={id:id(),targetId:target.id};assert.equal((await call('shoot',event)).status,200);await call('shoot',event);
 cookie='';let feed=await call('broadcasts');assert.equal(feed.status,200);const entries=feed.events.filter(e=>e.id===event.id);assert.equal(entries.length,1);assert.equal(entries[0].shooter,shooter.name);assert.equal(entries[0].target,'跑馬燈目標');
 sqlite.prepare('UPDATE players SET name=? WHERE id=?').run('已改名目標',target.id);feed=await call('broadcasts');assert.equal(feed.events.find(e=>e.id===event.id).target,'跑馬燈目標');
 cookie=shooterCookie;
});

test('shared fish: one winner, lease release/expiry, isolated rooms, authoritative and exactly-once awards',async()=>{
 const {sharedPosition}=await import('../public/multiplayer.mjs');
 cookie='';const a=(await call('player',{name:'搶魚甲'})).player,ac=cookie,ca=id();
 cookie='';const b=(await call('player',{name:'搶魚乙'})).player,bc=cookie,cb=id();
 const payload=(client,extra={})=>({client,x:.5,hookX:.5,hookY:.5,state:'sinking',...extra});
 cookie=ac;let ar=await call('room',payload(ca));assert.equal(ar.fish.length,14);
 cookie=bc;let br=await call('room',payload(cb));assert.deepEqual(br.fish.map(f=>f.uid),ar.fish.map(f=>f.uid));assert.equal(br.players.length>=2,true);
 const f=ar.fish[0],pos=sharedPosition(f,Date.now()),at={hookX:pos.x,hookY:pos.y,action:'claim',uid:f.uid};
 cookie=ac;const claimed=await call('room',payload(ca,at));assert.equal(claimed.status,200);
 cookie=bc;assert.equal((await call('room',payload(cb,at))).status,409);
 const event={id:id(),kind:'fish',index:11,weight:999,shared:{uid:f.uid,claim:claimed.claim,client:ca}};
 assert.equal((await call('catches',event)).status,409);
 cookie=ac;const caught=await call('catches',event);assert.equal(caught.status,200);assert.equal(caught.player.score,catchPoints(f));assert.equal(caught.player.total,1);assert.equal(caught.player.fish[SPECIES[f.index].id].best,f.weight);
 assert.equal((await call('catches',event)).player.score,caught.player.score);assert.equal((await call('catches',{...event,id:id()})).status,409);
 br=await call('room',payload(ca));assert.equal(br.fish.some(x=>x.uid===f.uid),false);
 const f2=ar.fish[1],p2=sharedPosition(f2,Date.now());const c2=await call('room',payload(ca,{action:'claim',uid:f2.uid,hookX:p2.x,hookY:p2.y}));assert.equal(c2.status,200);
 await call('room',payload(ca,{action:'release',release:c2.claim}));
 cookie=bc;const c3=await call('room',payload(cb,{action:'claim',uid:f2.uid,hookX:p2.x,hookY:p2.y}));assert.equal(c3.status,200);
 sqlite.prepare('UPDATE room_fish SET lease=0 WHERE uid=?').run(f2.uid);
 cookie=ac;const c4=await call('room',payload(ca,{action:'claim',uid:f2.uid,hookX:p2.x,hookY:p2.y}));assert.equal(c4.status,200);
 await call('room',payload(ca,{action:'leave'}));assert.equal(sqlite.prepare('SELECT owner FROM room_fish WHERE uid=?').get(f2.uid).owner,null);
 sqlite.prepare("UPDATE players SET realm='moon' WHERE id=?").run(b.id);cookie=bc;const other=await call('room',payload(cb));assert.equal(other.realm,'moon');assert.equal(other.fish.some(x=>ar.fish.some(f=>f.uid===x.uid)),false);
 assert.equal((await call('room',payload(cb,at))).status,409);
 sqlite.prepare('UPDATE room_presence SET updated_at=0 WHERE player_id=?').run(b.id);cookie=ac;assert.equal((await call('room',payload(ca))).players.some(p=>p.id===b.id),false);
});

test('shared thunder consumes actual fish once; catch/clear races do not award missing fish',async()=>{
 cookie='';let r=await call('player',{name:'共享雷雲'});const player=r.player,client=id();sqlite.prepare('UPDATE players SET earned=10000 WHERE id=?').run(player.id);
 const snapshot=await call('room',{client});const f=snapshot.fish[0];
 const payload={id:id(),shared:true,targets:[{...f,weight:SPECIES[f.index].weight[0]}]};Math.random=()=>.99;
 r=await call('storm',payload);assert.equal(r.status,200);assert.equal(r.points,catchPoints(f));const score=r.player.score;assert.equal(r.player.total,1);assert.equal(r.results[0].uid,f.uid);
 r=await call('storm',payload);assert.equal(r.player.score,score);assert.equal(r.player.total,1);
 r=await call('storm',{...payload,id:id()});assert.equal(r.points,0);assert.equal(r.player.total,1);
 const f2=snapshot.fish[1];await call('room',{client,action:'clear',uids:[f2.uid]});r=await call('storm',{id:id(),shared:true,targets:[f2]});assert.equal(r.points,0);
 const f3=snapshot.fish[2];Math.random=()=>.1;r=await call('storm',{id:id(),shared:true,targets:[f3]});assert.equal(r.failed,true);assert.equal(r.points,-5000);assert.equal(sqlite.prepare('SELECT gone FROM room_fish WHERE uid=?').get(f3.uid).gone,0);Math.random=()=>.99;
});

test('a full shared thunder resolves all fish with one candidate read and returns stable victim IDs',async()=>{
 cookie='';let r=await call('player',{name:'整群雷擊'});const player=r.player,client=id();
 sqlite.prepare('UPDATE players SET earned=10000 WHERE id=?').run(player.id);
 const snapshot=await call('room',{client}),targets=snapshot.fish.slice(0,14);assert(targets.length>1);
 const database=globalThis.__gameTestEnv.DB,prepare=database.prepare;let reads=0;
 database.prepare=sql=>{if(/^SELECT .* FROM room_fish WHERE/.test(sql))reads++;return prepare(sql);};
 const payload={id:id(),shared:true,targets};
 try{r=await call('storm',payload);}finally{database.prepare=prepare;}
 assert.equal(r.status,200);assert.equal(reads,1);assert.equal(r.results.length,targets.length);
 assert.deepEqual(new Set(r.results.map(t=>t.uid)),new Set(targets.map(t=>t.uid)));
 assert.equal(r.points,targets.reduce((sum,t)=>sum+catchPoints(t),0));assert.equal(r.player.total,targets.length);
 const balance=r.player.score,again=await call('storm',payload);assert.equal(again.player.score,balance);assert.equal(again.player.stormUses,1);assert.deepEqual(again.results,r.results);
});

test('NPC quests count catches after acceptance once; rewards and saved map use are retry-safe',async()=>{
 cookie='';let r=await call('player',{name:'委託測試'});const player=r.player;sqlite.prepare("DELETE FROM room_fish WHERE realm='sunny'").run();sqlite.prepare("UPDATE players SET realm='sunny' WHERE id=?").run(player.id);
 Math.random=()=>.01;const accept={action:'accept',id:id()};r=await call('quests',accept);assert.equal(r.quest.target,0);assert.equal(r.quest.progress,0);assert.equal(r.quest.bonus,undefined);
 assert.equal((await call('quests',accept)).quest.id,r.quest.id);assert.equal((await call('quests',{action:'claim',id:accept.id})).status,409);
 const shared=await call('room',{client:id()}),f=shared.fish.find(f=>f.index===0),{sharedPosition}=await import('../public/multiplayer.mjs'),p=sharedPosition(f,Date.now()),client=id();
 const claim=await call('room',{client,state:'sinking',hookX:p.x,hookY:p.y,action:'claim',uid:f.uid});
 const sharedEvent={id:id(),kind:'fish',index:0,weight:f.weight,shared:{uid:f.uid,client,claim:claim.claim}};
 await call('catches',sharedEvent);await call('catches',sharedEvent);assert.equal((await call('quests',{action:'status'})).quest.progress,1);
 await call('catches',{id:id(),kind:'fish',index:1,weight:.2});assert.equal((await call('quests',{action:'status'})).quest.progress,1);
 for(let i=0;i<2;i++)await call('catches',{id:id(),kind:'fish',index:0,weight:.3});
 const before=(await call('player')).player.score;r=await call('quests',{action:'claim',id:accept.id});assert.equal(r.player.score,before+600);assert.equal(r.player.pistols,1);assert.equal(r.quest.bonus,'pistol');
 r=await call('quests',{action:'claim',id:accept.id});assert.equal(r.player.score,before+600);assert.equal(r.player.pistols,1);
 // A new quest never retroactively counts old catches.
 Math.random=()=>.04;r=await call('quests',{action:'accept',id:id()});assert.equal(r.quest.progress,0);const mapQuest=r.quest.id;
 for(let i=0;i<3;i++)await call('catches',{id:id(),kind:'fish',index:0,weight:.3});
 r=await call('quests',{action:'claim',id:mapQuest});assert.equal(r.player.maps,1);assert.equal(r.player.realm,'sunny');assert.equal(r.quest.bonus,'map');
 const use={action:'use-map',id:id()};r=await call('quests',use);assert.equal(r.player.maps,0);assert.notEqual(r.player.realm,'sunny');const realm=r.player.realm;
 assert.equal((await call('quests',use)).player.realm,realm);assert.equal((await call('quests',{action:'use-map',id:id()})).status,409);
 Math.random=()=>.99;
});

test('third hand transfers one missing ball once, consumes once, publishes names, and summons on seventh',async()=>{
 cookie='';let r=await call('player',{name:'龍珠收藏甲'});const a=r.player,ac=cookie;
 cookie='';r=await call('player',{name:'龍珠收藏乙'});const b=r.player,bc=cookie;
 sqlite.prepare('UPDATE players SET dragon_mask=64 WHERE id=?').run(b.id);
 cookie=ac;assert.equal((await call('steal',{id:id(),targetId:b.id})).status,409);
 sqlite.prepare('UPDATE players SET score=20000,dragon_mask=63 WHERE id=?').run(a.id);
 const buy={id:id(),action:'buy',itemId:'third-hand'};r=await call('shop',buy);assert.equal(r.player.hands,1);assert.equal(r.player.score,0);r=await call('shop',buy);assert.equal(r.player.hands,1);assert.equal(r.player.score,0);
 assert.equal((await call('steal',{id:id(),targetId:a.id})).status,400);
 const event={id:id(),targetId:b.id};r=await call('steal',event);assert.equal(r.status,200);assert.equal(r.theft.star,6);assert.equal(r.theft.summoned,1);assert.equal(r.player.hands,0);assert.equal(r.player.dragonMask,0);assert.equal(r.player.score,100000);assert.equal(r.player.summons,1);assert.equal(r.player.caught['dragonball:6'],undefined);
 r=await call('steal',event);assert.equal(r.player.score,100000);assert.equal(r.player.summons,1);assert.equal(r.player.hands,0);
 const broadcast=(await call('broadcasts')).events.find(e=>e.type==='steal'&&e.id===event.id);assert.equal(broadcast.shooter,a.name);assert.equal(broadcast.target,b.name);assert.equal(broadcast.star,6);
 cookie=bc;assert.equal((await call('player')).player.dragonMask,0);
 // Empty target, duplicate star, and missing player never consume a hand.
 sqlite.prepare('UPDATE players SET hands=2,dragon_mask=1 WHERE id=?').run(a.id);cookie=ac;
 assert.equal((await call('steal',{id:id(),targetId:b.id})).status,409);
 sqlite.prepare('UPDATE players SET dragon_mask=1 WHERE id=?').run(b.id);assert.equal((await call('steal',{id:id(),targetId:b.id})).status,409);
 assert.equal((await call('steal',{id:id(),targetId:id()})).status,409);assert.equal((await call('player')).player.hands,2);
 sqlite.prepare('UPDATE players SET dragon_mask=7 WHERE id=?').run(b.id);r=await call('steal',{id:id(),targetId:b.id});assert.ok([1,2].includes(r.theft.star));assert.equal(r.player.hands,1);assert.equal(r.player.dragonMask,1|(1<<r.theft.star));
 cookie=bc;assert.equal((await call('player')).player.dragonMask,7&~(1<<r.theft.star));
 const collection=await call('dragon-collections');assert.equal(collection.status,200);const target=collection.entries.find(p=>p.id===a.id);assert.deepEqual(Object.keys(target).sort(),['dragonMask','id','name']);
 const searchResponse=await gameApi(new Request('https://fishing.test/api/dragon-collections?search='+encodeURIComponent('龍珠收藏乙'),{headers:{Cookie:cookie}}),'dragon-collections');const search=await searchResponse.json();assert.equal(search.entries.length,1);assert.equal(search.entries[0].id,b.id);
 cookie='';assert.equal((await call('dragon-collections')).status,401);assert.equal((await call('steal',event)).status,401);
});

test('offline avatar snapshots animate and disappear online without immediate rewards',async()=>{
 const {botRealm,botSeed,botPose}=await import('../public/offline-bots.mjs');
 const maps=new Set(Array.from({length:200},(_,i)=>botRealm('offline-fixture-'+i)));assert.equal(maps.size,TRAVEL_SCENES.length);
 const phases=new Set(Array.from({length:26},(_,i)=>botPose(botSeed('sample'),i*1000).state));for(const phase of ['idle','casting','sinking','fight','landing'])assert.ok(phases.has(phase));
 assert.notEqual(botPose(15,0).x,botPose(15,2000).x);
 cookie='';const a=(await call('player',{name:'離線船長測試'})).player,ac=cookie;
 cookie='';const b=(await call('player',{name:'分身觀察員'})).player,bc=cookie;
 sqlite.prepare('UPDATE players SET realm=? WHERE id=?').run(botRealm(a.id),b.id);
 // Mark other accounts online so this fixture controls the local bot roster.
 sqlite.exec(`INSERT INTO room_presence(player_id,client,realm,x,hook_x,hook_y,state,updated_at) SELECT id,id,realm,'0.5','0.5','0.5','idle',9999999999999 FROM players WHERE id<>'${a.id}' ON CONFLICT(player_id) DO UPDATE SET updated_at=excluded.updated_at`);
 let r=await call('room',{client:id()});const bot=r.bots.find(p=>p.playerId===a.id);assert.ok(bot);assert.equal(bot.isBot,true);assert.equal(bot.name,a.name);assert.equal(bot.realm,botRealm(a.id));assert.equal(r.players.some(p=>p.id===a.id),false);
 const seed=bot.seed;assert.deepEqual(botPose(seed,r.now).state,bot.state);assert.equal((await call('room',{client:id()})).bots.find(p=>p.playerId===a.id).seed,seed);
 const before=sqlite.prepare('SELECT score,dragon_mask,total FROM players WHERE id=?').get(a.id);
 cookie=ac;const client=id();await call('room',{client});cookie=bc;r=await call('room',{client:id()});assert.equal(r.bots.some(p=>p.playerId===a.id),false);assert.equal(r.players.some(p=>p.id===a.id),true);
 cookie=ac;await call('room',{client,action:'leave'});cookie=bc;r=await call('room',{client:id()});assert.ok(r.bots.some(p=>p.playerId===a.id));
 assert.deepEqual(sqlite.prepare('SELECT score,dragon_mask,total FROM players WHERE id=?').get(a.id),before);
});

test('depth bomb consumes inventory once and atomically collects shared fish, penalties and item rewards',async()=>{
 cookie='';let r=await call('player',{name:'深水炸彈測試'});const me=r.player;
 assert.equal((await call('bomb',{id:id(),targets:[]})).status,409);
 sqlite.prepare("UPDATE players SET score=20000,realm='wafer',dragon_mask=63 WHERE id=?").run(me.id);
 const purchase={id:id(),action:'buy',itemId:'depth-bomb'};r=await call('shop',purchase);assert.equal(r.player.score,15000);assert.equal(r.player.bombs,1);assert.equal((await call('shop',purchase)).player.bombs,1);
 const client=id(),room=await call('room',{client}),fish=room.fish[0];
 const targets=[fish,{kind:'junk',index:0},{kind:'swimmer',index:0,form:'gold'},{kind:'swimmer',index:1,form:'blue'},{kind:'map',index:0},{kind:'dragonball',index:6},{kind:'treasure',index:0}];
 Math.random=()=>.6;const event={id:id(),targets};r=await call('bomb',event);assert.equal(r.status,200);const expected=catchPoints(fish)-100-1000+1000+100000+5000;assert.equal(r.points,expected);assert.equal(r.player.score,15000+expected);assert.equal(r.player.bombs,0);assert.equal(r.player.maps,1);assert.equal(r.player.dragonMask,0);assert.equal(r.player.summons,1);assert.equal(r.player.caught['fish:'+SPECIES[fish.index].id],undefined);assert.equal(r.player.stormUses,0);assert.equal(r.player.earned,0);
 assert.equal(sqlite.prepare('SELECT gone FROM room_fish WHERE uid=?').get(fish.uid).gone>0,true);const saved=r.player;
 Math.random=()=>.99;r=await call('bomb',event);assert.deepEqual(r.player,saved);assert.equal(r.results.find(t=>t.kind==='treasure').outcome,'coins');
 sqlite.prepare('UPDATE players SET bombs=1 WHERE id=?').run(me.id);r=await call('bomb',{id:id(),targets:[fish]});assert.equal(r.points,0);assert.equal(r.player.total,1);
 assert.equal((await call('bomb',{id:id(),targets:[{kind:'junk',index:0},{kind:'junk',index:0}]})).status,400);
 // Mission bomb roll occupies exactly .07 <= roll < .17 and rewards only once.
 Math.random=()=>.07;r=await call('quests',{action:'accept',id:id()});const quest=r.quest;sqlite.prepare('UPDATE quests SET progress=goal WHERE player_id=?').run(me.id);r=await call('quests',{action:'claim',id:quest.id});assert.equal(r.quest.bonus,'bomb');assert.equal(r.player.bombs,1);assert.equal((await call('quests',{action:'claim',id:quest.id})).player.bombs,1);Math.random=()=>.99;
});

test('ramming validates proximity, releases both lines, cools down, and supports offline bots without scoring',async()=>{
 const {botRealm,botPose,botSeed}=await import('../public/offline-bots.mjs');
 cookie='';const a=(await call('player',{name:'撞船甲'})).player,ac=cookie,ca=id();cookie='';const b=(await call('player',{name:'撞船乙'})).player,bc=cookie,cb=id();
 await call('room',{client:cb,x:.55});cookie=ac;await call('room',{client:ca,x:.5});
 assert.equal((await call('room',{client:ca,x:.1,velocity:.19,action:'ram',id:id(),targetId:b.id})).status,409);
 const event={client:ca,x:.5,velocity:.19,action:'ram',id:id(),targetId:b.id};const r=await call('room',event);assert.equal(r.status,200);assert.equal(r.hit.direction,1);assert.ok(Number(r.hit.x)>.55);
 assert.equal((await call('room',event)).hit.id,r.hit.id);assert.equal((await call('room',{...event,id:id()})).status,409);
 cookie=bc;const room=await call('room',{client:cb,x:.55});assert.ok(room.impacts.some(h=>h.id===r.hit.id));assert.equal((await call('player')).player.score,0);
 await call('room',{client:cb,action:'leave'});cookie=ac;sqlite.prepare('UPDATE players SET realm=? WHERE id=?').run(botRealm(b.id),a.id);sqlite.prepare('UPDATE rams SET created_at=0').run();const position=botPose(botSeed(b.id),Date.now()).x;
 const hit=await call('room',{client:ca,x:position,velocity:.19,action:'ram',id:id(),targetId:'bot:'+b.id});assert.equal(hit.status,200);assert.equal((await call('player')).player.score,0);
 cookie=bc;await call('room',{client:cb});cookie=ac;assert.equal((await call('room',{client:ca,x:position,velocity:.19,action:'ram',id:id(),targetId:'bot:'+b.id})).status,409);
});

test('offline income uses server minutes, caps each absence and cannot be claimed twice',async()=>{
 const realNow=Date.now;let now=realNow();Date.now=()=>now;
 try{
  cookie='';let r=await call('player',{name:'離線釣客'});const playerId=r.player.id;
  const initial=now;
  now=initial+74999;r=await call('leaderboard');assert.equal(r.me.score,0);
  now=initial+75000;r=await call('leaderboard');assert.equal(r.me.score,50);
  r=await call('leaderboard');assert.equal(r.me.score,50);
  now=initial+615000;r=await call('leaderboard');assert.equal(r.me.score,500);
  now=initial+86400000;r=await call('leaderboard');assert.equal(r.me.score,24000);
  now+=86400000;r=await call('leaderboard');assert.equal(r.me.score,24000);
  r=await call('player');assert.equal(r.player.score,24000);assert.equal(r.player.offlineTotal,24000);assert.equal(r.player.total,480);
  assert.deepEqual(r.player.caught,{});assert.deepEqual(r.player.fish,{});assert.equal(r.player.earned,0);
  r=await call('player');assert.equal(r.player.score,24000);
  // Active room heartbeat resets the anchor; ranking reads do not.
  const client=id();for(let i=0;i<5;i++){now+=10000;assert.equal((await call('room',{client,x:.5})).status,200);}
  r=await call('leaderboard');assert.equal(r.me.score,24000);
  now+=135000;await call('room',{client,x:.5});
  r=await call('player');assert.equal(r.player.score,24100);assert.equal(r.player.total,482);
  // An unrelated account's return cannot reset this player's offline timer.
  const savedCookie=cookie;cookie='';await call('player',{name:'另一位釣客'});now+=75000;
  await call('leaderboard');cookie=savedCookie;r=await call('player');assert.equal(r.player.score,24150);
  // Pre-update accounts opt in on their next visit, with no retroactive windfall.
  sqlite.prepare('UPDATE players SET offline_since=0,offline_paid=0 WHERE id=?').run(playerId);
  now+=86400000;r=await call('player');assert.equal(r.player.score,24150);
 }finally{Date.now=realNow;}
});

test('dungeon admission, combat and dragon choice are charged/awarded once',async()=>{
 cookie='';let r=await call('player',{name:'遠征船長'});const pid=r.player.id;
 assert.equal((await call('dungeon',{id:id(),action:'enter',boss:0})).status,409);
 sqlite.prepare('UPDATE players SET score=300000,earned=10000 WHERE id=?').run(pid);
 const entry={id:id(),action:'enter',boss:0};r=await call('dungeon',entry);assert.equal(r.player.score,200000);assert.equal(r.run.boss,0);
 r=await call('dungeon',entry);assert.equal(r.player.score,200000);
 r=await call('dungeon',{id:id(),action:'enter',boss:1});assert.equal(r.run.id,entry.id);assert.equal(r.player.score,200000);
 sqlite.prepare('UPDATE dungeon_runs SET beat=? WHERE player_id=?').run(Date.now()-1200,pid);
 const strike={id:id(),action:'strike',runId:entry.id,step:0};r=await call('dungeon',strike);assert.equal(r.outcome,'hit');assert.equal(r.run.progress,1);
 r=await call('dungeon',strike);assert.equal(r.run.progress,1);
 assert.equal((await call('dungeon',{...strike,id:id()})).status,409);
 // A boss in the final round is caught on rolls below .20 only.
 sqlite.prepare('UPDATE dungeon_runs SET progress=7,beat=? WHERE player_id=?').run(Date.now()-1200,pid);Math.random=()=>.19999;
 const win={id:id(),action:'strike',runId:entry.id,step:1};r=await call('dungeon',win);assert.equal(r.run.status,'won');assert.equal(r.player.score,400000);assert.equal(r.player.caught['boss:0'],true);
 r=await call('dungeon',win);assert.equal(r.player.score,400000);
 r=await call('dungeon',{id:id(),action:'enter',boss:2});assert.equal(r.run.id,entry.id);assert.equal(r.player.score,400000);
 sqlite.prepare('UPDATE players SET dragon_mask=63 WHERE id=?').run(pid);
 const choice={id:id(),action:'claim',runId:entry.id,star:6};r=await call('dungeon',choice);assert.equal(r.player.score,500000);assert.equal(r.player.summons,1);assert.equal(r.player.dragonMask,0);assert.equal(r.run.choice,6);
 r=await call('dungeon',choice);assert.equal(r.player.score,500000);assert.equal(r.player.summons,1);
 r=await call('dungeon',{...choice,id:id(),star:0});assert.equal(r.player.dragonMask,0);
 // New run, failed final capture exactly at .20.
 r=await call('dungeon',{id:id(),action:'enter',boss:4});const run2=r.run.id;assert.equal(r.player.score,400000);
 sqlite.prepare('UPDATE dungeon_runs SET progress=7,beat=? WHERE player_id=? AND id=?').run(Date.now()-850,pid,run2);Math.random=()=>.20;
 r=await call('dungeon',{id:id(),action:'strike',runId:run2,step:0});assert.equal(r.outcome,'escaped');assert.equal(r.run.status,'lost');assert.equal(r.player.score,400000);
 assert.equal((await call('dungeon',{id:id(),action:'claim',runId:run2,star:2})).status,409);
 // Shock consumes one charge, costs 5000, damages self and never the boss.
 r=await call('dungeon',{id:id(),action:'enter',boss:3});const run3=r.run.id;
 sqlite.prepare('UPDATE dungeon_runs SET beat=? WHERE player_id=? AND id=?').run(Date.now()-1400,pid,run3);Math.random=()=>.99;
 const shock={id:id(),action:'storm',runId:run3,step:0};r=await call('dungeon',shock);assert.equal(r.outcome,'shock');assert.equal(r.player.score,295000);assert.equal(r.run.progress,0);assert.equal(r.run.hull,2);assert.equal(r.player.stormUses,1);
 r=await call('dungeon',shock);assert.equal(r.player.score,295000);assert.equal(r.player.stormUses,1);assert.equal(r.run.hull,2);
 sqlite.prepare('UPDATE dungeon_runs SET expires=? WHERE player_id=? AND id=?').run(Date.now()-1,pid,run3);r=await call('dungeon');assert.equal(r.run.status,'lost');assert.equal(r.player.score,295000);
 const priorCookie=cookie;cookie='';assert.equal((await call('dungeon')).status,401);cookie=priorCookie;
 Math.random=()=>.99;
});

for(const shared of [false,true])test(`${shared?'shared':'local'} successful thunder unlocks only hit NPC forms; failed, unfunded and replayed events cannot unlock`,async()=>{
 cookie='';let r=await call('player',{name:shared?'多人雷擊圖鑑':'雷擊圖鑑測試'});const player=r.player;
 const existing={'fish:sardine':true};
 sqlite.prepare('UPDATE players SET earned=4000,score=10000,caught=? WHERE id=?').run(JSON.stringify(existing),player.id);
 const fish=shared?(await call('room',{client:id()})).fish[0]:{kind:'fish',index:0,weight:.3};
 const targets=[fish,{kind:'swimmer',index:0,form:'gold'},{kind:'swimmer',index:1,form:'blue'},{kind:'visitor',index:0}];
 const event={id:id(),shared,targets};
 const otherTargets=[{kind:'swimmer',index:0,form:'normal'},{kind:'swimmer',index:1,form:'ultra'},{kind:'visitor',index:1}];
 const oldRandom=Math.random;
 try{
  Math.random=()=>.99;r=await call('storm',event);
  assert.equal(r.status,200);assert.equal(r.failed,false);
  assert.equal(r.points,targets.reduce((sum,t)=>sum+catchPoints(t),0));
  assert.equal(r.player.score,10000+r.points);assert.equal(r.player.earned,4000);assert.equal(r.player.stormUses,1);
  const unlocked={...existing,'swimmer:0:gold':true,'swimmer:1:blue':true,'visitor:0':true};
  assert.deepEqual(r.player.caught,unlocked);const saved=r.player;
  // A replay cannot add new forms or a different visitor to the stored hit list.
  r=await call('storm',{...event,targets:otherTargets});assert.deepEqual(r.player,saved);
  const failed={id:id(),shared,targets:otherTargets};Math.random=()=>.1;r=await call('storm',failed);
  assert.equal(r.failed,true);assert.deepEqual(r.results,[]);assert.deepEqual(r.player.caught,unlocked);
  assert.equal(r.player.score,saved.score-5000);assert.equal(r.player.stormUses,2);
  Math.random=()=>.99;r=await call('storm',failed);assert.equal(r.failed,true);assert.deepEqual(r.player.caught,unlocked);assert.equal(r.player.stormUses,2);
  // Ultra instinct gives zero Token but is still a successful NPC hit.
  r=await call('storm',{...failed,id:id()});assert.equal(r.failed,false);assert.equal(r.points,100);
  assert.deepEqual(r.player.caught,{...unlocked,'swimmer:0:normal':true,'swimmer:1:ultra':true,'visitor:1':true});
  assert.equal(r.player.earned,4000);assert.equal(r.player.stormUses,3);assert.deepEqual((await call('player')).player.caught,r.player.caught);
  // No charge means no event and no additional card, even with valid NPC data.
  sqlite.prepare('UPDATE players SET earned=0 WHERE id=?').run(player.id);
  const denied=await call('storm',{id:id(),shared,targets:[{kind:'swimmer',index:0,form:'ultra'}]});assert.equal(denied.status,409);
  assert.deepEqual((await call('player')).player.caught,r.player.caught);
 }finally{Math.random=oldRandom;}
});

test('all shared habitats repair legacy fish, expose only local populations, and create local NPC quests',async()=>{
 const {TRAVEL_SCENES,habitatFish,fishAllowedInRealm}=await import('../public/engine.mjs');
 cookie='';const player=(await call('player',{name:'十二地圖生態測試'})).player,client=id();
 const saved={score:123456,fish:JSON.stringify({clownfish:{count:5,best:.3}}),caught:JSON.stringify({'fish:clownfish':true})};
 sqlite.prepare('UPDATE players SET score=?,fish=?,caught=? WHERE id=?').run(saved.score,saved.fish,saved.caught,player.id);
 const stray={kind:'fish',uid:id(),index:0,weight:.3,born:Date.now(),start:.5,depth:.5,speed:.03,phase:0};
 sqlite.prepare("INSERT OR REPLACE INTO room_fish(realm,slot,uid,data) VALUES('cat',0,?,?)").run(stray.uid,JSON.stringify(stray));
 for(const scene of TRAVEL_SCENES){
  sqlite.prepare('UPDATE players SET realm=? WHERE id=?').run(scene.id,player.id);
  // Clear only transient cooldowns to inspect a full population.
  sqlite.prepare('UPDATE room_fish SET gone=1 WHERE realm=? AND gone>0').run(scene.id);
  const room=await call('room',{client});assert.equal(room.status,200);assert.equal(room.fish.length,scene.id==='sunny'?14:12);
  assert(room.fish.every(f=>fishAllowedInRealm(f.index,scene.id)));assert(room.fish.every(f=>!SPECIES[f.index].king));
  sqlite.prepare('DELETE FROM quests WHERE player_id=?').run(player.id);
  const q=await call('quests',{action:'accept',id:id()});assert(habitatFish(scene.id).includes(q.quest.target));
 }
 const after=(await call('player')).player;assert.equal(after.score,saved.score);assert.equal(after.caught['fish:clownfish'],true);assert.equal(after.fish.clownfish.count,5);
});
test('a shared king has one spawn, owner, fixed award and unlock; expiry and map travel stay atomic',async()=>{
 const {habitatKing,TRAVEL_SCENES}=await import('../public/engine.mjs'),{sharedPosition}=await import('../public/multiplayer.mjs');
 cookie='';const a=(await call('player',{name:'魚王釣手甲'})).player,ac=cookie,ca=id();
 cookie='';const b=(await call('player',{name:'魚王釣手乙'})).player,bc=cookie,cb=id();
 sqlite.prepare("UPDATE players SET realm='moon' WHERE id IN (?,?)").run(a.id,b.id);
 const payload=(client,more={})=>({client,state:'sinking',...more});
 cookie=ac;await call('room',payload(ca));sqlite.prepare("UPDATE habitat_cycles SET next_king_at=0 WHERE realm='moon'").run();
 try{
  Math.random=()=>.019999;let r=await call('room',payload(ca));const king=r.fish.find(f=>f.index===habitatKing('moon'));assert(king);assert.equal(r.fish.length,13);
  cookie=bc;const other=await call('room',payload(cb));assert.equal(other.fish.filter(f=>SPECIES[f.index].king).length,1);assert(other.fish.some(f=>f.uid===king.uid));
  const p=sharedPosition(king,Date.now()),at={action:'claim',uid:king.uid,hookX:p.x,hookY:p.y};cookie=ac;const won=await call('room',payload(ca,at));assert.equal(won.status,200);cookie=bc;assert.equal((await call('room',payload(cb,at))).status,409);
  // A king already hooked can finish after its ambient 30-second deadline.
  sqlite.prepare("UPDATE room_fish SET data=json_set(data,'$.expires',0) WHERE uid=?").run(king.uid);cookie=ac;r=await call('room',payload(ca,{claim:won.claim}));assert(r.fish.some(f=>f.uid===king.uid));
  const event={id:id(),kind:'fish',index:king.index,weight:king.weight,shared:{uid:king.uid,client:ca,claim:won.claim}};
  const caught=await call('catches',event);assert.equal(caught.player.score,15000);assert.equal(caught.player.caught['fish:lunar-whale'],true);assert.equal((await call('catches',event)).player.score,15000);
  sqlite.prepare("UPDATE habitat_cycles SET next_king_at=0 WHERE realm='moon'").run();Math.random=()=>0;r=await call('room',payload(ca));const next=r.fish.find(f=>SPECIES[f.index].king);assert(next&&next.uid!==king.uid);
  sqlite.prepare("UPDATE room_fish SET data=json_set(data,'$.expires',0),lease=0 WHERE uid=?").run(next.uid);r=await call('room',payload(ca));assert(!r.fish.some(f=>SPECIES[f.index].king));
  sqlite.prepare("UPDATE habitat_cycles SET next_king_at=0 WHERE realm='moon'").run();Math.random=()=>.02;r=await call('room',payload(ca));assert(!r.fish.some(f=>SPECIES[f.index].king));
  // Twelve destinations include hell and returning to sunny, and old collections survive.
  for(const realm of ['hell','sunny']){const index=TRAVEL_SCENES.findIndex(s=>s.id===realm);const moved=await call('catches',{id:id(),kind:'map',index});assert.equal(moved.player.realm,realm);assert.equal(moved.player.score,15000);assert.equal(moved.player.caught['fish:lunar-whale'],true);}
 }finally{Math.random=()=>.99;}
});

test('dungeon delayed presses use the input frame, reject invalid times without hull loss, and replay exactly once',async()=>{
 const realNow=Date.now;let now=realNow();Date.now=()=>now;
 try{
  cookie='';let r=await call('player',{name:'延遲收線測試'});const pid=r.player.id;
  sqlite.prepare('UPDATE players SET score=1000000 WHERE id=?').run(pid);
  for(let boss=0;boss<5;boss++){
   const entry={id:id(),action:'enter',boss};r=await call('dungeon',entry);assert.equal(r.status,200);assert.equal(r.receivedAt,now);
   const run=r.run,period=[2400,1900,2200,2800,1700][boss],pressedAt=run.beat+period/2;now=pressedAt+600;
   const payload={id:id(),action:'strike',runId:run.id,step:0,pressedAt};
   r=await call('dungeon',payload);assert.equal(r.outcome,'hit');assert.equal(r.run.progress,1);assert.equal(r.run.hull,3);
   now+=2000;r=await call('dungeon',payload);assert.equal(r.outcome,'hit');assert.equal(r.run.progress,1);assert.equal(r.run.hull,3);
   for(const at of [now-1501,now+151]){
    const denied=await call('dungeon',{...payload,id:id(),step:1,pressedAt:at});assert.equal(denied.status,409);
    r=await call('dungeon');assert.equal(r.run.step,1);assert.equal(r.run.hull,3);
   }
   r=await call('dungeon',{id:id(),action:'leave',runId:run.id,step:1});assert.equal(r.run.status,'lost');
  }
 }finally{Date.now=realNow;}
});

// GM access uses server-only fixture credentials; no production secret is kept here.
const fixtureCredentials={account:'fixture-gm',password:'fixture pass'};
async function asSession(session,route,payload,headers={}){
 const response=await gameApi(new Request('https://fishing.test/api/'+route,{method:payload?'POST':'GET',headers:{'Content-Type':'application/json',Cookie:session,...headers},...(payload?{body:JSON.stringify(payload)}:{})}),route.split('?')[0]);
 return {status:response.status,cookie:response.headers.get('set-cookie'),...await response.json()};
}
async function gmLogin(ordinary=''){
 Object.assign(globalThis.__gameTestEnv,{GM_ACCOUNT:fixtureCredentials.account,GM_PASSWORD:fixtureCredentials.password});
 const result=await asSession(ordinary,'gm',{action:'login',...fixtureCredentials});assert.equal(result.status,200);
 return {session:ordinary+(ordinary?'; ':'')+result.cookie.split(';')[0],cookie:result.cookie};
}
function assertUnlimited(player){
 assert.equal(player.isGm,true);
 for(const field of ['score','earned','pistols','renameCards','maps','hands','bombs'])assert.equal(player[field],1000000000,field);
 assert.equal(player.stormUses,0);assert.equal(player.offlineTotal,0);
 const row=sqlite.prepare('SELECT * FROM players WHERE id=?').get(player.id);
 for(const field of ['score','earned','pistols','rename_cards','maps','hands','bombs'])assert.equal(row[field],1000000000,field);
 assert.equal(row.offline_since,0);assert.equal(row.storm_uses,0);
}
test('GM login authenticates exact spaced password, protects account switching, expires and restores the ordinary cookie',async()=>{
 cookie='';const original=(await call('player',{name:'管理登入測試'})).player,ordinary=cookie;
 assert.equal((await asSession(ordinary,'gm',{action:'realm',realm:'moon',isGm:true})).status,403);
 assert.equal((await asSession(ordinary,'gm',{action:'login',...fixtureCredentials})).status,503);
 Object.assign(globalThis.__gameTestEnv,{GM_ACCOUNT:fixtureCredentials.account,GM_PASSWORD:fixtureCredentials.password});
 assert.equal((await asSession(ordinary,'gm',{action:'login',...fixtureCredentials,password:'fixturepass'})).status,401);
 assert.equal((await asSession(ordinary,'gm',{action:'login',...fixtureCredentials},{Origin:'https://other.test'})).status,403);
 const login=await gmLogin(ordinary),session=login.session;
 assert.match(login.cookie,/HttpOnly/);assert.match(login.cookie,/Secure/);assert.match(login.cookie,/SameSite=Strict/);
 const gm=(await asSession(session,'player')).player;assertUnlimited(gm);assert.notEqual(gm.id,original.id);
 const rawToken=login.cookie.split(';')[0].split('=')[1];assert.match(rawToken,/^[a-f0-9]{64}$/);
 assert.equal(sqlite.prepare('SELECT 1 FROM gm_sessions WHERE session_hash=?').get(rawToken),undefined);
 assert.equal((await asSession('angus_player='+rawToken,'player')).player,null);
 let r=await asSession(session,'shop',{action:'buy',itemId:'pistol',id:id()},{'X-Angus-Player':original.id});assert.equal(r.status,409);assert.equal(r.code,'IDENTITY_CHANGED');
 assert.equal((await asSession(ordinary,'player')).player.score,original.score);
 r=await asSession(session,'gm',{action:'logout'});assert.match(r.cookie,/Max-Age=0/);
 assert.equal((await asSession(ordinary,'player')).player.id,original.id);
 r=await asSession(session,'shop',{action:'buy',itemId:'pistol',id:id()});assert.equal(r.status,401);assert.equal(r.code,'GM_SESSION_EXPIRED');
 const again=await gmLogin(ordinary);sqlite.prepare('UPDATE gm_sessions SET expires=0').run();
 assert.equal((await asSession(again.session,'gm',{action:'realm',realm:'moon'})).status,401);
 assert.equal((await asSession(ordinary,'player')).player.realm,original.realm);
});

test('GM brute-force limit and concurrent resource changes cannot grant ordinary accounts privileges',async()=>{
 const headers={'CF-Connecting-IP':'203.0.113.44'};
 for(let i=0;i<10;i++)assert.equal((await asSession('','gm',{action:'login',account:'unknown',password:'wrong'},headers)).status,401);
 assert.equal((await asSession('','gm',{action:'login',...fixtureCredentials},headers)).status,429);
 assert.equal((await asSession('angus_gm=forged','player')).status,401);
 const {session}=await gmLogin();const gm=(await asSession(session,'player')).player;
 sqlite.prepare('UPDATE players SET score=0,earned=0,storm_uses=9000,pistols=0,hands=0,maps=0,bombs=0,rename_cards=0,offline_since=1,offline_total=300 WHERE id=?').run(gm.id);
 assertUnlimited((await asSession(session,'player')).player);
 cookie='';const ordinary=(await call('player',{name:'不能假冒GM',isGm:true,score:1e9})).player;
 assert.equal(ordinary.isGm,false);assert.equal(ordinary.score,0);
 assert.equal((await call('gm',{action:'realm',realm:'moon',isGm:true})).status,403);
});

test('GM resources stay unlimited through spending, penalties, fish catches, maps and dungeon entry',async()=>{
 const {session}=await gmLogin();let r=await asSession(session,'player');assertUnlimited(r.player);const gmId=r.player.id;
 const request=payload=>asSession(session,payload.route,payload.body);
 for(const payload of [
  {route:'shop',body:{action:'buy',itemId:'pistol',id:id()}},
  {route:'shop',body:{action:'buy',itemId:'depth-bomb',id:id()}},
  {route:'shop',body:{action:'buy',itemId:'third-hand',id:id()}},
  {route:'shop',body:{action:'buy',itemId:'rename-card',id:id()}},
  {route:'shop',body:{action:'buy',itemId:'hook-dragon'}},
  {route:'catches',body:{id:id(),kind:'fish',index:0,weight:.3}},
  {route:'catches',body:{id:id(),kind:'swimmer',index:0,form:'gold'}},
  {route:'quests',body:{id:id(),action:'use-map'}},
  {route:'bomb',body:{id:id(),targets:[]}},
  {route:'storm',body:{id:id(),targets:[]}}
 ]){r=await request(payload);assert.equal(r.status,200,JSON.stringify(r));assertUnlimited(r.player);}
 Math.random=()=>.1;r=await asSession(session,'storm',{id:id(),targets:[]});Math.random=()=>.99;assert.equal(r.failed,true);assertUnlimited(r.player);
 r=await asSession(session,'dungeon',{id:id(),action:'enter',boss:0});assert.equal(r.status,200);assertUnlimited(r.player);
 const run=r.run;assert.equal((await asSession(session,'gm',{action:'realm',realm:'moon'})).status,409);
 r=await asSession(session,'dungeon',{id:id(),action:'leave',runId:run.id,step:run.step});assert.equal(r.status,200);assertUnlimited(r.player);
 assert(TRAVEL_SCENES.some(scene=>scene.id==='mist-bay'));
 for(const scene of TRAVEL_SCENES){r=await asSession(session,'gm',{action:'realm',realm:scene.id});assert.equal(r.status,200);assert.equal(r.player.realm,scene.id);assertUnlimited(r.player);}
 assert.equal((await asSession(session,'gm',{action:'realm',realm:'nonexistent'})).status,400);
 assert.equal(sqlite.prepare('SELECT offline_total FROM players WHERE id=?').get(gmId).offline_total,0);
});

test('GM stays absent from every public roster, rank, dragon list and offline bot; shared claims remain anonymous',async()=>{
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player,gmClient=id();
 await asSession(session,'gm',{action:'realm',realm:'sunny'});await asSession(session,'room',{client:gmClient});
 assert.equal((await asSession(session,'leaderboard')).me,null);
 cookie='';const normal=(await call('player',{name:'隱身觀察員'})).player,normalSession=cookie,client=id();
 for(const realm of ['sunny','moon','hell']){
  await asSession(session,'gm',{action:'realm',realm});await asSession(session,'room',{client:gmClient});
  sqlite.prepare('UPDATE players SET realm=? WHERE id=?').run(realm,normal.id);
  const room=await asSession(normalSession,'room',{client});assert.equal(room.status,200);
  assert(!room.players.some(p=>p.id===gm?.id));assert(!room.bots.some(p=>p.playerId===gm.id));
  const axes=room.world.filter(f=>f.kind==='axe');assert(axes.length>=1);assert(axes.every(f=>f.index===0||f.index===1));
  const gmView=await asSession(session,'room',{client:gmClient});assert.deepEqual(gmView.world.filter(f=>f.kind==='axe').map(f=>f.uid),axes.map(f=>f.uid));
  assert(!JSON.stringify(room).includes(gm.id));
 }
 const rank=await asSession(normalSession,'leaderboard');assert(!rank.entries.some(p=>p.id===gm?.id));
 const self=sqlite.prepare('SELECT fishing_xp+job_xp AS xp,created_at FROM players WHERE id=?').get(normal.id);
 const expectedRank=sqlite.prepare('SELECT COUNT(*)+1 AS n FROM players WHERE is_gm=0 AND (fishing_xp+job_xp>? OR (fishing_xp+job_xp=? AND (created_at<? OR (created_at=? AND id<?))))').get(self.xp,self.xp,self.created_at,self.created_at,normal.id).n;
 assert.equal(rank.me.rank,expectedRank);
 const dragons=await asSession(normalSession,'dragon-collections?search=GM');assert(!dragons.entries.some(p=>p.id===gm?.id));
 const snapshot=await asSession(session,'room',{client:gmClient}),f=snapshot.fish[0],pos=sharedPosition(f,Date.now());
 const claim=await asSession(session,'room',{client:gmClient,action:'claim',uid:f.uid,state:'sinking',hookX:pos.x,hookY:pos.y});assert.equal(claim.status,200);
 const view=await asSession(normalSession,'room',{client});assert.equal(view.fish.find(x=>x.uid===f.uid).owner,'occupied');assert(!JSON.stringify(view).includes(gm.id));
 await asSession(session,'room',{client:gmClient,action:'leave'});
 const offline=await asSession(normalSession,'room',{client});assert(!offline.bots.some(p=>p.playerId===gm.id));
 sqlite.prepare('UPDATE players SET pistols=1,hands=1 WHERE id=?').run(normal.id);
 assert.equal((await asSession(normalSession,'shoot',{id:id(),targetId:gm.id})).status,409);
 assert.equal((await asSession(normalSession,'steal',{id:id(),targetId:gm.id})).status,409);
 assert.equal((await asSession(normalSession,'room',{client,action:'ram',id:id(),targetId:gm.id,velocity:.1})).status,409);
});

test('GM pistol and third hand work indefinitely without exposing the GM name or equipment in public feeds',async()=>{
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player;
 cookie='';const target=(await call('player',{name:'GM道具目標'})).player,normalSession=cookie;
 sqlite.prepare("UPDATE players SET equipment=?,name='隱身GM測試' WHERE id=?").run(JSON.stringify({hair:'hair-silver'}),gm.id);
 sqlite.prepare('UPDATE players SET dragon_mask=3 WHERE id=?').run(target.id);sqlite.prepare('UPDATE players SET dragon_mask=0 WHERE id=?').run(gm.id);
 const shot={id:id(),targetId:target.id};let r=await asSession(session,'shoot',shot);assert.equal(r.status,200);assertUnlimited(r.player);
 r=await asSession(session,'shoot',shot);assertUnlimited(r.player);
 const notes=await asSession(normalSession,'notices');assert.equal(notes.player.score,Math.max(0,target.score-5000));assert.equal(notes.notices[0].name,'神祕訪客');assert.deepEqual(notes.notices[0].shooterEquipment,{});
 const theft={id:id(),targetId:target.id};r=await asSession(session,'steal',theft);assert.equal(r.status,200);assertUnlimited(r.player);
 r=await asSession(session,'steal',theft);assertUnlimited(r.player);
 const feed=await asSession(normalSession,'broadcasts');assert(!feed.events.some(e=>e.shooterId===gm.id));assert(!JSON.stringify(feed).includes('隱身GM測試'));
 sqlite.prepare("UPDATE players SET name='GM' WHERE id=?").run(gm.id);
});

test('GM gifting requires a valid server session, selects the exact recipient, and is idempotent',async()=>{
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player;
 cookie='';const a=(await call('player',{name:'同名贈送測試'})).player,aSession=cookie;
 cookie='';const b=(await call('player',{name:'同名贈送測試'})).player,bSession=cookie;
 const event={action:'gift',id:id(),targetId:b.id,amount:25000};
 assert.equal((await asSession('', 'gm',event)).status,403);
 assert.equal((await asSession(aSession,'gm',{...event,isGm:true})).status,403);
 assert.equal((await asSession(aSession,'gm',{action:'players'})).status,403);
 assert.equal((await asSession(session,'gm',event,{'X-Angus-Player':a.id})).status,409);
 assert.equal((await asSession(session,'gm',event,{Origin:'https://other.test'})).status,403);
 const people=await asSession(session,'gm',{action:'players',search:'同名贈送測試'});
 assert.equal(people.status,200);assert.deepEqual(new Set(people.entries.map(p=>p.id)),new Set([a.id,b.id]));assert(!people.entries.some(p=>p.id===gm?.id));
 const r=await asSession(session,'gm',event);assert.equal(r.status,200);assert.equal(r.gift.amount,25000);assert.equal(r.gift.targetId,b.id);assertUnlimited(r.player);
 assert.equal((await asSession(aSession,'player')).player.score,a.score);
 const recipient=(await asSession(bSession,'player')).player;assert.equal(recipient.score,b.score+25000);assert.equal(recipient.earned,b.earned);assert.equal(recipient.total,b.total);
 const retry=await asSession(session,'gm',{...event,targetId:a.id,amount:99999});assert.deepEqual(retry.gift,r.gift);
 assert.equal((await asSession(aSession,'player')).player.score,a.score);assert.equal((await asSession(bSession,'player')).player.score,recipient.score);
 const board=await asSession(bSession,'leaderboard');assert.equal(board.me.score,recipient.score);assert(!board.entries.some(p=>p.id===gm?.id));
 const feed=await asSession(bSession,'broadcasts');assert(!feed.events.some(e=>e.id===event.id));
 const invalid=[0,-1,1.5,1000000001,'100',null];for(const amount of invalid)assert.equal((await asSession(session,'gm',{...event,id:id(),amount})).status,400);
 assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:gm.id})).status,409);
 assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:id()})).status,409);
 sqlite.prepare('UPDATE players SET score=999999999999 WHERE id=?').run(a.id);
 assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:a.id,amount:2})).status,409);
 assert.equal((await asSession(aSession,'player')).player.score,999999999999);
 sqlite.prepare('UPDATE gm_sessions SET expires=0').run();assert.equal((await asSession(session,'gm',{...event,id:id()})).status,401);
});

test('GM reclamations require authority, deduct the exact selected account once, and never overdraw',async()=>{
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player;
 cookie='';const a=(await call('player',{name:'同名收回測試'})).player,sa=cookie;
 cookie='';const b=(await call('player',{name:'同名收回測試'})).player,sb=cookie;
 sqlite.prepare('UPDATE players SET score=30000,fishing_xp=1200,earned=40000,dragon_mask=3 WHERE id IN (?,?)').run(a.id,b.id);
 const before=(await asSession(sb,'player')).player,event={action:'reclaim',id:id(),targetId:b.id,amount:25000};
 assert.equal((await asSession('','gm',event)).status,403);assert.equal((await asSession(sa,'gm',{...event,isGm:true})).status,403);
 assert.equal((await asSession(session,'gm',event,{Origin:'https://other.test'})).status,403);assert.equal((await asSession(session,'gm',event,{'X-Angus-Player':a.id})).status,409);
 const result=await asSession(session,'gm',event);assert.equal(result.status,200);assert.deepEqual(result.reclaim,{targetId:b.id,targetName:b.name,amount:25000});assert.equal(result.balance,5000);assertUnlimited(result.player);
 const after=(await asSession(sb,'player')).player;assert.equal(after.score,5000);for(const field of ['fishingXp','level','earned','total','dragonMask','inventory','caught'])assert.deepEqual(after[field],before[field]);
 assert.equal((await asSession(sa,'player')).player.score,30000);
 const retry=await asSession(session,'gm',{...event,targetId:a.id,amount:1000});assert.deepEqual(retry.reclaim,result.reclaim);assert.equal(retry.balance,5000);assert.equal((await asSession(sa,'player')).player.score,30000);
 const ledger=sqlite.prepare('SELECT amount,applied,target_id FROM gm_gifts WHERE gm_id=? AND event_id=?').get(gm.id,event.id);assert.equal(ledger.amount,-25000);assert.equal(ledger.applied,1);assert.equal(ledger.target_id,b.id);
 assert.equal((await asSession(session,'gm',{...event,action:'gift'})).status,409);assert.equal((await asSession(sb,'player')).player.score,5000);
 assert.equal((await asSession(session,'gm',{...event,id:id(),amount:5001})).status,409);assert.equal((await asSession(sb,'player')).player.score,5000);
 const empty=await asSession(session,'gm',{...event,id:id(),amount:5000});assert.equal(empty.balance,0);assert.equal((await asSession(sb,'leaderboard')).me.score,0);
 for(const amount of [0,-1,1.5,1000000001,'100',null])assert.equal((await asSession(session,'gm',{...event,id:id(),amount})).status,400);
 assert.equal((await asSession(session,'gm',{...event,id:id(),amount:1,targetId:gm.id})).status,409);assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:id()})).status,409);
 sqlite.prepare('UPDATE players SET score=-100 WHERE id=?').run(b.id);assert.equal((await asSession(session,'gm',{...event,id:id(),amount:1})).status,409);assert.equal((await asSession(sb,'player')).player.score,0);
 const gift={action:'gift',id:id(),targetId:a.id,amount:100};assert.equal((await asSession(session,'gm',gift)).status,200);assert.equal((await asSession(session,'gm',{...gift,action:'reclaim'})).status,409);assert.equal((await asSession(sa,'player')).player.score,30100);
 const feed=await asSession(sb,'broadcasts');assert(!feed.events.some(e=>e.id===event.id));sqlite.prepare('UPDATE gm_sessions SET expires=0').run();assert.equal((await asSession(session,'gm',{...event,id:id()})).status,401);
});

test('bomb candidates are read in one database round trip and contested fish award only once',async()=>{
 cookie='';const me=(await call('player',{name:'爆破查詢測試'})).player;
 sqlite.prepare('UPDATE players SET bombs=2 WHERE id=?').run(me.id);
 const room=await call('room',{client:id()}),targets=room.fish.slice(0,5),sql=[],original=globalThis.__gameTestEnv.DB.prepare;
 globalThis.__gameTestEnv.DB.prepare=query=>{sql.push(query);return original(query);};
 try{
  const event={id:id(),targets},before=(await call('player')).player;
  const r=await call('bomb',event);assert.equal(r.status,200);assert.equal(r.results.length,5);assert.equal(r.points,targets.reduce((n,t)=>n+catchPoints(t),0));
  const reads=sql.filter(q=>/^SELECT .*FROM room_fish WHERE/.test(q));assert.equal(reads.length,1);assert.match(reads[0],/uid IN/);
  const again=await call('bomb',event);assert.equal(again.player.bombs,before.bombs-1);assert.equal(again.player.score,r.player.score);
  const late=await call('bomb',{id:id(),targets});assert.equal(late.results.length,0);assert.equal(late.points,0);assert.equal(late.player.score,r.player.score);
 }finally{globalThis.__gameTestEnv.DB.prepare=original;}
});

test('premium shop keeps legacy ownership, charges once and persists only equipped manual catch XP',async()=>{
 cookie='';let r=await call('player',{name:'經驗裝備驗證'});const me=r.player;
 assert.equal(r.player.fishingXp,0);
 assert.equal((await call('shop',{action:'buy',itemId:'xp-rod-ocean',price:0})).status,409);
 assert.equal((await call('shop',{action:'equip',itemId:'xp-rod-ocean'})).status,409);
 sqlite.prepare("UPDATE players SET score=600000,inventory='[\"rod-star\"]',equipment='{\"rod\":\"rod-star\"}' WHERE id=?").run(me.id);
 let balance=600000;
 for(const [itemId,price] of [['xp-rod-ocean',180000],['xp-hook-moon',100000],['xp-boat-cosmos',150000]]){
  r=await call('shop',{action:'buy',itemId});balance-=price;assert.equal(r.player.score,balance);assert.ok(r.player.inventory.includes('rod-star'));
  assert.equal((await call('shop',{action:'buy',itemId})).player.score,balance);
 }
 const caught={id:id(),kind:'fish',index:0,weight:.2,xp:999999,xpBonus:999};
 r=await call('catches',caught);assert.equal(r.player.fishingXp,75);
 assert.equal((await call('catches',caught)).player.fishingXp,75);
 r=await call('shop',{action:'equip',itemId:'rod-star'});assert.equal(r.player.fishingXp,75);
 r=await call('catches',{...caught,id:id()});assert.equal(r.player.fishingXp,140);
 r=await call('catches',{id:id(),kind:'swimmer',index:0,form:'blue'});assert.equal(r.player.fishingXp,140);
 assert.equal((await call('player')).player.fishingXp,140);
 sqlite.prepare('UPDATE players SET fishing_xp=144050,earned=100000 WHERE id=?').run(me.id);
 r=await call('catches',{...caught,id:id()});assert.equal(r.player.fishingXp,144115);
 r=await call('storm',{id:id(),targets:[{kind:'fish',index:0,weight:.2}]});assert.equal(r.player.fishingXp,144115);
});

test('shared catch XP uses authoritative fish and only the winning lease earns it once',async()=>{
 const {manualCatchXp}=await import('../public/xp-equipment.mjs');
 cookie='';const me=(await call('player',{name:'共享經驗驗證'})).player,client=id();
 sqlite.prepare("UPDATE players SET inventory='[\"xp-rod-tide\"]',equipment='{\"rod\":\"xp-rod-tide\"}' WHERE id=?").run(me.id);
 const room=await call('room',{client,x:.5,state:'sinking'}),fish=room.fish.find(f=>!f.owner),pos=sharedPosition(fish,Date.now());
 const claim=await call('room',{client,x:.5,state:'sinking',hookX:pos.x,hookY:pos.y,action:'claim',uid:fish.uid});assert.equal(claim.status,200);
 const event={id:id(),kind:'fish',index:11,weight:999,shared:{client,uid:fish.uid,claim:claim.claim}};
 const r=await call('catches',event);assert.equal(r.status,200);
 const expected=manualCatchXp(SPECIES[fish.index],r.player);assert.equal(r.player.fishingXp,expected);
 assert.equal((await call('catches',event)).player.fishingXp,expected);
 assert.equal((await call('catches',{...event,id:id()})).status,409);
 assert.equal((await call('player')).player.fishingXp,expected);
});

test('skill progression is free on unlock; upgrades enforce levels, Token and idempotency',async()=>{
 cookie='';let r=await call('player',{name:'技能測試'});const pid=r.player.id;
 assert.deepEqual(r.player.skillRanks,{});
 assert.equal((await call('skills',{id:id(),skill:'blast',action:'cast'})).status,409);
 sqlite.prepare('UPDATE players SET fishing_xp=?,score=1000000 WHERE id=?').run(60*9**2,pid);
 const purchase={id:id(),skill:'steady',action:'upgrade',rank:2};
 r=await call('skills',purchase);assert.equal(r.status,200);assert.equal(r.player.score,995000);assert.equal(r.player.skillRanks.steady,2);
 r=await call('skills',purchase);assert.equal(r.player.score,995000);
 assert.equal((await call('skills',{...purchase,skill:'blast'})).status,409);
 assert.equal((await call('skills',{id:id(),skill:'steady',action:'upgrade',rank:3})).status,409);
 assert.equal((await call('skills',{id:id(),skill:'chain',action:'upgrade',rank:2})).status,409);
 sqlite.prepare('UPDATE players SET fishing_xp=?,score=100 WHERE id=?').run(60*49**2,pid);
 assert.equal((await call('skills',{id:id(),skill:'steady',action:'upgrade',rank:3})).status,409);
 sqlite.prepare('UPDATE players SET score=1000000 WHERE id=?').run(pid);
 for(let rank=3;rank<=5;rank++){r=await call('skills',{id:id(),skill:'steady',action:'upgrade',rank});assert.equal(r.status,200);assert.equal(r.player.skillRanks.steady,rank);}
 assert.equal(r.player.score,845000);assert.equal(r.player.fishingXp,60*49**2);
 assert.equal((await call('skills',{id:id(),skill:'steady',action:'upgrade',rank:6})).status,409);
});

test('skills claim only live nearby fish once, enforce cooldown, never create XP or charging',async()=>{
 cookie='';let r=await call('player',{name:'技能捕魚'});const pid=r.player.id,now=Date.now();
 sqlite.prepare('UPDATE players SET fishing_xp=?,score=10000 WHERE id=?').run(60*49**2,pid);
 const client=id();await call('room',{client,x:.5,hookX:.5,hookY:.5,state:'idle'});
 sqlite.prepare('DELETE FROM room_fish WHERE realm=?').run('sunny');
 function seed(slot,start,owner=null){const uid=id(),f={uid,kind:'fish',index:0,weight:.3,born:now,start,speed:0,phase:0,depth:.65};sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data,owner,lease) VALUES(?,?,?,?,?,?)').run('sunny',slot,uid,JSON.stringify(f),owner,owner?now+60000:0);return uid;}
 const near=seed(0,.5),near2=seed(1,.52),held=seed(2,.51,'other-player'),far=seed(3,.99);
 const before=(await call('player')).player,req={id:id(),action:'cast',skill:'blast'};r=await call('skills',req);assert.equal(r.status,200);assert.equal(r.results.length,2);assert.equal(r.player.score,before.score+r.points);assert.equal(r.player.total,before.total+2);assert.equal(r.player.fishingXp,before.fishingXp);assert.equal(r.player.earned,before.earned);assert.deepEqual(r.player.caught,before.caught);assert.ok(r.player.skillCooldowns.blast>now);
 assert.deepEqual(new Set(r.results.map(f=>f.uid)),new Set([near,near2]));
 assert.equal(sqlite.prepare('SELECT gone FROM room_fish WHERE uid=?').get(held).gone,0);assert.equal(sqlite.prepare('SELECT gone FROM room_fish WHERE uid=?').get(far).gone,0);
 const balance=r.player.score;r=await call('skills',req);assert.equal(r.player.score,balance);assert.equal(r.results.length,2);
 assert.equal((await call('skills',{id:id(),action:'cast',skill:'blast'})).status,409);
 r=await call('skills',{id:id(),action:'cast',skill:'chain'});assert.equal(r.status,200);assert.equal(r.results.length,1);assert.equal(r.results[0].uid,far);
});

async function skillPlayer(name,x=.5,realm='sunny'){
 cookie='';const r=await call('player',{name}),player=r.player,session=cookie,client=id();
 sqlite.prepare('UPDATE players SET fishing_xp=?,realm=? WHERE id=?').run(60*49**2,realm,player.id);
 await call('room',{client,x,hookX:x,hookY:.5,state:'idle'});return {id:player.id,name,session,client};
}
async function withSkillClock(fn){const original=Date.now,clock={now:original()};Date.now=()=>clock.now;try{await fn(clock);}finally{Date.now=original;}}
function seedSkillFish(realm,slot,x,owner=null){const uid=id(),f={uid,kind:'fish',index:realm==='sunny'?0:SPECIES.findIndex(s=>s.realm===realm),weight:.3,born:Date.now(),start:(x-.07)/.86,speed:0,phase:0,depth:.65};sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data,owner,lease) VALUES(?,?,?,?,?,?)').run(realm,slot,uid,JSON.stringify(f),owner,owner?Date.now()+60000:0);return uid;}

test('slavery selects a real online target, fishes at their boat and pays only the caster once',async()=>withSkillClock(async clock=>{
 const a=await skillPlayer('奴役施術者',.15),b=await skillPlayer('奴役線上目標',.85);cookie=a.session;
 sqlite.prepare("DELETE FROM room_fish WHERE realm='sunny'").run();
 const nearCaster=seedSkillFish('sunny',0,.16),nearTarget=seedSkillFish('sunny',1,.86),leased=seedSkillFish('sunny',2,.85,'held');
 const before=(await call('player')).player,targetBefore=sqlite.prepare('SELECT score,fishing_xp FROM players WHERE id=?').get(b.id);
 const req={id:id(),action:'cast',skill:'helper',targetId:b.id,points:99999999};let r=await call('skills',req);
 assert.equal(r.status,200);assert.equal(r.results.length,1);assert.equal(r.results[0].uid,nearTarget);assert.equal(r.player.score,before.score+r.points);assert.equal(r.player.skillHelper.targetId,b.id);assert.equal(r.player.skillHelper.until-r.player.skillHelper.started,20000);
 assert.equal(r.player.fishingXp,before.fishingXp);assert.equal(r.player.earned,before.earned);assert.deepEqual(r.player.caught,before.caught);assert.deepEqual(sqlite.prepare('SELECT score,fishing_xp FROM players WHERE id=?').get(b.id),targetBefore);
 assert.equal(sqlite.prepare('SELECT gone FROM room_fish WHERE uid=?').get(leased).gone,0);
 const total=r.player.score,helper=r.player.skillHelper;r=await call('skills',req);assert.equal(r.player.score,total);
 assert.equal((await call('skills',{...req,targetId:a.id})).status,409);
 cookie=b.session;const view=await call('room',{client:b.client,x:.85});const binding=view.skillBindings.find(b=>b.id===req.id);assert.equal(binding.casterId,a.id);assert.equal(binding.targetId,b.id);assert.equal(binding.totalPoints,r.points);assert.equal(binding.lastEvent,req.id);
 cookie=a.session;const pulse={id:id(),action:'pulse',skill:'helper',runId:helper.id};assert.equal((await call('skills',pulse)).status,409);
 clock.now+=5100;r=await call('skills',pulse);assert.equal(r.status,200);assert.equal(r.results.length,1);assert.equal(r.player.skillHelper.ticks,1);assert.equal(r.player.fishingXp,before.fishingXp);
 const score=r.player.score;r=await call('skills',pulse);assert.equal(r.player.score,score);assert.equal(r.player.skillHelper.ticks,1);assert.equal((await call('skills',{...pulse,id:id()})).status,409);
 clock.now+=16000;assert.equal((await call('skills',{...pulse,id:id()})).status,409);
 cookie=b.session;assert.equal((await call('room',{client:b.client,x:.85})).skillBindings.some(b=>b.id===req.id),false);
}));

test('slavery rejects self, GM, absent, stale and other-map targets without spending cooldown',async()=>withSkillClock(async clock=>{
 const a=await skillPlayer('奴役驗證者'),b=await skillPlayer('奴役外地目標',.5,'moon');cookie=a.session;
 const gm=sqlite.prepare('SELECT id FROM players WHERE is_gm=1').get();
 for(const targetId of [undefined,a.id,'bot:'+a.id,gm.id,'bot:'+gm.id,id(),b.id,'bot:'+b.id])assert.equal((await call('skills',{id:id(),action:'cast',skill:'helper',targetId})).status,409);
 sqlite.prepare("UPDATE players SET realm='sunny' WHERE id=?").run(b.id);sqlite.prepare("UPDATE room_presence SET realm='sunny',updated_at=? WHERE player_id=?").run(clock.now-16000,b.id);
 assert.equal((await call('skills',{id:id(),action:'cast',skill:'helper',targetId:b.id})).status,409);
 assert.equal((await call('player')).player.skillCooldowns.helper,undefined);
}));

test('slavery locks one target atomically, preserves rank upgrades and can be reused after expiry',async()=>withSkillClock(async clock=>{
 const a=await skillPlayer('奴役競爭甲'),b=await skillPlayer('奴役爭奪目標'),c=await skillPlayer('奴役競爭乙');cookie=a.session;
 sqlite.prepare("UPDATE players SET skill_ranks='{"+'"helper":5'+"}' WHERE id=?").run(a.id);
 const request={id:id(),action:'cast',skill:'helper',targetId:b.id};let r=await call('skills',request);assert.equal(r.status,200);assert.equal(r.player.skillHelper.until-r.player.skillHelper.started,60000);assert.equal(r.player.skillRanks.helper,5);
 cookie=c.session;r=await call('skills',{...request,id:id()});assert.equal(r.status,409);assert.equal((await call('player')).player.skillCooldowns.helper,undefined);
 // A stale preflight from another request still cannot pass the SQL target lock.
 const {skillsApi}=await import('../lib/skills-api.mjs');const player=sqlite.prepare('SELECT * FROM players WHERE id=?').get(c.id);let calls=0;
 const database={...globalThis.__gameTestEnv.DB,prepare(sql){const statement=globalThis.__gameTestEnv.DB.prepare(sql);if(sql==='SELECT 1 FROM skill_bindings WHERE until>? AND (target_id=? OR caster_id=?)'){return {bind(){return {async first(){calls++;return null;}};}};}return statement;}};
 class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
 const publicPlayer=p=>({id:p.id,isGm:!!p.is_gm,fishingXp:p.fishing_xp,skillRanks:JSON.parse(p.skill_ranks),skillHelper:JSON.parse(p.skill_helper)});
 await assert.rejects(()=>skillsApi({database,player,publicPlayer,InputError,input:{...request,id:id()},position:sharedPosition,now:clock.now}),e=>e.status===409);assert.equal(calls,1);
 clock.now+=61000;cookie=b.session;await call('room',{client:b.client,x:.5});cookie=c.session;await call('room',{client:c.client,x:.5});r=await call('skills',{...request,id:id()});assert.equal(r.status,200);assert.equal(r.player.skillHelper.targetId,b.id);
}));

test('offline bot target stays visible during rotation, earns for caster and releases when owner comes online',async()=>withSkillClock(async clock=>{
 const {botRealm}=await import('../public/offline-bots.mjs');cookie='';const b=(await call('player',{name:'奴役離線目標'})).player,bs=cookie,realm=botRealm(b.id);
 sqlite.prepare('DELETE FROM room_presence WHERE player_id=?').run(b.id);
 // Only one offline bot can occupy each map; keep this target eligible alone.
 sqlite.prepare("INSERT INTO room_presence(player_id,client,realm,x,hook_x,hook_y,state,updated_at) SELECT id,id,realm,'0.5','0.5','0.5','idle',? FROM players WHERE id<>? ON CONFLICT(player_id) DO UPDATE SET updated_at=excluded.updated_at").run(clock.now+3600000,b.id);
 const a=await skillPlayer('機器人施術者',.5,realm),request={id:id(),action:'cast',skill:'helper',targetId:'bot:'+b.id};let r=await call('skills',request);assert.equal(r.status,200);assert.equal(r.player.skillHelper.targetKind,'bot');
 const room=await call('room',{client:a.client,x:.5});assert(room.bots.some(p=>p.id==='bot:'+b.id));assert(room.skillBindings.some(x=>x.targetId==='bot:'+b.id));
 const score=r.player.score;clock.now+=5100;cookie=bs;sqlite.prepare('UPDATE players SET realm=? WHERE id=?').run(realm,b.id);await call('room',{client:id(),x:.6});
 cookie=a.session;r=await call('skills',{id:id(),action:'pulse',skill:'helper',runId:request.id});assert.equal(r.status,200);assert.equal(r.context.ended,true);assert.equal(r.player.score,score);assert.equal(r.results.length,0);assert.equal(r.player.skillHelper.until,clock.now);
}));

test('online target leaving or changing map cancels slavery permanently and stale leave cannot cancel a new session',async()=>withSkillClock(async clock=>{
 const a=await skillPlayer('奴役離場施術者'),b=await skillPlayer('奴役離場目標');cookie=a.session;const request={id:id(),action:'cast',skill:'helper',targetId:b.id};const r=await call('skills',request);assert.equal(r.status,200);
 cookie=b.session;await call('room',{client:id(),action:'leave'});cookie=a.session;assert((await call('room',{client:a.client,x:.5})).skillBindings.some(b=>b.id===request.id));
 cookie=b.session;await call('room',{client:b.client,action:'leave'});cookie=a.session;assert(!(await call('room',{client:a.client,x:.5})).skillBindings.some(b=>b.id===request.id));
 clock.now+=5100;let pulse=await call('skills',{id:id(),action:'pulse',skill:'helper',runId:request.id});assert.equal(pulse.context.ended,true);assert.equal(pulse.player.score,r.player.score);
 cookie=b.session;await call('room',{client:b.client,x:.5});cookie=a.session;assert(!(await call('room',{client:a.client,x:.5})).skillBindings.some(b=>b.id===request.id));
 clock.now+=121000;await call('room',{client:a.client,x:.5});cookie=b.session;await call('room',{client:b.client,x:.5});cookie=a.session;const next=await call('skills',{...request,id:id()});assert.equal(next.status,200);
 sqlite.prepare("UPDATE players SET realm='moon' WHERE id=?").run(b.id);clock.now+=5100;pulse=await call('skills',{id:id(),action:'pulse',skill:'helper',runId:next.player.skillHelper.id});assert.equal(pulse.context.ended,true);assert.equal(pulse.points,0);
}));

test('global level board replaces wealth ranking, uses lifetime XP ties and hides public balances',async()=>{
 const now=Date.now();sqlite.prepare('UPDATE players SET score=0,fishing_xp=0,job_xp=0,offline_since=?,offline_paid=0').run(now);
 cookie='';const me=(await call('player',{name:'等級排行本人'})).player;
 sqlite.prepare('UPDATE players SET score=-10,fishing_xp=?,dragon_mask=85,created_at=4 WHERE id=?').run(60*49**2,me.id);
 const insert=sqlite.prepare('INSERT INTO players(id,session_hash,name,score,fishing_xp,created_at,updated_at,offline_since) VALUES(?,?,?,?,?,?,?,?)');
 for(let n=0;n<25;n++)insert.run('rank-rich-'+n,'rank-hash-'+n,'富豪'+n,100000+n,200+n,100+n,now,now);
 for(const [pid,created] of [['rank-a',1],['rank-b',2],['rank-c',2]])insert.run(pid,'hash-'+pid,pid,1,60*49**2,created,now,now);
 sqlite.prepare('UPDATE players SET score=999999999999,fishing_xp=?,created_at=0 WHERE is_gm=1').run(60*49**2);
 let board=await call('leaderboard');assert.equal(board.status,200);assert.equal(board.entries.length,20);assert.equal(board.levels.entries.length,20);
 assert.equal(board.kind,'level');assert.deepEqual(board.entries,board.levels.entries);assert.deepEqual(board.me,board.levels.me);
 assert(board.entries.some(p=>p.id===me.id));assert.equal(board.me.rank,4);assert(board.entries.every(p=>!('score' in p)));
 assert.deepEqual(board.levels.entries.slice(0,4).map(p=>p.id),['rank-a','rank-b','rank-c',me.id]);assert.equal(board.levels.me.rank,4);assert.equal(board.levels.me.level,50);assert.equal(board.levels.me.fishingXp,144060);assert.equal(board.levels.entries[3].dragonMask,85);
 assert.deepEqual(board.levels.entries.slice(4).map(p=>p.id),Array.from({length:16},(_,i)=>'rank-rich-'+(24-i)));assert(board.levels.entries.slice(4).every(p=>p.level===2));
 const gm=sqlite.prepare('SELECT id FROM players WHERE is_gm=1').get();assert(!board.levels.entries.some(p=>p.id===gm?.id));assert(!board.entries.some(p=>p.id===gm?.id));assert(!JSON.stringify(board).includes('session_hash'));
 sqlite.prepare('UPDATE players SET fishing_xp=1 WHERE id=?').run(me.id);
 board=await call('leaderboard');assert.equal(board.levels.me.rank,29);assert.equal(board.levels.me.level,1);assert(!board.levels.entries.some(p=>p.id===me.id));
 cookie='';board=await call('leaderboard');assert.equal(board.me,null);assert.equal(board.levels.me,null);assert.equal(board.levels.entries.length,20);
});

test('same-map characters and skills are shared, exclusive and reward only the caster; cooldown is exactly 5 seconds',async t=>{
 const fixedNow=Date.now();t.mock.method(Date,'now',()=>fixedNow);
 cookie='';let result=await call('player',{name:'共同釣場甲'});const a=result.player.id,ca=cookie,clientA=id();
 sqlite.prepare('UPDATE players SET fishing_xp=144060 WHERE id=?').run(a);
 await call('room',{client:clientA,x:.5,state:'idle'});
 const now=Date.now(),npc={kind:'swimmer',uid:id(),index:0,form:'blue',super:true,born:now-1000,expires:now+32000,start:.2,speed:.07,depth:.6,phase:1,seed:12};
 sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,lease=0').run('sunny',15,npc.uid,JSON.stringify(npc));
 cookie='';result=await call('player',{name:'共同釣場乙'});const b=result.player.id,cb=cookie,clientB=id();const viewB=await call('room',{client:clientB,x:.5,state:'idle'});
 cookie=ca;const viewA=await call('room',{client:clientA,x:.5,state:'idle'});assert.deepEqual(viewA.world.find(f=>f.uid===npc.uid),viewB.world.find(f=>f.uid===npc.uid));assert(viewA.fish.every(f=>f.kind==='fish'));
 const beforeB=sqlite.prepare('SELECT score FROM players WHERE id=?').get(b).score;
 const cast={id:id(),action:'cast',skill:'ultimate'};result=await call('skills',cast);assert.equal(result.status,200);assert(result.results.some(f=>f.uid===npc.uid));assert.equal(result.player.caught['swimmer:0:blue'],true);assert.equal(result.player.skillCooldowns.ultimate-result.now,5000);
 const score=result.player.score;assert.equal((await call('skills',cast)).player.score,score);assert.equal((await call('skills',{id:id(),action:'cast',skill:'ultimate'})).status,409);
 cookie=cb;const after=await call('room',{client:clientB,x:.5,state:'idle'});assert(!after.world.some(f=>f.uid===npc.uid));const effect=after.effects.find(e=>e.id===a+':'+cast.id);assert.equal(effect.kind,'skill');assert.equal(effect.actorId,a);assert.equal(effect.data.skill,'ultimate');assert(effect.data.targets.some(f=>f.uid===npc.uid));assert.equal(sqlite.prepare('SELECT score FROM players WHERE id=?').get(b).score,beforeB);
 sqlite.prepare("UPDATE players SET realm='moon' WHERE id=?").run(b);assert(!(await call('room',{client:clientB,state:'idle'})).effects.some(e=>e.id===effect.id));
 // One newer fish after 5 seconds lets this exact cooldown be tested without waiting.
 cookie=ca;const time=Date.now;Date.now=()=>now+6000;
 try{sqlite.prepare('UPDATE room_fish SET gone=1 WHERE realm=? AND slot>=15').run('sunny');sqlite.prepare('UPDATE room_clocks SET next_at=? WHERE realm=?').run(now+50000,'sunny');await call('room',{client:clientA,x:.5,state:'idle'});const fresh={kind:'fish',uid:id(),index:0,weight:.3,born:now,start:.5,depth:.65,speed:0,phase:0};sqlite.prepare('UPDATE room_fish SET uid=?,data=?,gone=0,owner=NULL,lease=0 WHERE realm=? AND slot=0').run(fresh.uid,JSON.stringify(fresh),'sunny');const next=await call('skills',{id:id(),action:'cast',skill:'ultimate'});assert.equal(next.status,200,JSON.stringify(next));}finally{Date.now=time;}
});

test('shared swimmers use exclusive fishing leases, authoritative forms and once-only penalties',async t=>{
 const fixedNow=Date.now();t.mock.method(Date,'now',()=>fixedNow);
 cookie='';let r=await call('player',{name:'共享泳客甲'});const ca=cookie,a=r.player.id,c1=id();await call('room',{client:c1,state:'idle'});
 const now=Date.now(),npc={kind:'swimmer',uid:id(),index:1,form:'gold',born:now-2000,expires:now+32000,seed:5,start:0,depth:.5,speed:.07};
 sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,lease=0').run('sunny',16,npc.uid,JSON.stringify(npc));
 const {worldPosition}=await import('../public/world-state.mjs');const p=worldPosition(npc,Date.now()),claim=await call('room',{client:c1,state:'sinking',hookX:p.x,hookY:p.y,action:'claim',uid:npc.uid});assert.equal(claim.status,200);
 cookie='';await call('player',{name:'共享泳客乙'});const c2=id();assert.equal((await call('room',{client:c2,state:'sinking',hookX:p.x,hookY:p.y,action:'claim',uid:npc.uid})).status,409);
 cookie=ca;const event={id:id(),kind:'swimmer',index:1,form:'blue',shared:{...claim,client:c1}};r=await call('catches',event);assert.equal(r.status,200);assert.equal(r.player.score,0);assert.equal(r.player.caught['swimmer:1:gold'],true);assert.equal(r.player.caught['swimmer:1:blue'],undefined);assert.equal((await call('catches',event)).player.score,0);
 npc.uid=id();npc.form='ultra';sqlite.prepare('UPDATE room_fish SET uid=?,data=?,gone=0 WHERE realm=? AND slot=16').run(npc.uid,JSON.stringify(npc),'sunny');assert.equal((await call('room',{client:c1,state:'sinking',hookX:p.x,hookY:p.y,action:'claim',uid:npc.uid})).status,409);
});

test('world NPC abilities remove the same targets once and publish one shared event',async t=>{
 const fixedNow=Date.now();t.mock.method(Date,'now',()=>fixedNow);
 cookie='';await call('player',{name:'同步撒網測試'});const client=id();await call('room',{client,state:'idle'});
 const now=Date.now(),actor={kind:'visitor',uid:id(),index:0,name:'morris',dir:1,moorX:.7,born:now-4100,expires:now+16000};
 // Previous cases may have left fish awaiting respawn. Give this scenario its
 // own living target instead of depending on elapsed wall time between cases.
 const target={kind:'fish',uid:id(),index:0,weight:.3,born:now,start:.5,depth:.6,speed:.04,phase:0};
 sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,lease=0').run('sunny',0,target.uid,JSON.stringify(target));
 sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,lease=0').run('sunny',17,actor.uid,JSON.stringify(actor));
 const snapshot=await call('room',{client,state:'idle'});assert.equal(snapshot.fish.length,0);const event=snapshot.effects.find(e=>e.id===actor.uid+':4');assert.equal(event.kind,'net');assert(event.data.targets.some(f=>f.uid===target.uid));
 const repeat=await call('room',{client,state:'idle'});assert.equal(repeat.effects.filter(e=>e.id===event.id).length,1);assert.equal(repeat.fish.length,0);
});

test('shared thunder and bombs consume NPC identities once and publish bounded positions to observers',async()=>{
 cookie='';let r=await call('player',{name:'共用道具測試'});const player=r.player.id,client=id();sqlite.prepare('UPDATE players SET bombs=3,earned=10000 WHERE id=?').run(player);await call('room',{client,x:.5,state:'idle'});
 const now=Date.now(),npc={kind:'swimmer',uid:id(),index:0,form:'blue',born:now,expires:now+32000,seed:20,start:.4,depth:.6,speed:.07};
 sqlite.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,lease=0').run('sunny',15,npc.uid,JSON.stringify(npc));
 const storm={id:id(),shared:true,targets:[{...npc,x:.5,y:.6}]};r=await call('storm',storm);assert.equal(r.points,1000);assert(r.player.caught['swimmer:0:blue']);assert.equal((await call('storm',storm)).points,1000);assert.equal((await call('bomb',{id:id(),targets:[npc]})).points,0);
 const bomb={id:id(),targets:[{kind:'junk',index:2},{kind:'dragonball',index:3}]};r=await call('bomb',bomb);assert.equal(r.status,200);assert(r.results.every(t=>Number.isFinite(t.x)&&Number.isFinite(t.y)));
 const snapshot=await call('room',{client,x:.5,state:'idle'});const effects=snapshot.effects.filter(e=>e.actorId===player);assert(effects.some(e=>e.kind==='storm'&&e.data.targets.some(t=>t.uid===npc.uid)));assert(effects.some(e=>e.kind==='bomb'&&e.data.targets.some(t=>t.kind==='junk')));
});

test('bulk supply purchases charge trusted totals once, reject changed quantities and never partially buy',async()=>{
 cookie='';const me=(await call('player',{name:'批次購買測試'})).player;
 sqlite.prepare('UPDATE players SET score=600000 WHERE id=?').run(me.id);
 const buy={action:'buy',itemId:'nuke',quantity:3,id:id(),price:1};let r=await call('shop',buy);
 assert.equal(r.status,200);assert.equal(r.player.nukes,3);assert.equal(r.player.score,300000);assert.equal(r.purchase.totalPrice,300000);
 r=await call('shop',buy);assert.equal(r.player.nukes,3);assert.equal(r.player.score,300000);
 assert.equal((await call('shop',{...buy,quantity:2})).status,409);assert.equal((await call('shop',{...buy,itemId:'depth-bomb'})).status,409);
 assert.equal((await call('shop',{...buy,id:id(),quantity:4})).status,409);
 for(const quantity of [0,-1,1.5,1000,'2',null,1e20])assert.equal((await call('shop',{...buy,id:id(),quantity})).status,400);
 let saved=sqlite.prepare('SELECT score,nukes,bombs FROM players WHERE id=?').get(me.id);assert.deepEqual({...saved},{score:300000,nukes:3,bombs:0});
 r=await call('shop',{action:'buy',itemId:'depth-bomb',id:id(),quantity:4});assert.equal(r.player.bombs,4);assert.equal(r.player.score,280000);
 // Requests retained by v46 default to a single item after the migration.
 r=await call('shop',{action:'buy',itemId:'pistol',id:id()});assert.equal(r.player.pistols,1);assert.equal(r.player.score,260000);
});

test('GM grants any supply, maps and permanent equipment only to the selected player with idempotent receipts',async()=>{
 cookie='';const a=(await call('player',{name:'道具同名測試'})).player,sa=cookie;cookie='';const b=(await call('player',{name:'道具同名測試'})).player,sb=cookie;
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player;
 const event={action:'gift-item',id:id(),targetId:b.id,itemId:'nuke',quantity:7};
 assert.equal((await asSession(sa,'gm',event)).status,403);assert.equal((await asSession('','gm',event)).status,403);assert.equal((await asSession(session,'gm',event,{Origin:'https://other.test'})).status,403);
 let r=await asSession(session,'gm',event);assert.equal(r.status,200);assert.equal(r.itemGift.quantity,7);assert.equal(r.itemGift.targetId,b.id);
 r=await asSession(session,'gm',event);assert.equal(r.status,200);
 for(const changed of [{targetId:a.id},{itemId:'pistol'},{quantity:8}])assert.equal((await asSession(session,'gm',{...event,...changed})).status,409);
 assert.equal((await asSession(sb,'player')).player.nukes,7);assert.equal((await asSession(sa,'player')).player.nukes,0);
 for(const itemId of ['pistol','depth-bomb','third-hand','rename-card','map'])assert.equal((await asSession(session,'gm',{...event,id:id(),itemId,quantity:12})).status,200);
 const costume={...event,id:id(),itemId:'outfit-lab',quantity:1};r=await asSession(session,'gm',costume);assert.equal(r.status,200);assert.equal((await asSession(session,'gm',costume)).status,200);
 assert.equal((await asSession(session,'gm',{...costume,id:id()})).status,409);assert.equal((await asSession(session,'gm',{...costume,id:id(),quantity:2})).status,400);
 for(const quantity of [0,-1,2.5,10000,'1'])assert.equal((await asSession(session,'gm',{...event,id:id(),quantity})).status,400);
 assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:gm.id})).status,409);
 assert.equal((await asSession(session,'gm',{...event,id:id(),targetId:id()})).status,409);
 assert.equal((await asSession(session,'gm',{...event,id:id(),itemId:'fake'})).status,400);
 r=await asSession(sb,'player');assert.equal(r.player.score,0);assert.equal(r.player.fishingXp,0);assert.equal(r.player.pistols,12);assert.equal(r.player.maps,12);assert.deepEqual(r.player.inventory,['outfit-lab']);assert.deepEqual(r.player.equipment,{});
 const feed=await asSession(sa,'broadcasts');assert(!feed.events.some(e=>e.id===event.id));
});

test('nuke applies cross-map damage exactly once to online and offline players, with persistent private animations and one global broadcast',async()=>{
 cookie='';const attacker=(await call('player',{name:'核彈發射測試'})).player,sa=cookie;
 cookie='';const target=(await call('player',{name:'跨圖受擊測試'})).player,st=cookie;
 const {session:gmSession}=await gmLogin(),gm=(await asSession(gmSession,'player')).player;
 sqlite.prepare('UPDATE players SET nukes=1,score=200000,equipment=? WHERE id=?').run(JSON.stringify({outfit:'outfit-lab'}),attacker.id);
 sqlite.prepare("UPDATE players SET realm='moon',score=10000,offline_since=? WHERE id=?").run(Date.now()-120000,target.id);
 const before=sqlite.prepare('SELECT id,is_gm,score FROM players').all(),attack={id:id()};
 assert.equal((await asSession('','nuke',attack)).status,401);assert.equal((await asSession(sa,'nuke',attack,{Origin:'https://other.test'})).status,403);
 assert.equal((await asSession(sa,'nuke',{id:'invalid'})).status,400);
 let r=await asSession(sa,'nuke',attack);assert.equal(r.status,200);assert.equal(r.player.nukes,0);assert.equal(r.player.score,200000);assert.equal(r.nuke.victimCount,before.filter(p=>!p.is_gm&&p.id!==attacker.id).length);assert.equal(r.nuke.points,-50000);
 for(const p of before)assert.equal(sqlite.prepare('SELECT score FROM players WHERE id=?').get(p.id).score,Math.max(0,p.score-(p.is_gm||p.id===attacker.id?0:50000)),p.id);
 await asSession(sa,'nuke',attack);assert.equal(sqlite.prepare('SELECT score FROM players WHERE id=?').get(target.id).score,0);
 assert.equal((await asSession(sa,'nuke',{id:id()})).status,409);
 cookie='';const late=(await call('player',{name:'爆炸後才加入'})).player;await asSession(sa,'nuke',attack);assert.equal(sqlite.prepare('SELECT score FROM players WHERE id=?').get(late.id).score,0);
 r=await asSession(st,'notices');const note=r.notices.find(n=>n.id===attack.id);assert.equal(note.type,'nuke');assert.equal(note.damage,50000);assert.equal(note.animated,0);assert.equal(note.name,attacker.name);assert.deepEqual(note.shooterEquipment,{outfit:'outfit-lab'});
 assert(!(await asSession(sa,'notices')).notices.some(n=>n.id===attack.id));assert(!(await asSession(gmSession,'notices')).notices.some(n=>n.id===attack.id));
 await asSession(sa,'notices',{events:[note],animations:[note]});r=await asSession(st,'notices');assert.equal(r.notices.find(n=>n.id===attack.id).animated,0);
 await asSession(st,'notices',{events:[],animations:[note]});r=await asSession(st,'notices');assert.equal(r.notices.find(n=>n.id===attack.id).animated,1);
 const afterScore=r.player.score;await asSession(st,'notices',{events:[note]});r=await asSession(st,'notices');assert(!r.notices.some(n=>n.id===attack.id));assert.equal(r.player.score,afterScore);
 sqlite.prepare('UPDATE players SET name=? WHERE id=?').run('發射後改名',attacker.id);
 const feed=(await asSession(st,'broadcasts')).events.filter(e=>e.type==='nuke'&&e.id===attack.id);assert.equal(feed.length,1);assert.equal(feed[0].shooter,attacker.name);assert.equal(feed[0].target,'全體玩家');assert.equal(sqlite.prepare('SELECT score FROM players WHERE id=?').get(gm.id).score,1000000000);
});

test('GM nuclear stock remains unlimited and broadcasts use an anonymous attacker',async()=>{
 const {session}=await gmLogin(),gm=(await asSession(session,'player')).player;
 assert.equal(gm.nukes,1000000000);const attack={id:id()};
 let r=await asSession(session,'nuke',attack);assert.equal(r.status,200);assert.equal(r.player.nukes,1000000000);assert.equal(r.player.score,1000000000);
 r=await asSession(session,'nuke',attack);assert.equal(r.player.nukes,1000000000);
 const event=(await asSession(session,'broadcasts')).events.find(e=>e.id===attack.id);assert.equal(event.shooter,'神祕訪客');assert.equal(event.shooterId,null);
});

test('axe route authenticates choices and delivers private positive-Token notices with per-player animation acknowledgements',async()=>{
 cookie='';assert.equal((await call('axe')).status,401);assert.equal((await call('axe',{action:'answer',id:id(),choice:0})).status,401);
 let r=await call('player',{name:'女神劇情漁夫'});const actor=r.player,actorCookie=cookie;
 const forged={id:id(),kind:'axe',index:0};assert.equal((await call('catches',forged)).status,400);
 cookie='';r=await call('player',{name:'女神分紅玩家'});const recipient=r.player,recipientCookie=cookie;
 cookie=actorCookie;const uid=id(),client=id(),claim=id(),event=id(),now=Date.now();
 sqlite.prepare('UPDATE players SET score=120003 WHERE id=?').run(actor.id);
 sqlite.prepare('INSERT OR REPLACE INTO room_fish(realm,slot,uid,data,owner,client,claim,lease,gone) VALUES(?,?,?,?,?,?,?,?,0)').run(actor.realm,20,uid,JSON.stringify({kind:'axe',index:0,x:.5,depth:.8,born:now,expires:now+60000}),actor.id,client,claim,now+15000);
 r=await call('catches',{id:event,kind:'axe',index:0,shared:{uid,client,claim}});assert.equal(r.status,200);assert.equal(r.axe.id,event);assert.equal(r.player.goldAxes,0);
 const bad=await gameApi(new Request('https://fishing.test/api/axe',{method:'POST',headers:{'Content-Type':'application/json',Cookie:cookie,Origin:'https://elsewhere.test'},body:JSON.stringify({id:event,action:'answer',choice:0})}),'axe');assert.equal(bad.status,403);
 cookie=recipientCookie;assert.equal((await call('axe',{id:event,action:'answer',choice:0})).status,409);
 cookie=actorCookie;r=await call('axe',{id:event,action:'answer',choice:0});assert.equal(r.status,200);assert.equal(r.player.score,0);assert.equal(r.player.goldAxes,1);
 cookie=recipientCookie;r=await call('notices');const note=r.notices.find(n=>n.type==='axe-gift'&&n.id===event);assert(note);assert.equal(note.name,actor.name);assert(note.damage<0);assert.equal(r.player.score,recipient.score-note.damage);assert.equal(note.animated,0);
 cookie=actorCookie;await call('notices',{animations:[{type:'axe-gift',id:event,shooterId:actor.id}]});
 cookie=recipientCookie;r=await call('notices');assert.equal(r.notices.find(n=>n.id===event).animated,0);
 r=await call('notices',{animations:[{type:'axe-gift',id:event,shooterId:actor.id}]});assert.equal(r.notices.find(n=>n.id===event).animated,1);
 const balance=r.player.score;r=await call('notices',{events:[{type:'axe-gift',id:event,shooterId:actor.id}]});assert(!r.notices.some(n=>n.id===event));assert.equal(r.player.score,balance);
 cookie=actorCookie;r=await call('axe',{id:event,action:'answer',choice:0});assert.equal(r.player.score,0);assert.equal(r.player.goldAxes,1);
});

test('pet battle inbox is personal and acknowledges messages independently',async()=>{
 cookie='';const a=(await call('player',{name:'戰報測試甲'})).player,ac=cookie;
 cookie='';const b=(await call('player',{name:'戰報測試乙'})).player,bc=cookie;
 const event=id(),insert=sqlite.prepare('INSERT INTO pet_battle_notices(recipient,actor,event,message,created) VALUES(?,?,?,?,?)');
 insert.run(a.id,a.id,event,'你贏了',Date.now());insert.run(b.id,a.id,event,'你的寵物被打死了',Date.now());
 const note={id:event,shooterId:a.id,type:'pet-battle'};
 cookie=ac;assert.equal((await call('notices')).notices[0].name,'你贏了');
 assert.equal((await call('notices',{events:[note]})).notices.length,0);
 cookie=bc;assert.equal((await call('notices',{animations:[note]})).notices[0].animated,1);
 assert.equal((await call('notices')).notices[0].name,'你的寵物被打死了');
});

test('room route exposes own and other player health and safely reconciles a wildlife defeat',async()=>{
 cookie='';const created=await call('player',{name:'生命條測試'}),pid=created.player.id,client=id();
 sqlite.prepare("UPDATE players SET realm='moon' WHERE id=?").run(pid);
 const now=Date.now(),f={kind:'fish',index:32,uid:id(),hostile:true,born:now,start:.5,depth:.6,speed:0,phase:0,weight:1};
 // Moon's designated hostile identity (second common local species).
 const {hostileSpecies}=await import('../public/player-combat.mjs');f.index=hostileSpecies('moon')[0];
 sqlite.prepare("DELETE FROM room_fish WHERE realm='moon'").run();
 sqlite.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('moon',0,?,?)").run(f.uid,JSON.stringify(f));
 let r=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert.equal(r.status,200);assert(r.health.hp<r.health.maxHp);
 assert.equal(r.players.find(p=>p.id===pid).hp,r.health.hp);
 const {hp}=r.health;r=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert.equal(r.health.hp,hp);
 sqlite.prepare('UPDATE player_health SET wounds=99 WHERE player_id=?').run(pid);
 // Remove only this fish's recent cooldown to model its next six-second beat.
 sqlite.prepare("DELETE FROM room_effects WHERE kind='hostile' AND json_extract(data,'$.uid')=?").run(f.uid);
 r=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'fight'});assert.equal(r.status,200);assert.equal(r.relocated,true);assert.equal(r.realm,'sunny');assert.equal(r.health.hp,r.health.maxHp);assert.equal(r.relocationReason,'defeated');
});

test('background auto endpoint authenticates, settles once on resume, avoids offline double-pay and returns one bot per map',async()=>{
 const beforeCookie=cookie;cookie='';assert.equal((await call('auto',{id:id(),client:id(),action:'start'})).status,401);
 const created=await call('player',{name:'背景自動測試'}),pid=created.player.id,client=id();let r=await call('auto',{id:id(),client,action:'start',mode:'near'});assert.equal(r.status,200);assert.equal(r.session.enabled,1);
 r=await call('auto',{id:id(),client,action:'background'});assert.equal(r.status,200);
 sqlite.prepare('UPDATE auto_fishing_sessions SET settled_at=settled_at-60000 WHERE player_id=?').run(pid);
 r=await call('auto',{id:id(),client,action:'foreground'});assert.equal(r.status,200);assert.equal(r.session.catches,3);const score=r.player.score;
 r=await call('auto',{id:id(),client,action:'foreground'});assert.equal(r.player.score,score);assert.equal(r.settled.catches,0);
 const profile=await call('player');assert.equal(profile.player.score,score);
 r=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle',autoFishing:true});assert.equal(r.status,200);assert(r.bots.length<=1);
 await call('auto',{id:id(),client,action:'stop'});cookie=beforeCookie;
});

test('branch route purchases, summons into shared room and preserves replay stock',async()=>{
 const prev=cookie;cookie='';assert.equal((await call('branch',{id:id(),client:id()})).status,401);
 const created=await call('player',{name:'枯枝召喚測試'}),pid=created.player.id,client=id();sqlite.prepare("UPDATE players SET score=100000,realm='moon' WHERE id=?").run(pid);
 let r=await call('shop',{action:'buy',itemId:'dead-branch',quantity:2,id:id()});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.player.deadBranches,2);assert.equal(r.player.score,0);
 await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});const input={id:id(),client};r=await call('branch',input);assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.player.deadBranches,1);const uid=r.summon.uid;
 assert.equal((await call('branch',input)).player.deadBranches,1);const room=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert(room.fish.some(f=>f.uid===uid&&f.hostile&&f.hp>0));
 sqlite.prepare('UPDATE players SET dead_branches=25 WHERE id=?').run(pid);
 for(let n=1;n<20;n++){const next=await call('branch',{id:id(),client});assert.equal(next.status,200,JSON.stringify(next));}
 assert.equal((await call('branch',{id:id(),client})).status,409);
 const full=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert.equal(full.fish.filter(f=>f.summoned).length,20);assert(full.fish.some(f=>!f.summoned));assert(full.fish.filter(f=>f.summoned).every(f=>f.expires===undefined));cookie=prev;
});

test('auction routes authenticate, buy sale cards, publish metadata and settle on deadline',async()=>{
 const prev=cookie;cookie='';assert.equal((await call('auctions')).status,401);const seller=(await call('player',{name:'競標路由測試'})).player,pid=seller.id;
 sqlite.prepare('UPDATE players SET score=500000 WHERE id=?').run(pid);let r=await call('shop',{id:id(),action:'buy',itemId:'pet-sale-card',quantity:1});assert.equal(r.status,200);assert.equal(r.player.petSaleCards,1);assert.equal(r.player.score,0);
 const target=JSON.stringify({kind:'fish',index:0}),pet=id(),now=Date.now();sqlite.prepare("INSERT INTO aquarium_captures VALUES(?,'fish:0',?,1,'sunny',?,?)").run(pid,target,now,now);sqlite.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at) VALUES(?,?,'fish:0',?,1,?)").run(pid,pet,target,now);
 const auction=id();r=await call('auctions',{id:auction,action:'sell',owner:pid,petId:pet});assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.player.petSaleCards,0);
 const feed=await call('broadcasts');assert(feed.events.some(e=>e.type==='auction'&&e.id===auction&&e.target===seller.name&&e.shooter==='匿名者'&&e.shooterId===null&&e.petName));
 let inbox=await call('notices');const notice=inbox.notices.find(n=>n.type==='pet-auction'&&n.id===auction);assert(notice);assert(notice.name.includes('匿名者')&&notice.name.includes('你的寵物'));
 await call('notices',{events:[{type:'pet-auction',id:auction,shooterId:'auction'}]});inbox=await call('notices');assert(!inbox.notices.some(n=>n.id===auction));
 r=await call('auctions');assert(r.auctions.some(a=>a.id===auction&&a.owner_name===seller.name&&a.pet.level===1));
 sqlite.prepare('UPDATE pet_auctions SET ends_at=0 WHERE id=?').run(auction);r=await call('auctions');assert.equal(r.auctions.find(a=>a.id===auction).status,'returned');assert.equal(sqlite.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(pet).consumed_at,0);cookie=prev;
});
test('released pets appear in shared rooms, ignore direct clear and remain catchable',async()=>{
 const prev=cookie;cookie='';const created=await call('player',{name:'野放測試'}),pid=created.player.id,now=Date.now(),pet=id(),target=JSON.stringify({kind:'fish',index:0}),client=id();
 sqlite.prepare("INSERT INTO aquarium_captures VALUES(?,'fish:0',?,1,'sunny',?,?)").run(pid,target,now,now);sqlite.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at) VALUES(?,?,'fish:0',?,1,?)").run(pid,pet,target,now);
 const r=await call('pets',{id:id(),action:'release',petId:pet});assert.equal(r.status,200,JSON.stringify(r));assert(r.event.released);let room=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});const wild=room.world.find(f=>f.uid===r.event.uid);assert(wild);assert.equal(wild.kind,'released-pet');
 await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle',action:'clear',uids:[wild.uid]});room=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert(room.world.some(f=>f.uid===wild.uid));
 sqlite.prepare('UPDATE players SET ball_master=1 WHERE id=?').run(pid);const captured=await call('capture',{id:id(),client,uid:wild.uid,ballId:'capture-master'});assert.equal(captured.status,200,JSON.stringify(captured));assert(captured.capture.success);room=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert(!room.world.some(f=>f.uid===wild.uid));
 const recaptured=sqlite.prepare('SELECT id FROM pet_companions WHERE player_id=? AND consumed_at=0 ORDER BY created_at DESC LIMIT 1').get(pid);const again=await call('pets',{id:id(),action:'release',petId:recaptured.id});assert.equal(again.status,200);sqlite.prepare("UPDATE room_fish SET data=json_set(data,'$.expires',?) WHERE uid=?").run(Date.now()-1,again.event.uid);room=await call('room',{client,x:.5,hookX:.5,hookY:.6,state:'idle'});assert(!room.world.some(f=>f.uid===again.event.uid));cookie=prev;
});

test('profession fishing XP doubles while thunder and forged thunder catches grant no XP',async()=>{
 const saved=cookie;cookie='';const registered=await call('player',{name:'職業雷雲驗證'}),pid=registered.player.id;
 sqlite.prepare("UPDATE players SET fishing_xp=144060,profession='thunder',job_xp=1234,earned=10000,score=100000 WHERE id=?").run(pid);
 const request={id:id(),targets:[{kind:'fish',index:0,weight:.3}]};const storm=await call('storm',request);assert.equal(storm.status,200);assert.equal(storm.player.fishingXp,144060);assert.equal(storm.player.jobXp,1234);const replay=await call('storm',request);assert.equal(replay.player.jobXp,1234);
 for(const extra of [{lightning:true},{source:'storm'}])assert.equal((await call('catches',{id:id(),kind:'fish',index:0,weight:.3,...extra})).status,400);
 const normal={id:id(),kind:'fish',index:0,weight:.3};const caught=await call('catches',normal);assert.equal(caught.status,200);assert.equal(caught.player.fishingXp,144060);assert.equal(caught.player.jobXp,1434);assert.equal((await call('catches',normal)).player.jobXp,1434);
 const entry=await call('professions');assert.equal(entry.status,200);assert.equal(entry.progress.level,1);cookie=saved;
});

test('profession transfer preserves lifetime rank and future job XP advances both global and personal level rankings',async()=>{
 const saved=cookie;cookie='';const registered=await call('player',{name:'轉職排行驗證'}),pid=registered.player.id;
 sqlite.prepare("UPDATE players SET fishing_xp=144060,job_xp=0,profession='',score=10000 WHERE id=?").run(pid);
 const before=await call('leaderboard');assert.equal(before.status,200);const oldRank=before.levels.me.rank,oldXp=before.levels.me.fishingXp;
 assert.equal((await call('professions',{id:id(),action:'start',profession:'pirate'})).status,200);
 sqlite.prepare('UPDATE profession_quests SET data=? WHERE player_id=?').run(JSON.stringify({job:'pirate',items:['material-0','material-1','material-2'],trial:{id:id(),step:6,due:0,deadline:0}}),pid);
 const transferred=await call('professions',{id:id(),action:'complete'});assert.equal(transferred.status,200);assert.equal(transferred.progress.level,1);
 const after=await call('leaderboard');assert.equal(after.levels.me.rank,oldRank);assert.equal(after.levels.me.fishingXp,oldXp);assert.equal(after.levels.me.jobLevel,1);assert.equal(after.levels.me.level,before.levels.me.level);
 sqlite.prepare('UPDATE players SET job_xp=232500 WHERE id=?').run(pid);const grown=await call('leaderboard');assert.equal(grown.levels.me.fishingXp,oldXp+232500);assert(grown.levels.me.rank<=oldRank);assert.equal(grown.levels.me.jobLevel,10);
 const inTop=grown.levels.entries.find(p=>p.id===pid);if(inTop)assert.equal(inTop.rank,grown.levels.me.rank);
 cookie=saved;
});

test('backpack endpoint authenticates, heals one selected pet and character with trusted stock, and GM-only level changes stay protected',async()=>{
 const saved=cookie;cookie='';const p=(await call('player',{name:'背包整合驗證'})).player,client=id();
 const anonymous=await gameApi(new Request('https://fishing.test/api/backpack'),'backpack');assert.equal(anonymous.status,401);
 sqlite.prepare('UPDATE players SET score=100000 WHERE id=?').run(p.id);
 let bought=await call('shop',{id:id(),action:'buy',itemId:'red-potion',quantity:2});assert.equal(bought.status,200);assert.equal(bought.player.redPotions,2);assert.equal(bought.player.score,80000);
 bought=await call('shop',{id:id(),action:'buy',itemId:'pet-red-potion',quantity:1});assert.equal(bought.player.petRedPotions,1);assert.equal(bought.player.score,70000);
 sqlite.prepare('INSERT INTO player_health VALUES(?,75,0,0) ON CONFLICT(player_id) DO UPDATE SET wounds=75').run(p.id);
 const heal={id:id(),action:'use-potion',itemId:'red-potion'};const healed=await call('backpack',heal);assert.equal(healed.status,200);assert.equal(healed.player.redPotions,1);assert.equal(healed.outcome.healed,50);assert.equal((await call('backpack',heal)).player.redPotions,1);
 const pet=id();sqlite.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,wounds,created_at) VALUES(?,?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',1,70,0)").run(p.id,pet);
 const petHeal=await call('backpack',{id:id(),action:'use-potion',itemId:'pet-red-potion',petId:pet});assert.equal(petHeal.status,200);assert.equal(petHeal.player.petRedPotions,0);assert.equal(petHeal.pets.find(t=>t.id===pet).hp,85);
 assert.equal((await call('gm',{id:id(),action:'set-level',targetId:p.id,level:70})).status,403);
 cookie=saved;
});

test('authenticated robbery routes buy/use cards, protect answers and acknowledge notices without changing payouts',async()=>{
 const saved=cookie;cookie='';const a=(await call('player',{name:'強劫路由甲'})).player,ca=cookie;
 cookie='';const b=(await call('player',{name:'強劫路由乙'})).player,cb=cookie;
 cookie='';const c=(await call('player',{name:'強劫路由丙'})).player,cc=cookie;
 sqlite.prepare('UPDATE players SET score=300000 WHERE id IN (?,?,?)').run(a.id,b.id,c.id);
 assert.equal((await asSession('','robbery')).status,401);
 const buy=await asSession(ca,'shop',{id:id(),action:'buy',itemId:'robbery-card',quantity:1});assert.equal(buy.status,200);assert.equal(buy.player.robberyCards,1);assert.equal(buy.player.score,200000);
 const event={id:id(),action:'rob',targetId:b.id,amount:10000};
 assert.equal((await asSession(ca,'robbery',event,{Origin:'https://other.test'})).status,403);
 const opened=await asSession(ca,'robbery',event);assert.equal(opened.status,200);assert.equal(opened.player.robberyCards,0);assert.equal(opened.player.score,190000);
 const view=await asSession(cb,'robbery');assert.equal(view.status,200);assert.equal(view.held,10000);assert(!JSON.stringify(view).includes(a.id));assert(!JSON.stringify(view).includes(a.name));
 const roster=await asSession(cb,'robbery?mode=players&case='+opened.outcome.id+'&search='+encodeURIComponent(a.name));assert.equal(roster.players[0].id,a.id);assert(!('score' in roster.players[0]));
 assert.equal((await asSession(cc,'robbery?mode=players&case='+opened.outcome.id)).status,404);
 const wrong=await asSession(cb,'robbery',{id:id(),action:'guess',caseId:opened.outcome.id,suspectId:c.id});assert.equal(wrong.status,200);assert.equal(wrong.outcome.status,'escaped');assert(!JSON.stringify(wrong).includes(a.id));assert(!JSON.stringify(wrong).includes(a.name));
 const notices=await asSession(cb,'notices');assert.equal(notices.notices.length,2);assert(notices.notices.every(n=>n.type==='robbery'&&n.shooterId==='robbery'));assert(!JSON.stringify(notices).includes(a.id));assert(!JSON.stringify(notices).includes(a.name));
 const balance=notices.player.score;const read=await asSession(cb,'notices',{events:notices.notices.map(n=>({type:n.type,id:n.id,shooterId:n.shooterId})),animations:notices.notices.map(n=>({type:n.type,id:n.id,shooterId:n.shooterId}))});assert.equal(read.status,200);assert.equal(read.notices.length,0);assert.equal(read.player.score,balance);
 assert.equal((await asSession(ca,'robbery')).player.score,210000);cookie=saved;
});

test('suggestion route protects the GM queue and delivers review and release updates to the proposer', async t => {
  const originalCookie = cookie;
  t.after(() => { cookie = originalCookie; });
  async function register(name) {
    cookie = '';
    const result = await call('player', { name });
    assert.equal(result.status, 201);
    return cookie;
  }

  const author = await register('建議提案人');
  const reader = await register('建議讀者');
  const { session: gm } = await gmLogin();
  const submit = { action: 'submit', id: id(), title: '  調整釣竿音量  ', details: '希望能單獨調整捲線音效。' };
  assert.equal((await asSession('', 'suggestions', submit)).status, 401);
  assert.equal((await asSession(author, 'suggestions', submit, { Origin: 'https://other.test' })).status, 403);
  const submitted = await asSession(author, 'suggestions', submit);
  assert.equal(submitted.status, 200, JSON.stringify(submitted));
  const pending = submitted.item;
  assert.equal(pending.title, submit.title.trim());
  assert.equal(pending.status, 'pending');
  assert.equal(pending.authorName, '建議提案人');
  assert.equal((await asSession(author, 'suggestions', submit)).item.id, pending.id);
  assert.equal((await asSession(author, 'suggestions?view=mine')).items.filter(row => row.id === pending.id).length, 1);
  assert.equal((await asSession(reader, 'suggestions?view=review')).status, 403);
  assert.ok(!(await asSession(reader, 'suggestions?view=mine')).items.some(row => row.id === pending.id));
  assert.ok(!(await asSession(reader, 'suggestions?view=board')).items.some(row => row.id === pending.id));
  const queue = await asSession(gm, 'suggestions?view=review&status=pending');
  assert.equal(queue.canReview, true);
  assert.ok(queue.items.some(row => row.id === pending.id));

  const approve = {
    action: 'review', id: id(), suggestionId: pending.id, revision: pending.revision,
    status: 'approved', reply: '已排入音效調整。'
  };
  assert.equal((await asSession(author, 'suggestions', { ...approve, isGm: true })).status, 403);
  const approved = await asSession(gm, 'suggestions', approve);
  assert.equal(approved.status, 200, JSON.stringify(approved));
  assert.equal((await asSession(gm, 'suggestions', approve)).item.revision, approved.item.revision);
  const listed = (await asSession(reader, 'suggestions?view=board')).items.find(row => row.id === pending.id);
  assert.equal(listed.status, 'approved');
  assert.equal(listed.reply, approve.reply);
  assert.equal((await asSession(gm, 'suggestions', { ...approve, id: id(), status: 'declined' })).status, 409);

  const released = await asSession(gm, 'suggestions', {
    ...approve, id: id(), revision: approved.item.revision, status: 'implemented', reply: '已加入音量滑桿。'
  });
  assert.equal(released.status, 200, JSON.stringify(released));
  assert.equal((await asSession(author, 'suggestions?view=mine')).items.find(row => row.id === pending.id).status, 'implemented');
  const notices = (await asSession(author, 'notices')).notices.filter(row => row.shooterId === 'suggestion');
  assert.equal(notices.length, 2);
  assert.ok(notices.every(row => row.name.includes(pending.title)));
  assert.ok(!(await asSession(reader, 'notices')).notices.some(row => row.shooterId === 'suggestion'));
  const ack = { events: notices.map(({ type, id, shooterId }) => ({ type, id, shooterId })) };
  await asSession(reader, 'notices', ack);
  assert.equal((await asSession(author, 'notices')).notices.filter(row => row.shooterId === 'suggestion').length, 2);
  const acknowledged = await asSession(author, 'notices', ack);
  assert.equal(acknowledged.status, 200);
  assert.ok(!acknowledged.notices.some(row => row.shooterId === 'suggestion'));
});

// Run directly: node tests/accounts-worker.mjs. Real workerd crypto + local D1.
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {digest} from '../lib/account-security.mjs';
const require=createRequire(import.meta.url),runtime=createRequire(require.resolve('wrangler/package.json'));
const {Miniflare}=runtime('miniflare');
const mf=new Miniflare({compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],modulesRoot:process.cwd(),modules:[
 {type:'ESModule',path:path.resolve('tests/account-worker.mjs'),contents:`import {accountsApi,accountSession} from '../lib/accounts-api.mjs';
 const publicPlayer=p=>({id:p.id,name:p.name,score:p.score,fishingXp:p.fishing_xp,dragonMask:p.dragon_mask,inventory:JSON.parse(p.inventory),isGm:!!p.is_gm});
 export default{async fetch(request,env){const args={database:env.DB,publicPlayer};if(new URL(request.url).pathname==='/player'){const p=await accountSession(env.DB,request);return Response.json(p?publicPlayer(p):null,{status:p?200:401});}return accountsApi(request,args);}};`},
 ...['lib/accounts-api.mjs','lib/account-security.mjs'].map(name=>({type:'ESModule',path:path.resolve(name),contents:fs.readFileSync(name,'utf8')}))
]});
try{
 const db=await mf.getD1Database('DB');
 const migrations=fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort();
 const apply=async names=>{for(const name of names)for(const sql of fs.readFileSync('drizzle/'+name,'utf8').split('--> statement-breakpoint').map(s=>s.replace(/^\s*--.*$/gm,'').trim()).filter(Boolean))await db.prepare(sql).run();};
 await apply(migrations.filter(n=>Number(n.slice(0,4))<=25));
 // Seed a pre-account v51 database only in memory; no test creation route ships.
 const oldId=crypto.randomUUID(),oldToken='31'.repeat(32),receipt=crypto.randomUUID();
 await db.prepare(`INSERT INTO players(id,session_hash,name,score,total,fish,earned,fishing_xp,dragon_mask,inventory,equipment,caught,bombs,pistols,hands,maps,created_at,updated_at) VALUES(?,?,'老釣手',12345,21,'{"carp":{"count":2,"best":2.5}}',12345,6200,21,'["rod-coral","boat-teal"]','{"rod":"rod-coral","boat":"boat-teal"}','{"fish:carp":true}',2,1,3,4,1,2)`).bind(oldId,digest(oldToken)).run();
 await db.prepare('INSERT INTO catch_events(player_id,event_id,points,applied,created_at) VALUES(?,?,12345,1,1)').bind(oldId,receipt).run();
 await db.prepare("INSERT INTO quests(player_id,id,target,goal,progress,reward,bonus,state) VALUES(?,?,1,5,3,1200,'map','active')").bind(oldId,crypto.randomUUID()).run();
 const v51=await db.prepare('SELECT * FROM players WHERE id=?').bind(oldId).first(),oldReceipts=await db.prepare('SELECT * FROM catch_events').all(),oldQuest=await db.prepare('SELECT * FROM quests').all();
 await apply(migrations.filter(n=>Number(n.slice(0,4))>25));
 const migrated={...v51,ball_basic:0,ball_great:0,ball_ultra:0};assert.deepEqual(await db.prepare('SELECT * FROM players WHERE id=?').bind(oldId).first(),migrated);
 assert.deepEqual((await db.prepare('SELECT * FROM catch_events').all()).results,oldReceipts.results);assert.deepEqual((await db.prepare('SELECT * FROM quests').all()).results,oldQuest.results);
 const request=async(route,input,cookie='')=>{const response=await mf.dispatchFetch('https://lab.example'+route,{method:input?'POST':'GET',headers:{Origin:'https://lab.example','Content-Type':'application/json',Cookie:cookie},...(input?{body:JSON.stringify(input)}:{})});const data=await response.json();return{status:response.status,data,cookie:response.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')};};
 const old={cookie:'angus_player='+oldToken,data:{player:{id:oldId}}};assert.equal((await request('/player',null,old.cookie)).status,401);
 const preview=await request('/account',null,old.cookie);assert.equal(preview.data.mode,'bind');assert.equal(preview.data.player.score,12345);
 const credentials={username:'worker_test',password:'Workerd123!',confirmPassword:'Workerd123!',recoveryQuestion:'第一隻寵物？',recoveryAnswer:'Oreo'};
 const bound=await request('/account',{...credentials,action:'bind',playerId:old.data.player.id},old.cookie);assert.equal(bound.status,201,JSON.stringify(bound.data));assert.equal(bound.data.player.id,old.data.player.id);assert.equal(bound.data.player.score,12345);assert.equal(bound.data.player.dragonMask,21);
 const {session_hash:previousHash,...previousData}=migrated,{session_hash:boundHash,...boundData}=await db.prepare('SELECT * FROM players WHERE id=?').bind(oldId).first();assert.notEqual(boundHash,previousHash);assert.deepEqual(boundData,previousData);
 assert.deepEqual((await db.prepare('SELECT * FROM catch_events').all()).results,oldReceipts.results);assert.deepEqual((await db.prepare('SELECT * FROM quests').all()).results,oldQuest.results);
 assert.equal((await request('/player',null,bound.cookie)).status,200);
 assert.equal((await request('/account',{action:'logout'},bound.cookie)).status,200);assert.equal((await request('/player',null,bound.cookie)).status,401);
 const login=await request('/account',{...credentials,action:'login'});assert.equal(login.status,200,JSON.stringify(login.data));assert.equal(login.data.player.id,old.data.player.id);
 const fresh=await request('/account',{...credentials,username:'new_worker',action:'register',name:'新釣手'});assert.equal(fresh.status,201,JSON.stringify(fresh.data));assert.equal(fresh.data.player.score,0);
 const before=await db.prepare('SELECT * FROM players WHERE id=?').bind(old.data.player.id).first();
 const question=await request('/account',{action:'recovery-question',username:credentials.username});assert.equal(question.status,200);assert.equal(question.data.question,'第一隻寵物?');
 const recovery={action:'recover',username:credentials.username,answer:' Oreo ',newPassword:'abcd',confirmPassword:'abcd'};
 assert.equal((await request('/account',{...recovery,answer:'wrong'})).status,401);
 const reset=await request('/account',recovery);assert.equal(reset.status,200,JSON.stringify(reset.data));assert.equal((await request('/player',null,login.cookie)).status,401);
 const recovered=await request('/account',{action:'login',username:credentials.username,password:'abcd'});assert.equal(recovered.status,200,JSON.stringify(recovered.data));assert.equal(recovered.data.player.id,old.data.player.id);
 assert.deepEqual(await db.prepare('SELECT * FROM players WHERE id=?').bind(old.data.player.id).first(),before);
 const setup=await request('/account',{action:'set-recovery',currentPassword:'abcd',recoveryQuestion:'另一個問題',recoveryAnswer:'新答案'},recovered.cookie);assert.equal(setup.status,200,JSON.stringify(setup.data));
 assert.equal((await request('/account',recovery)).status,401);
 assert.equal((await request('/player',null,fresh.cookie)).status,200);
 console.log('PASS: v51 populated database migration in real D1, native workerd scrypt, legacy-cookie binding, all player fields/receipts/quests retained, registration, login/logout and password recovery.');
}finally{await mf.dispose();}

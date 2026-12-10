// Exercise escrow transactions against Cloudflare's real local Worker / D1 engine.
import {createRequire} from 'node:module';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),runtime=createRequire(require.resolve('wrangler/package.json')),{Miniflare}=runtime('miniflare'),files=new Map();
function include(name){if(files.has(name))return;const contents=fs.readFileSync(name,'utf8');files.set(name,{type:'ESModule',path:path.resolve(name),contents});for(const m of contents.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g))if(m[1].startsWith('.'))include(path.normalize(path.join(path.dirname(name),m[1])));}
include('lib/robbery-api.mjs');
const mf=new Miniflare({compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],modulesRoot:process.cwd(),modules:[{type:'ESModule',path:path.resolve('tests/robbery-memory-entry.mjs'),contents:`import {robberyApi} from '../lib/robbery-api.mjs';class InputError extends Error{constructor(m,status=400){super(m);this.status=status;}}export default{async fetch(r,env){const body=await r.json(),player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(body.player).first();try{return Response.json(await robberyApi({database:env.DB,player,input:body.input,query:new URLSearchParams(body.query),now:body.now,publicPlayer:p=>({id:p.id,score:p.score,robberyCards:p.robbery_cards}),InputError}));}catch(e){return Response.json({error:e.message},{status:e.status||500});}}};`},...files.values()]});
try{
 const db=await mf.getD1Database('DB');
 for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())for(const sql of fs.readFileSync('drizzle/'+name,'utf8').split('--> statement-breakpoint').map(s=>s.replace(/^\s*--.*$/gm,'').trim()).filter(Boolean))await db.prepare(sql).run();
 const a=crypto.randomUUID(),b=crypto.randomUUID(),c=crypto.randomUUID(),now=Date.parse('2026-11-17T10:00:00+08:00');
 for(const [pid,name] of [[a,'秘密強劫者'],[b,'受害者'],[c,'路人']])await db.prepare('INSERT INTO players(id,session_hash,name,score,robbery_cards,created_at,updated_at) VALUES(?,?,?,100000,2,?,?)').bind(pid,pid,name,now,now).run();
 const call=async(player,input=null,expected=200)=>{const r=await mf.dispatchFetch('https://memory.test/',{method:'POST',body:JSON.stringify({player,input,now})}),data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;};
 const rob={id:crypto.randomUUID(),action:'rob',targetId:b,amount:10000};
 const first=await Promise.all([call(a,rob),call(a,rob)]);assert.equal(first[0].outcome.id,first[1].outcome.id);
 let victim=await call(b);assert.equal(victim.player.score,90000);assert.equal(victim.held,10000);assert(!JSON.stringify(victim).includes(a));assert(!JSON.stringify(victim).includes('秘密強劫者'));
 const guess={id:crypto.randomUUID(),action:'guess',caseId:first[0].outcome.id,suspectId:c};
 await Promise.all([call(b,guess),call(b,guess)]);victim=await call(b);assert.equal(victim.outcome,undefined);assert.equal(victim.cases[0].status,'escaped');assert.equal(victim.held,0);assert(!JSON.stringify(victim).includes(a));assert(!JSON.stringify(victim).includes('秘密強劫者'));assert.equal((await call(a)).player.score,110000);
 const next=await call(a,{...rob,id:crypto.randomUUID()});const correct={id:crypto.randomUUID(),action:'guess',caseId:next.outcome.id,suspectId:a};
 await Promise.all([call(b,correct),call(b,correct)]);victim=await call(b);assert.equal(victim.player.score,100000);assert.equal((await call(a)).player.score,100000);assert.equal(victim.cases.find(x=>x.id===next.outcome.id).attackerName,'秘密強劫者');
 assert.equal((await db.prepare("SELECT count(*) AS n FROM pet_battle_notices WHERE actor='robbery'").first()).n,8);
 const failed=await call(c,{...rob,id:crypto.randomUUID(),amount:100001},409);assert(failed.error);assert.equal((await call(c)).player.robberyCards,2);assert.equal((await call(b)).player.score,100000);
 console.log('PASS: native Worker/D1 escrow, concurrent retries, wrong-answer privacy, correct-answer reveal, conservation and overdraft protection.');
}finally{await mf.dispose();}

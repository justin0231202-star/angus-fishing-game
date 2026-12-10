import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GameCloud} from '../public/cloud.mjs';

test('binding the same character resumes saved catches with their original event IDs and preserves other characters queues',async t=>{
 const original=globalThis.localStorage,oldPlayer={id:'old-player',name:'老玩家',score:100,fish:{}},event={id:'original-retry-id',kind:'fish',index:0,weight:.3};
 const pending=[{playerId:oldPlayer.id,event,result:{kind:'fish',index:0,points:20}},{playerId:'someone-else',event:{id:'untouched',kind:'fish',index:1},result:{kind:'fish',index:1}}];
 const values=new Map([['angus-player-v1',JSON.stringify({id:oldPlayer.id,name:oldPlayer.name})],['angus-pending-catches-v1',JSON.stringify(pending)]]);
 globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};t.after(()=>{globalThis.localStorage=original;});
 const sent=[],records=[],cloud=new GameCloud({onRecord:r=>records.push(r),onStatus(){},onRanking(){},onIdentity(){}});
 cloud.request=async(path,options)=>{if(path==='player')return{player:null};if(path==='catches'){sent.push(JSON.parse(options.body));return{player:{...oldPlayer,score:120}};}return{entries:[]};};
 await cloud.load();assert.equal(cloud.player,null);assert.deepEqual(cloud.queue,pending);
 await cloud.acceptAccount(oldPlayer);assert.deepEqual(sent,[event]);assert.equal(cloud.player.id,oldPlayer.id);assert.equal(records.at(-1).score,120);
 assert.deepEqual(JSON.parse(values.get('angus-pending-catches-v1')),[pending[1]]);assert.equal(JSON.parse(values.get('angus-player-v1')).id,oldPlayer.id);
});

test('failed catch synchronization after binding retains the original receipt for a later retry',async t=>{
 const original=globalThis.localStorage;globalThis.localStorage={getItem:()=>null,setItem(){}};t.after(()=>{globalThis.localStorage=original;});
 const cloud=new GameCloud({onRecord(){},onStatus(){},onRanking(){},onIdentity(){}}),pending={playerId:'self',event:{id:'still-same',kind:'fish',index:0},result:{kind:'fish',index:0}};
 cloud.queue=[pending];cloud.request=async(path)=>{if(path==='catches')throw new Error('暫時離線');return{entries:[]};};
 await cloud.acceptAccount({id:'self',name:'玩家',score:0,fish:{}});assert.deepEqual(cloud.queue,[pending]);
});

test('production promotion includes no demo account endpoint or cross-site data bridge, and retains Site identity',()=>{
 const root=new URL('../',import.meta.url),hosting=JSON.parse(fs.readFileSync(new URL('.openai/hosting.json',root),'utf8'));
 assert.equal(hosting.project_id,'appgprj_6ab4c2ce73848191b099792b8c3a29ee');assert.equal(hosting.d1,'DB');
 assert(!fs.existsSync(new URL('app/api/account-lab',root)));assert(!fs.existsSync(new URL('lib/account-lab.mjs',root)));
 for(const name of ['game/index.html','public/account-entry.mjs','public/game.mjs','lib/accounts-api.mjs'])assert.doesNotMatch(fs.readFileSync(new URL(name,root),'utf8'),/accountFixture|\/api\/account-lab|\/prototype\/|angus-boss-lab\./);
 const sql=fs.readFileSync(new URL('drizzle/0026_classy_pride.sql',root),'utf8');assert.doesNotMatch(sql,/^\s*(DROP|DELETE|UPDATE|ALTER)\b/im);assert.equal((sql.match(/CREATE TABLE/g)||[]).length,3);
});

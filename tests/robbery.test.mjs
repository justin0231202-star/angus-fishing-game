import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {robberyApi} from '../lib/robbery-api.mjs';
import {levelLeaderboard} from '../lib/leaderboard-api.mjs';
import {purchaseSupply} from '../lib/commerce-api.mjs';
import {stocksApi} from '../lib/stocks-api.mjs';
import {shopItem} from '../public/catalog.mjs';
import {backpackStacks,BACKPACK_SIZE,BACKPACK_ITEMS} from '../public/backpack-rules.mjs';
import {jobRequiredXp} from '../public/professions.mjs';
const now=Date.parse('2026-11-17T10:00:00+08:00');
function setup(t){const f=fixture(t,now),a=f.player('pirate',jobRequiredXp(15)),b=f.player('beggar',jobRequiredXp(10)),c=f.player();
 for(const [p,name] of [[a,'神秘海盜'],[b,'受害釣友'],[c,'無辜路人']])f.sql.prepare('UPDATE players SET name=? WHERE id=?').run(name,p.id);
 const pub=p=>({id:p.id,name:p.name,score:p.score,robberyCards:p.robbery_cards}),context=p=>({database:f.database,player:f.get(p),publicPlayer:pub,InputError,now});
 const call=(p,input=null,query='')=>robberyApi({...context(p),input,query:new URLSearchParams(query)});
 const buy=(p=a,quantity=1,event=id())=>purchaseSupply({...context(p),item:shopItem('robbery-card'),input:{id:event,quantity}});
 const rob=(amount=100000,targetId=b.id)=>({id:id(),action:'rob',amount,targetId});
 const guess=(caseId,suspectId=a.id)=>({id:id(),action:'guess',caseId,suspectId});
 const notices=p=>f.sql.prepare("SELECT * FROM pet_battle_notices WHERE recipient=? AND actor='robbery' ORDER BY created,event").all(p.id);
 return {...f,a,b,c,call,buy,rob,guess,notices,context};
}
test('100000 Token card purchase is idempotent, stackable and fits the 24-slot backpack',async t=>{
 const f=setup(t),event=id();assert.equal(shopItem('robbery-card').price,100000);await f.buy(f.a,2,event);await f.buy(f.a,2,event);assert.equal(f.get(f.a).score,800000);assert.equal(f.get(f.a).robbery_cards,2);
 assert.equal(backpackStacks({robberyCards:2}).find(x=>x.id==='robbery-card').count,2);assert(BACKPACK_ITEMS.length<=BACKPACK_SIZE);
});
test('successful use freezes equal funds and sends private anonymous notifications exactly once',async t=>{
 const f=setup(t);await f.buy();const event=f.rob(),first=await f.call(f.a,event);await f.call(f.a,event);
 assert.equal(f.get(f.a).score,800000);assert.equal(f.get(f.b).score,900000);assert.equal(f.get(f.a).robbery_cards,0);assert.equal(first.held,100000);
 const victim=await f.call(f.b);assert.equal(victim.awaiting,1);assert.equal(victim.held,100000);assert.equal(victim.cases[0].id,first.outcome.id);
 for(const text of [JSON.stringify(victim),JSON.stringify(f.notices(f.b))]){assert(!text.includes(f.a.id));assert(!text.includes('神秘海盜'));}
 assert.equal(f.notices(f.a).length,1);assert.equal(f.notices(f.b).length,1);assert.equal(f.notices(f.b)[0].actor,'robbery');
 assert.equal(f.get(f.a).score+f.get(f.b).score+2*first.outcome.amount,1900000);
});
test('correct guess returns victim funds plus attacker deposit, preserves XP and pays once',async t=>{
 const f=setup(t);await f.buy();const {outcome}=await f.call(f.a,f.rob()),event=f.guess(outcome.id);const before=f.get(f.b);const result=await f.call(f.b,event);await f.call(f.b,event);
 assert.equal(result.outcome.status,'caught');assert.equal(result.outcome.attackerName,'神秘海盜');assert.equal(result.outcome.received,200000);assert.equal(result.held,0);assert.equal(result.awaiting,0);
 assert.equal(f.get(f.a).score,800000);assert.equal(f.get(f.b).score,1100000);assert.equal(f.notices(f.a).length,2);assert.equal(f.notices(f.b).length,2);
 for(const field of ['earned','fishing_xp','job_xp','storm_uses'])assert.equal(f.get(f.b)[field],before[field]);
 await assert.rejects(f.call(f.b,f.guess(outcome.id,f.c.id)),/只能猜一次/);
});
test('wrong guess pays attacker both amounts but never reveals answer to victim even in history',async t=>{
 const f=setup(t);await f.buy();const {outcome}=await f.call(f.a,f.rob());const event=f.guess(outcome.id,f.c.id);await f.call(f.b,event);await f.call(f.b,event);
 assert.equal(f.get(f.a).score,1000000);assert.equal(f.get(f.b).score,900000);
 const victim=await f.call(f.b);assert.equal(victim.cases[0].status,'escaped');assert.equal(victim.cases[0].guessedName,'無辜路人');assert.equal(victim.cases[0].received,0);
 for(const text of [JSON.stringify(victim),JSON.stringify(f.notices(f.b))]){assert(!text.includes('神秘海盜'));assert(!text.includes(f.a.id));}
 const actor=await f.call(f.a);assert.equal(actor.cases[0].attackerName,'神秘海盜');assert.equal(actor.cases[0].received,200000);
});
test('concurrent duplicate card use and simultaneous guesses cannot double freeze or double pay',async t=>{
 const f=setup(t);await f.buy();const request=f.rob();const results=await Promise.all([f.call(f.a,request),f.call(f.a,request)]);assert.equal(results[0].outcome.id,results[1].outcome.id);const caseId=results[0].outcome.id;
 const guesses=await Promise.allSettled([f.call(f.b,f.guess(caseId)),f.call(f.b,f.guess(caseId,f.c.id))]);assert.equal(guesses.filter(x=>x.status==='fulfilled').length,1);assert.equal(f.get(f.a).score+f.get(f.b).score,1900000);assert.equal(f.notices(f.a).length,2);assert.equal(f.notices(f.b).length,2);
});
test('either insufficient balance or no card rejects without changing any inventory or creating notices',async t=>{
 const f=setup(t);await assert.rejects(f.call(f.a,f.rob()),e=>e.status===409);await f.buy();
 for(const [actor,target,amount] of [[f.a,f.b,900001],[f.a,f.b,1000001]])await assert.rejects(f.call(actor,f.rob(amount,target.id)),e=>e.status===409);
 f.sql.prepare('UPDATE players SET score=99 WHERE id=?').run(f.b.id);await assert.rejects(f.call(f.a,f.rob(100)),e=>e.status===409);
 assert.equal(f.get(f.a).robbery_cards,1);assert.equal(f.get(f.a).score,900000);assert.equal(f.get(f.b).score,99);assert.equal(f.notices(f.a).length,0);
});
test('exact balances can freeze to zero and held funds cannot buy items or stocks',async t=>{
 const f=setup(t);await f.buy();f.sql.prepare('UPDATE players SET score=100000 WHERE id IN (?,?)').run(f.a.id,f.b.id);await f.call(f.a,f.rob());assert.equal(f.get(f.a).score,0);assert.equal(f.get(f.b).score,0);
 await assert.rejects(purchaseSupply({...f.context(f.b),item:shopItem('red-potion'),input:{id:id(),quantity:1}}),e=>e.status===409);
 await assert.rejects(stocksApi({...f.context(f.b),input:{id:id(),action:'buy',quantity:1,symbol:'BAY',quote:1}}),e=>e.status===409);assert.equal(f.get(f.b).score,0);
});
test('concurrent different robberies cannot overdraw a shared victim',async t=>{
 const f=setup(t);await f.buy();await f.buy(f.c);f.sql.prepare('UPDATE players SET score=100000 WHERE id=?').run(f.b.id);
 const results=await Promise.allSettled([f.call(f.a,f.rob()),f.call(f.c,f.rob())]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(f.get(f.b).score,0);assert.equal(f.get(f.a).robbery_cards+f.get(f.c).robbery_cards,1);assert.equal(f.notices(f.b).length,1);
});
test('foreign player, attacker, self and GM cannot guess or receive an invalid robbery',async t=>{
 const f=setup(t),gm=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);await f.buy();
 for(const amount of [0,-1,.5,'100',Infinity,1000000000001])await assert.rejects(f.call(f.a,f.rob(amount)),e=>e.status===400);
 await assert.rejects(f.call(f.a,f.rob(100,f.a.id)),e=>e.status===400);await assert.rejects(f.call(f.a,f.rob(100,gm.id)),e=>e.status===404);await assert.rejects(f.call(gm,f.rob()),e=>e.status===403);
 const {outcome}=await f.call(f.a,f.rob());for(const p of [f.a,f.c])await assert.rejects(f.call(p,f.guess(outcome.id,f.c.id)),e=>e.status===404||e.status===400);
 await assert.rejects(f.call(f.b,f.guess(outcome.id,gm.id)),e=>e.status===404);await assert.rejects(f.call(f.b,f.guess(outcome.id,f.b.id)),e=>e.status===400);
 assert.equal((await f.call(f.c)).cases.length,0);await assert.rejects(f.call(f.c,null,'mode=players&case='+outcome.id),e=>e.status===404);
});
test('all eligible players can be paged/searched with profession levels, without financial or answer fields',async t=>{
 const f=setup(t);for(let i=0;i<42;i++)f.player();const gm=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 const page=await f.call(f.b,null,'mode=players');assert.equal(page.players.length,40);assert.equal(page.hasMore,true);const next=await f.call(f.b,null,'mode=players&offset=40');assert(next.players.length>0);
 const all=[...page.players,...next.players];assert(all.some(x=>x.id===f.a.id));assert(!all.some(x=>x.id===f.b.id||x.id===gm.id));assert(all.every(p=>Object.keys(p).sort().join(',')==='id,level,name,profession'));
 const found=await f.call(f.b,null,'mode=players&search='+encodeURIComponent('神秘海盜'));assert.equal(found.players[0].profession,'海盜');assert.equal(found.players[0].level,15);
});
test('renaming the attacker cannot change the correct account, and pending funds survive future logins',async t=>{
 const f=setup(t);await f.buy();const request=f.rob(),{outcome}=await f.call(f.a,request);
 f.sql.prepare("UPDATE players SET name='新暱稱',realm='mist-bay' WHERE id=?").run(f.a.id);
 const future=await robberyApi({...f.context(f.b),now:now+365*86400000});assert.equal(future.held,100000);assert.equal(future.awaiting,1);
 const answer=await f.call(f.b,f.guess(outcome.id));assert.equal(answer.outcome.correct,true);assert.equal(f.get(f.b).score,1100000);
 await assert.rejects(f.call(f.a,{...request,amount:1}),/不能變更/);assert.equal(f.get(f.a).score,800000);
});
test('only lifetime level ranking remains, ignores wealth, hides GM and all other balances',async t=>{
 const f=setup(t),gm=f.player();f.sql.prepare('UPDATE players SET score=999999999,fishing_xp=0 WHERE id=?').run(f.c.id);f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 const board=await levelLeaderboard(f.database,f.get(f.b));assert.equal(board.kind,'level');assert.equal(board.entries[0].id,f.a.id);assert.equal(board.me.rank,2);assert.equal(board.levels.entries[0].id,f.a.id);assert(!board.entries.some(p=>p.id===gm.id));assert(board.entries.every(p=>!('score' in p)));assert.equal((await levelLeaderboard(f.database,null)).me,null);
});

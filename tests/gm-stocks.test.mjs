import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {stocksApi} from '../lib/stocks-api.mjs';
const now=Date.parse('2026-11-18T10:00:00+08:00');
function setup(t){const f=fixture(t,now),gm=f.player(),user=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);const call=(p=gm,input=null,time=now)=>stocksApi({database:f.database,player:f.get(p),input,publicPlayer:p=>({id:p.id}),InputError,now:time,rng:()=>.5});const adjust=(percent,quote=1)=>({id:id(),action:'gm-adjust',symbol:'BAY',percent,quote});return {...f,gm,user,call,adjust};}
test('GM adjustment updates quotes/candles/extrema, invalidates old trades, preserves balances and volume; retries exactly once',async t=>{
 const f=setup(t);await f.call();const balance=f.get(f.gm).score,input=f.adjust(20);await Promise.all([f.call(f.gm,input),f.call(f.gm,input)]);let r=await f.call();let s=r.market.stocks.find(s=>s.symbol==='BAY');assert.equal(s.price,120);assert.equal(s.high,120);assert.equal(r.market.chart.candles.at(-1).c,120);assert.equal(r.market.version,2);assert.equal(r.activity.BAY.totalVolume,0);assert.equal(f.get(f.gm).score,balance);assert.equal(f.sql.prepare('SELECT count(*) n FROM profession_actions').get().n,1);
 await assert.rejects(f.call(f.user,{id:id(),action:'buy',symbol:'BAY',quantity:1,quote:1}));
 await f.call(f.gm,f.adjust(-10,2));r=await f.call();assert.equal(r.market.stocks.find(s=>s.symbol==='BAY').price,108);
 await f.call(f.gm,input);assert.equal((await f.call()).market.version,3);
 await assert.rejects(f.call(f.gm,{...input,percent:30}));
});
test('only authenticated GM may adjust; invalid input, stale quotes and precision overflow do not change price',async t=>{
 const f=setup(t);await f.call();await assert.rejects(f.call(f.user,f.adjust(10)),e=>e.status===403);
 for(const percent of [0,-101,NaN,Infinity,'10',1.234,1e15])await assert.rejects(f.call(f.gm,f.adjust(percent)));
 await assert.rejects(f.call(f.gm,{...f.adjust(10),symbol:'FAKE'}));await assert.rejects(f.call(f.gm,f.adjust(10,99)));
 assert.equal((await f.call()).market.stocks.find(s=>s.symbol==='BAY').price,100);
 await f.call(f.gm,f.adjust(-100));assert.equal((await f.call()).market.stocks.find(s=>s.symbol==='BAY').price,1);
});
test('manual adjustment works during closed hours without opening trading and survives next opening',async t=>{
 const f=setup(t),closed=Date.parse('2026-11-18T21:00:00+08:00');let r=await f.call(f.gm,null,closed);await f.call(f.gm,f.adjust(50,r.market.version),closed);r=await f.call(f.gm,null,closed);assert.equal(r.session.open,false);assert.equal(r.market.stocks.find(s=>s.symbol==='BAY').price,150);
 await assert.rejects(f.call(f.user,{id:id(),action:'buy',symbol:'BAY',quantity:1,quote:r.market.version},closed));
 r=await f.call(f.gm,null,Date.parse('2026-11-19T09:00:00+08:00'));assert.equal(r.market.stocks.find(s=>s.symbol==='BAY').price,150);
});
const trend=(direction= -1,count=3,quote=1)=>({id:id(),action:'gm-trend',symbol:'BAY',direction,count,quote});
const plan=r=>r.gmTrends.find(s=>s.symbol==='BAY').trend;
const price=r=>r.market.stocks.find(s=>s.symbol==='BAY').price;
test('trend executes once per tick, completes, remains private and retries never reset remaining',async t=>{
 const f=setup(t);await f.call();const input=trend();await Promise.all([f.call(f.gm,input),f.call(f.gm,input)]);
 let r=await f.call();assert.equal(price(r),100);assert.equal(plan(r).remaining,3);
 const views=await Promise.all([f.call(f.gm,null,now+300000),f.call(f.gm,null,now+300000)]);assert(views.every(r=>price(r)===97&&plan(r).remaining===2));
 const publicView=await f.call(f.user,null,now+300000);assert(!('gmTrends' in publicView));assert(!('trend' in publicView.market.stocks[0]));
 await f.call(f.gm,input,now+300000);r=await f.call(f.gm,null,now+600000);assert.equal(price(r),94);assert.equal(plan(r).remaining,1);
 r=await f.call(f.gm,null,now+900000);assert.equal(price(r),91);assert.equal(plan(r).remaining,0);assert.equal(price(await f.call(f.gm,null,now+1200000)),91);
});
test('trend authorization, validation, replacement and stop preserve existing prices',async t=>{
 const f=setup(t);await f.call();await assert.rejects(f.call(f.user,trend()),e=>e.status===403);
 for(const count of [0,1001,1.5,'3'])await assert.rejects(f.call(f.gm,trend(1,count)));
 await assert.rejects(f.call(f.gm,trend(0)));await assert.rejects(f.call(f.gm,trend(1,3,99)));
 await f.call(f.gm,trend());await f.call(f.gm,trend(1,2,2));let r=await f.call(f.gm,null,now+300000);assert.equal(price(r),103);assert.equal(plan(r).remaining,1);
 const stop={id:id(),action:'gm-trend-stop',symbol:'BAY',quote:r.market.version};await f.call(f.gm,stop,now+300000);await f.call(f.gm,stop,now+300000);r=await f.call(f.gm,null,now+600000);assert.equal(price(r),103);assert.equal(plan(r),null);
});
test('trend pauses overnight and counts all elapsed eligible ticks even beyond ordinary backfill window',async t=>{
 const f=setup(t),late=Date.parse('2026-11-18T19:55:00+08:00');let r=await f.call(f.gm,null,late);await f.call(f.gm,trend(-1,2,r.market.version),late);
 r=await f.call(f.gm,null,Date.parse('2026-11-19T09:00:00+08:00'));assert.equal(price(r),100);assert.equal(plan(r).remaining,2);
 r=await f.call(f.gm,null,Date.parse('2026-11-19T09:05:00+08:00'));assert.equal(price(r),97);assert.equal(plan(r).remaining,1);
 r=await f.call(f.gm,null,Date.parse('2026-11-22T09:00:00+08:00'));assert.equal(plan(r).remaining,0);assert.equal(price(r),94);
});
test('persisted market trend rebounds then resumes, counts reverse ticks once and keeps run private',async t=>{
 const f=setup(t);await f.call();const input=trend(-1,7);await f.call(f.gm,input);
 let r=await f.call(f.gm,null,now+4*300000),before=price(r);assert.equal(plan(r).remaining,3);assert.equal(plan(r).run,4);
 const pair=await Promise.all([f.call(f.gm,null,now+5*300000),f.call(f.gm,null,now+5*300000)]);assert(pair.every(x=>price(x)>before&&plan(x).remaining===2));
 r=await f.call(f.gm,input,now+5*300000);assert.equal(plan(r).lastLeg,-1);before=price(r);
 r=await f.call(f.gm,null,now+6*300000);assert(price(r)<before);assert.equal(plan(r).remaining,1);
 const normal=await f.call(f.user,null,now+6*300000);assert(!JSON.stringify(normal).includes('lastLeg'));assert(!('gmTrends' in normal));
});

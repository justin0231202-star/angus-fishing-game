import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';import {stocksApi} from '../lib/stocks-api.mjs';
import {ETFS,COMPANIES} from '../public/stock-rules.mjs';
import {ensureFunds,basketValue} from '../lib/stock-funds.mjs';
const now=Date.parse('2026-11-19T10:00:00+08:00');
function setup(t){const f=fixture(t,now),a=f.player(),gm=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);const call=(p=a,input=null,time=now)=>stocksApi({database:f.database,player:f.get(p),input,InputError,publicPlayer:p=>({id:p.id}),now:time,rng:()=>.5,query:new URLSearchParams('symbol=TECH&period=five')});return {...f,a,gm,call};}
test('index and four funds initialize at base with real constituents; no synthetic earlier candles',async t=>{
 const f=setup(t),r=await f.call();assert.equal(r.market.index.price,10000);assert.equal(r.market.index.components,26);assert.equal(r.market.indexChart.candles.length,1);assert.equal(r.market.stocks.length,30);
 for(const d of ETFS){const s=r.market.stocks.find(s=>s.symbol===d.symbol);assert.equal(s.price,100);assert.equal(s.nav,100);assert(Math.abs(s.components.reduce((n,c)=>n+c.weight,0)-100)<1e-9);assert(s.components.every(c=>COMPANIES.some(s=>s.symbol===c.symbol)));assert(!('basket' in s));}
 assert(!('basket' in r.market.index));await assert.rejects(f.call(f.a,{id:id(),action:'buy',symbol:'BAYINDEX',quantity:1,quote:1}));
});
test('component GM changes immediately reprice index and affected funds, but unrelated funds stay fixed',async t=>{
 const f=setup(t);await f.call();const r=await f.call(f.gm,{id:id(),action:'gm-adjust',symbol:'LFK',percent:100,quote:1});
 assert.equal(r.market.index.price,10384.62);assert.equal(r.market.stocks.find(s=>s.symbol==='TECH').price,113);assert.equal(r.market.stocks.find(s=>s.symbol==='TECH').nav,112.5);assert.equal(r.market.stocks.find(s=>s.symbol==='BAY50').price,104);assert.equal(r.market.stocks.find(s=>s.symbol==='SEA').price,100);assert.equal(r.market.indexChart.candles.at(-1).c,10384.62);
 await assert.rejects(f.call(f.gm,{id:id(),action:'gm-adjust',symbol:'TECH',percent:50,quote:2}));await assert.rejects(f.call(f.gm,{id:id(),action:'gm-trend',symbol:'TECH',direction:1,count:10,quote:2}));
 const later=await f.call(f.a,null,now+300000);assert.equal(later.market.stocks.find(s=>s.symbol==='TECH').price,113);
});
test('ETF cash ownership, financed positions, shorting and total volume reuse server accounting',async t=>{
 const f=setup(t);await f.call();const order=action=>({id:id(),action,symbol:'TECH',quantity:10,quote:1});
 await f.call(f.a,order('buy'));await f.call(f.a,order('margin-long'));await f.call(f.a,order('margin-short'));let r=await f.call();assert.equal(r.positions[0].symbol,'TECH');assert.equal(r.shareholders.totalShares,20);assert.equal(r.margin.open.length,2);assert.equal(r.activity.TECH.totalVolume,30);assert.equal(r.activity.LFK.totalVolume,0);
 for(const p of r.margin.open)await f.call(f.a,{id:id(),action:'margin-close',positionId:p.id,quote:1});await f.call(f.a,order('sell'));r=await f.call();assert.equal(r.shareholders.totalShares,0);assert.equal(r.activity.TECH.totalVolume,60);assert.equal(r.performance.realized,-60);
});
test('existing market upgrade starts index at current quotes, preserves positions and never backdates funds',async t=>{
 const f=setup(t);await f.call(f.a,{id:id(),action:'buy',symbol:'BAY',quantity:10,quote:1});let data=JSON.parse(f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get().data);data.version=3;delete data.index;data.stocks=data.stocks.filter(s=>!ETFS.some(e=>e.symbol===s.symbol));data.stocks[0].price=500;f.sql.prepare("UPDATE stock_market SET data=? WHERE id='bay'").run(JSON.stringify(data));
 const r=await f.call(f.a,null,now+600000);assert.equal(r.market.index.price,10000);assert.equal(r.market.stocks.find(s=>s.symbol==='BAY50').price,100);assert.equal(r.positions[0].quantity,10);assert.equal(r.market.indexChart.candles.length,1);assert.equal(r.market.index.listedAt,now+600000);
});
test('adding missing company to index basket rebalances without a price jump',async t=>{
 const f=setup(t);await f.call();const data=JSON.parse(f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get().data);delete data.index.basket.anchors.UBER;data.index.basket.base=12345;const before=basketValue(data.index.basket,data.stocks);ensureFunds(data,now);assert.equal(basketValue(data.index.basket,data.stocks),before);assert.equal(Object.keys(data.index.basket.anchors).length,26);
});
test('regular ticks draw randomness only for companies; ETFs track basket NAV through overnight reopen',async t=>{
 const f=setup(t);await f.call();let calls=0;
 const r=await stocksApi({database:f.database,player:f.get(f.a),InputError,publicPlayer:p=>({id:p.id}),now:now+300000,rng:()=>{calls++;return .99;}});assert.equal(calls,26*3);
 const data=JSON.parse(f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get().data);
 for(const def of ETFS){const s=data.stocks.find(s=>s.symbol===def.symbol);assert.equal(s.price,Math.max(1,Math.round(basketValue(s.basket,data.stocks))));}
 const closed=await f.call(f.a,null,Date.parse('2026-11-19T21:00:00+08:00')),reopen=await f.call(f.a,null,Date.parse('2026-11-20T09:00:00+08:00'));
 assert.equal(reopen.market.index.price,closed.market.index.price);assert.equal(reopen.market.index.change,0);
 for(const d of ETFS)assert.equal(reopen.market.stocks.find(s=>s.symbol===d.symbol).price,closed.market.stocks.find(s=>s.symbol===d.symbol).price);
});

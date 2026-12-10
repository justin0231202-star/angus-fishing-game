import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {stocksApi,marketSnapshot} from '../lib/stocks-api.mjs';
import {settleMarginRisk} from '../lib/stock-margin.mjs';
import {marginValue} from '../public/stock-margin-rules.mjs';
const start=Date.parse('2026-11-19T10:00:00+08:00');
function setup(t){const f=fixture(t,start),a=f.player(),b=f.player();const call=(p=a,input=null,now=start,query='')=>stocksApi({database:f.database,player:f.get(p),input,now,query:new URLSearchParams(query),publicPlayer:p=>({id:p.id,name:p.name}),InputError,rng:()=>.5});const order=(action='margin-long',quantity=10,quote=1)=>({id:id(),action,symbol:'BAY',quantity,quote});const price=value=>{const row=f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get(),data=JSON.parse(row.data);data.stocks[0].price=value;data.stocks[0].marginPrice=value;f.sql.prepare("UPDATE stock_market SET data=?,revision=revision+1 WHERE id='bay'").run(JSON.stringify(data));};return {...f,a,b,call,order,price};}
test('cash stock orders exceed former per-order and holding limits; insufficient funds still reject',async t=>{
 const f=setup(t);f.sql.prepare('UPDATE players SET score=100000000 WHERE id=?').run(f.a.id);
 await f.call(f.a,f.order('buy',200000));const r=await f.call();assert.equal(r.positions[0].quantity,200000);assert.equal(r.cash,79800000);
 await f.call(f.a,f.order('sell',200000));assert.equal((await f.call()).positions[0].quantity,0);
 await assert.rejects(f.call(f.b,f.order('buy',200000)));assert.equal(f.get(f.b).score,1000000);
});
test('2x financed long, fees, realized profit, public holdings/volume and private accounting reconcile',async t=>{
 const f=setup(t),open=f.order();await Promise.all([f.call(f.a,open),f.call(f.a,open)]);let r=await f.call();assert.equal(r.margin.open.length,1);assert.equal(r.cash,999490);assert.equal(r.margin.open[0].debt,500);assert.equal(r.shareholders.totalShares,10);assert.equal(r.activity.BAY.todayVolume,10);
 f.price(120);r=await f.call();assert.equal(r.margin.unrealized,190);assert.equal(r.margin.open[0].payout,688);
 const close={id:id(),action:'margin-close',positionId:open.id,quote:r.market.version};await Promise.all([f.call(f.a,close),f.call(f.a,close)]);r=await f.call();assert.equal(r.cash,1000178);assert.equal(r.performance.realized,178);assert.equal(r.performance.fees,22);assert.equal(r.margin.closed[0].realized,178);assert.equal(r.activity.BAY.todayVolume,20);assert.equal(r.shareholders.totalShares,0);assert.equal(r.margin.open.length,0);
 await assert.rejects(f.call(f.a,{...close,positionId:id()}));
 const other=await f.call(f.b);assert.equal(other.margin.closed.length,0);assert.equal(other.margin.realized,0);assert(!JSON.stringify(other).includes(open.id));
});
test('short sale proceeds remain locked; falling price generates profit after cover costs',async t=>{
 const f=setup(t),open=f.order('margin-short');await f.call(f.a,open);let r=await f.call();assert.equal(r.cash,999490);assert.equal(r.shareholders.totalShares,0);assert.equal(r.margin.open[0].side,'short');assert.equal(r.activity.BAY.todaySellVolume,10);
 f.price(80);r=await f.call();assert.equal(r.margin.open[0].payout,692);await f.call(f.a,{id:id(),action:'margin-close',positionId:open.id,quote:r.market.version});r=await f.call();assert.equal(r.cash,1000182);assert.equal(r.margin.realized,182);assert.equal(r.activity.BAY.todayBuyVolume,10);
});
test('offline owners liquidate once on adverse quotes; gaps cannot debit unrelated cash',async t=>{
 const f=setup(t),open=f.order('margin-short');await f.call(f.a,open);f.price(400);
 await Promise.all([f.call(f.b),f.call(f.b)]);const r=await f.call();assert.equal(r.margin.closed[0].status,'liquidated');assert.equal(r.margin.closed[0].payout,0);assert.equal(r.margin.realized,-510);assert.equal(r.cash,999490);assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM pet_battle_notices WHERE actor='stocks'").get().n,1);assert.equal(r.activity.BAY.totalVolume,20);
 await f.call(f.a,open);assert.equal((await f.call()).margin.open.length,0);
});
test('risk settlement checks an intermediate adverse quote even if final price recovered',async t=>{
 const f=setup(t);await f.call(f.a,f.order());const m=await marketSnapshot(f.database,start,()=>.5);
 await settleMarginRisk(f.database,m,start+600000,{BAY:[{t:start+300000,p:60},{t:start+600000,p:100}]});
 const r=await f.call();assert.equal(r.margin.closed[0].close_price,60);assert.equal(r.margin.closed[0].status,'liquidated');assert.equal(r.cash,999583); // interest rounds to 1
});
test('closed market, stale quotes, foreign positions and forged orders cannot spend or close assets',async t=>{
 const f=setup(t),open=f.order();await f.call(f.a,open);
 await assert.rejects(f.call(f.b,{id:id(),action:'margin-close',positionId:open.id,quote:1}));
 for(const quantity of [0,-1,1.5,Number.MAX_SAFE_INTEGER,'10'])await assert.rejects(f.call(f.a,f.order('margin-long',quantity)));
 await assert.rejects(f.call(f.a,f.order('margin-short',100000)));await assert.rejects(f.call(f.a,f.order('margin-long',10,99)));
 await assert.rejects(f.call(f.a,f.order(),Date.parse('2026-11-19T21:00:00+08:00')));
 const r=await f.call(f.a,null,Date.parse('2026-11-19T21:00:00+08:00'));assert.equal(r.margin.open.length,1);assert.equal(r.cash,999490);
});
test('simultaneous different openings cannot overspend collateral, and interest follows elapsed time',async t=>{
 const f=setup(t);f.sql.prepare('UPDATE players SET score=600 WHERE id=?').run(f.a.id);const out=await Promise.allSettled([f.call(f.a,f.order()),f.call(f.a,f.order('margin-short'))]);assert.equal(out.filter(r=>r.status==='fulfilled').length,1);assert.equal(f.get(f.a).score,90);
 const p=(await f.call()).margin.open[0];assert.equal(marginValue(p,100,start).interest,0);assert.equal(marginValue(p,100,start+86400000).interest,p.side==='long'?1:1);assert.equal(marginValue({...p,debt:10000,notional:20000},100,start+43200000).interest,p.side==='long'?5:10);
});

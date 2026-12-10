import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {stocksApi,marketSnapshot} from '../lib/stocks-api.mjs';
import {STOCK_TICK_MS,stockFee,nextStockPrice,STOCK_PRICE_PRECISION_MAX,stockSession} from '../public/stock-rules.mjs';
const start=Date.parse('2026-11-17T10:00:00+08:00');
test('Taipei stock hours include weekends, open at 09:00 and close exactly at 20:00',()=>{
 for(const day of ['2026-11-17','2026-11-21','2026-11-22','2026-12-31']){
  for(const [time,open] of [['00:00:00',false],['08:59:59.999',false],['09:00:00',true],['19:59:59.999',true],['20:00:00',false],['23:59:59.999',false]]){
   const now=Date.parse(`${day}T${time}+08:00`),session=stockSession(now);assert.equal(session.open,open,day+' '+time);assert(session.nextOpenAt>now);assert.equal(new Date(session.nextOpenAt+8*3600000).getUTCHours(),9);
  }
 }
 assert.equal(stockSession(Date.parse('2026-12-31T20:00:00+08:00')).nextOpenAt,Date.parse('2027-01-01T09:00:00+08:00'));
});
function marketFixture(t){const f=fixture(t,start),a=f.player(),b=f.player();
 const call=(p,input=null,now=start,rng=()=>.5)=>stocksApi({database:f.database,player:f.get(p),input,publicPlayer:p=>p,InputError,now,rng});
 const trade=(action='buy',quantity=10,symbol='BAY',quote=1)=>({id:id(),action,quantity,symbol,quote});
 const position=(p=a,symbol='BAY')=>f.sql.prepare('SELECT * FROM stock_positions WHERE player_id=? AND symbol=?').get(p.id,symbol);
 return {...f,a,b,call,trade,position};
}
test('closed market rejects buys and sells without changing funds, holdings or transaction records',async t=>{
 const f=marketFixture(t);const order=f.trade();await f.call(f.a,order);const before=f.get(f.a).score,holding={...f.position()};
 for(const stamp of ['2026-11-17T20:00:00+08:00','2026-11-18T00:00:00+08:00','2026-11-18T08:59:59.999+08:00']){
  const now=Date.parse(stamp),view=await f.call(f.a,null,now);assert.equal(view.session.open,false);assert.equal(view.positions[0].quantity,10);
  for(const side of ['buy','sell'])await assert.rejects(f.call(f.a,f.trade(side,1,'BAY',view.market.version),now),e=>e.status===409&&e.message.includes('休市'));
  const replay=await f.call(f.a,order,now);assert.equal(replay.receipt.id,order.id);assert.equal(replay.player.score,before);assert.deepEqual({...f.position()},holding);assert.equal(replay.trades.length,1);
 }
 const opening=Date.parse('2026-11-18T09:00:00+08:00'),view=await f.call(f.a,null,opening);assert.equal(view.session.open,true);const sold=await f.call(f.a,f.trade('sell',1,'BAY',view.market.version),opening);assert.equal(sold.positions[0].quantity,9);
 const closing=Date.parse('2026-11-18T19:59:59.999+08:00'),late=await f.call(f.a,null,closing);await f.call(f.a,f.trade('buy',1,'BAY',late.market.version),closing);assert.equal(f.position().quantity,10);
});
test('all players share persistent quotes; holdings and history are private',async t=>{
 const f=marketFixture(t),a=await f.call(f.a),b=await f.call(f.b);assert.equal(a.market.stocks.length,30);assert.deepEqual(a.market,b.market);
 const input=f.trade();const bought=await f.call(f.a,input);assert.equal(bought.player.score,998990);assert.equal(bought.receipt.price,100);assert.equal(bought.receipt.fee,10);assert.equal(f.position().quantity,10);assert.equal(f.position().cost_basis,1010);
 const others=await f.call(f.b);assert.deepEqual(others.positions,[]);assert.deepEqual(others.trades,[]);assert.equal(others.player.score,1000000);
});
test('buy/sell fees, partial cost basis, realized losses and full liquidation reconcile',async t=>{
 const f=marketFixture(t);await f.call(f.a,f.trade('buy',3));await f.call(f.a,f.trade('sell',1));assert.equal(f.position().cost_basis,202);assert.equal(f.position().realized,-2);
 await f.call(f.a,f.trade('sell',2));assert.equal(f.position().quantity,0);assert.equal(f.position().cost_basis,0);assert.equal(f.position().realized,-6);assert.equal(f.get(f.a).score,999994);
 const p=f.get(f.a);assert.equal(p.earned,-1);assert.equal(p.job_xp,0);assert.equal(p.total,0);assert.equal(p.fishing_xp,f.get(f.b).fishing_xp);
});
test('lost-response retries and concurrent duplicate orders apply exactly once',async t=>{
 const f=marketFixture(t),order=f.trade();await Promise.all([f.call(f.a,order),f.call(f.a,order)]);await f.call(f.a,order,start+STOCK_TICK_MS);
 assert.equal(f.get(f.a).score,998990);assert.equal(f.position().quantity,10);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM stock_trades').get().n,1);
 await assert.rejects(f.call(f.a,{...order,quantity:11}),/同一筆交易/);assert.equal(f.position().quantity,10);
});
test('quantity validation and counterfeit quotes cannot alter balances',async t=>{
 const f=marketFixture(t);for(const quantity of [0,-1,.5,Infinity,NaN,'10',Number.MAX_SAFE_INTEGER+1])await assert.rejects(f.call(f.a,f.trade('buy',quantity)),e=>e.status===400);
 await assert.rejects(f.call(f.a,f.trade('buy',1,'FAKE')),e=>e.status===400);await assert.rejects(f.call(f.a,f.trade('buy',1,'BAY',123)),/行情已更新/);
 await f.call(f.a,{...f.trade(),price:0,fee:0,net:999999});assert.equal(f.get(f.a).score,998990);
});
test('insufficient funds never create stock or a negative Token balance',async t=>{
 const f=marketFixture(t);f.sql.prepare('UPDATE players SET score=100 WHERE id=?').run(f.a.id);await assert.rejects(f.call(f.a,f.trade('buy',1)),e=>e.status===409);assert.equal(f.get(f.a).score,100);assert.equal(f.position(),undefined);
 f.sql.prepare('UPDATE players SET score=101 WHERE id=?').run(f.a.id);await f.call(f.a,f.trade('buy',1));assert.equal(f.get(f.a).score,0);
});
test('concurrent purchases on different stocks cannot spend the same Token twice',async t=>{
 const f=marketFixture(t);f.sql.prepare('UPDATE players SET score=200 WHERE id=?').run(f.a.id);await f.call(f.a);
 const results=await Promise.allSettled([f.call(f.a,f.trade('buy',1)),f.call(f.a,f.trade('buy',1,'SHIP'))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert(f.get(f.a).score>=0);assert.equal(f.sql.prepare('SELECT SUM(quantity) AS n FROM stock_positions WHERE player_id=?').get(f.a.id).n,1);
});
test('concurrent sales cannot sell the same shares twice; short selling is rejected',async t=>{
 const f=marketFixture(t);await f.call(f.a,f.trade('buy',10));const results=await Promise.allSettled([f.call(f.a,f.trade('sell',10)),f.call(f.a,f.trade('sell',10))]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(f.position().quantity,0);assert.equal(f.get(f.a).score,999980);await assert.rejects(f.call(f.a,f.trade('sell',1)),/持有股數不足/);
});
test('shared market advances once per tick without daily bounds and rejects old quotes',async t=>{
 const f=marketFixture(t);await f.call(f.a);const [a,b]=await Promise.all([f.call(f.a,null,start+STOCK_TICK_MS,()=>.99),f.call(f.b,null,start+STOCK_TICK_MS,()=>.99)]);assert.equal(a.market.version,2);assert.deepEqual(a.market,b.market);
 await assert.rejects(f.call(f.a,f.trade(),start+STOCK_TICK_MS),/行情已更新/);assert.equal(f.get(f.a).score,1000000);
 const later=await f.call(f.a,null,start+30*STOCK_TICK_MS,()=>.01);for(const s of later.market.stocks){assert(s.price>s.open*1.1);assert(s.history.length<=72);}
});
test('prices beyond former daily limits permit both buying and selling',async t=>{
 const f=marketFixture(t);await f.call(f.a,f.trade('buy',10));
 const m=await marketSnapshot(f.database,start,()=>.5);
 for(const price of [110,150,90,50]){m.data.stocks[0].price=price;f.sql.prepare('UPDATE stock_market SET data=?').run(JSON.stringify(m.data));
  const bought=await f.call(f.a,f.trade('buy',1));assert.equal(bought.receipt.price,price);assert.equal(bought.market.stocks[0].limit,'');await f.call(f.a,f.trade('sell',1));}
 assert.equal(f.position().quantity,10);
});
test('a falling market can pass minus ten percent; positive integer prices survive prolonged declines',async t=>{
 const f=marketFixture(t);await f.call(f.a);const view=await f.call(f.a,null,start+30*STOCK_TICK_MS,()=>.99);
 for(const s of view.market.stocks){assert(s.price<s.open*.9);assert(s.price>=1);assert.equal(s.limit,'');}
 let price=100;for(let i=0;i<10000;i++)price=nextStockPrice(price,-.08);assert(Number.isSafeInteger(price));assert(price>=1);
 assert.equal(nextStockPrice(1,-.08),1);assert(nextStockPrice(100000,.08)>100000);assert.equal(nextStockPrice(STOCK_PRICE_PRECISION_MAX,.08),STOCK_PRICE_PRECISION_MAX);
});
test('overnight freezes the last price; next Taipei opening equals close and resets the daily reference',async t=>{
 const f=marketFixture(t),late=Date.parse('2026-11-17T19:55:00+08:00');await f.call(f.a,null,late);const m=await marketSnapshot(f.database,late,()=>.5);m.data.stocks[0].price=108;f.sql.prepare('UPDATE stock_market SET data=?').run(JSON.stringify(m.data));
 for(const stamp of ['2026-11-17T20:00:00+08:00','2026-11-18T00:00:00+08:00','2026-11-18T08:59:59+08:00']){const r=await f.call(f.a,null,Date.parse(stamp),()=>.99);assert.equal(r.market.stocks[0].price,108);assert.equal(r.market.stocks[0].open,100);}
 const next=await f.call(f.a,null,Date.parse('2026-11-18T09:00:00+08:00'),()=>.99);assert.equal(next.market.stocks[0].price,108);assert.equal(next.market.stocks[0].open,108);assert.equal(next.market.stocks[0].change,0);
 const moved=await f.call(f.a,null,Date.parse('2026-11-18T09:05:00+08:00'),()=>.99);assert.notEqual(moved.market.stocks[0].price,108);
 const idle=await f.call(f.a,null,late+60*86400000);assert.equal(idle.market.stocks[0].history.length,72);assert(idle.market.news.length<=60);
});
test('former stock holding cap is removed; minimum fee and GM rules remain intact',async t=>{
 const f=marketFixture(t);assert.equal(stockFee(10),1);assert.equal(stockFee(101),2);
 await f.call(f.a,f.trade('buy',1));f.sql.prepare('UPDATE stock_positions SET quantity=100000 WHERE player_id=?').run(f.a.id);await f.call(f.a,f.trade('buy',1));assert.equal(f.position(f.a).quantity,100001);
 f.sql.prepare('UPDATE players SET is_gm=1,score=0 WHERE id=?').run(f.b.id);const gm=await f.call(f.b,f.trade('buy',1));assert.equal(gm.receipt.net,-101);assert.equal(f.position(f.b).quantity,1);assert.equal(f.get(f.b).score,1000000000);
});

test('legacy upgrade adds ten companies without resetting existing prices, holdings or saved quotes',async t=>{
 const f=marketFixture(t);await f.call(f.a,f.trade());const old=await marketSnapshot(f.database,start);delete old.data.version;old.data.stocks=old.data.stocks.slice(0,6);for(const s of old.data.stocks){delete s.candles;delete s.high;delete s.low;delete s.recordedFrom;}old.data.stocks[0].history=[{t:start-300000,p:98},{t:start,p:100}];f.sql.prepare('UPDATE stock_market SET data=?').run(JSON.stringify(old.data));
 const [a,b]=await Promise.all([f.call(f.a),f.call(f.b)]);assert.deepEqual(a.market,b.market);assert.equal(a.market.stocks.length,30);assert.equal(new Set(a.market.stocks.map(s=>s.symbol)).size,30);assert(a.market.stocks.some(s=>s.name==='聯FK'));assert(a.market.stocks.some(s=>s.name==='抬雞店'));assert.equal(a.market.stocks[0].price,100);assert.equal(a.market.stocks[0].low,98);assert.equal(a.positions[0].quantity,10);assert.equal(a.player.score,998990);assert.equal(a.market.chart.candles[0].o,98);assert(!('candles' in a.market.stocks[0]));
 const again=await f.call(f.a);assert.deepEqual(again.market,a.market);
 const newStock=a.market.stocks.find(s=>s.name==='聯FK');const bought=await f.call(f.a,f.trade('buy',1,newStock.symbol,a.market.version));assert.equal(bought.receipt.price,newStock.initial);
});
test('month/year boundary opens at previous close and concurrent readers only record one opening',async t=>{
 const f=marketFixture(t),close=Date.parse('2026-12-31T19:55:00+08:00');await marketSnapshot(f.database,close,()=>.5);const next=Date.parse('2027-01-01T09:00:00+08:00');const [a,b]=await Promise.all([marketSnapshot(f.database,next,()=>0),marketSnapshot(f.database,next,()=>.99)]);assert.deepEqual(a.data,b.data);for(const s of a.data.stocks){assert.equal(s.price,s.open);assert.equal(s.candles.day.at(-1).n,1);assert.equal(s.candles.month.at(-1).n,1);}
});
test('v107 upgrade backfills five-minute quotes once without duplicating existing daily/monthly aggregates',async t=>{
 const f=marketFixture(t);await f.call(f.a,null,start);const old=await marketSnapshot(f.database,start+300000,()=>.6);old.data.version=2;for(const s of old.data.stocks)delete s.candles.five;const day=structuredClone(old.data.stocks[0].candles.day),month=structuredClone(old.data.stocks[0].candles.month);f.sql.prepare('UPDATE stock_market SET data=?').run(JSON.stringify(old.data));
 const view=await stocksApi({database:f.database,player:f.get(f.a),publicPlayer:p=>p,InputError,now:start+300000,query:new URLSearchParams('symbol=BAY&period=five')});assert.equal(view.market.chart.period,'five');assert.equal(view.market.chart.candles.length,2);
 const migrated=await marketSnapshot(f.database,start+300000);assert.deepEqual(migrated.data.stocks[0].candles.day,day);assert.deepEqual(migrated.data.stocks[0].candles.month,month);assert.equal(migrated.data.stocks[0].candles.five.length,2);
});

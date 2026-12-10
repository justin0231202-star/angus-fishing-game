import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {stocksApi} from '../lib/stocks-api.mjs';
import {paintStockInsights} from '../public/stock-insights-ui.mjs';
const start=Date.parse('2026-11-18T10:00:00+08:00');
function setup(t){const f=fixture(t,start),a=f.player(),b=f.player();
 const call=(p=a,input=null,query='',now=start)=>stocksApi({database:f.database,player:f.get(p),input,query:new URLSearchParams(query),publicPlayer:p=>({id:p.id,name:p.name}),InputError,now,rng:()=>.5});
 const trade=(side='buy',quantity=10,symbol='BAY')=>({id:id(),action:side,quantity,symbol,quote:1});
 return {...f,a,b,call,trade};
}
test('public holders expose names, quantities and percentages but never costs, profit or hidden GM identity',async t=>{
 const f=setup(t),gm=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 f.sql.prepare("UPDATE players SET name='<img onerror=evil>' WHERE id=?").run(f.a.id);
 await f.call(f.a,f.trade('buy',30));await f.call(f.b,f.trade('buy',10));await f.call(gm,f.trade('buy',100));
 const view=await f.call(f.b);assert.equal(view.shareholders.total,2);assert.equal(view.shareholders.totalShares,40);assert.deepEqual(view.shareholders.rows.map(r=>[r.quantity,r.percent]),[[30,75],[10,25]]);
 assert.equal(view.shareholders.rows[0].name,'<img onerror=evil>');assert(!JSON.stringify(view.shareholders).includes(gm.id));assert.deepEqual(Object.keys(view.shareholders.rows[0]).sort(),['name','percent','playerId','quantity']);
 assert.equal(view.activity.BAY.todayVolume,40);assert.equal(view.positions.length,1);assert.equal(view.positions[0].quantity,10);assert.equal(view.trades.length,1);assert.equal(view.performance.fees,10);
 await f.call(f.a,f.trade('sell',30));const later=await f.call();assert.equal(later.shareholders.total,1);assert.equal(later.shareholders.rows[0].percent,100);assert.equal(later.shareholders.rows[0].playerId,f.b.id);
});
test('volume counts applied buys and sells exactly once, isolates symbols and ignores failed/pending orders',async t=>{
 const f=setup(t),buy=f.trade('buy',10),sell=f.trade('sell',4);await Promise.all([f.call(f.a,buy),f.call(f.a,buy)]);await f.call(f.a,sell);await f.call(f.a,sell);await f.call(f.b,f.trade('buy',3,'SHIP'));
 await assert.rejects(f.call(f.a,f.trade('sell',1000)));f.sql.prepare("INSERT INTO stock_trades(player_id,id,payload,symbol,side,quantity,price,fee,net,cost_delta,created_at,applied) VALUES(?,?,'{}','BAY','buy',999,100,1,-99901,99901,?,0)").run(f.a.id,id(),start);
 const v=(await f.call()).activity;assert.deepEqual([v.BAY.todayVolume,v.BAY.totalVolume,v.BAY.fiveMinuteVolume,v.BAY.todayBuyVolume,v.BAY.todaySellVolume,v.BAY.todayTrades,v.BAY.todayTurnover],[14,14,14,10,4,2,1400]);assert.equal(v.SHIP.todayVolume,3);assert.equal(v.PET.todayVolume,0);
});
test('volume windows reset at Taipei midnight and five-minute boundaries without deleting cumulative volume',async t=>{
 const f=setup(t);await f.call(f.a,f.trade('buy',10));const five=await f.call(f.a,null,'',start+300000);assert.equal(five.activity.BAY.fiveMinuteVolume,0);assert.equal(five.activity.BAY.todayVolume,10);
 const midnight=await f.call(f.a,null,'',Date.parse('2026-11-19T00:00:00+08:00'));assert.equal(midnight.activity.BAY.todayVolume,0);assert.equal(midnight.activity.BAY.totalVolume,10);assert.equal(midnight.shareholders.totalShares,10);
});
test('realized P&L uses saved allocation and both fees, keeps liquidated stocks and historical records',async t=>{
 const f=setup(t);await f.call(f.a,f.trade('buy',10));const saved=f.sql.prepare('SELECT * FROM stock_market').get(),data=JSON.parse(saved.data);data.stocks[0].price=150;f.sql.prepare('UPDATE stock_market SET data=?').run(JSON.stringify(data));
 await f.call(f.a,f.trade('sell',4));let view=await f.call(),sale=view.trades.find(t=>t.side==='sell');assert.equal(sale.allocatedCost,404);assert.equal(sale.realizedProfit,190);assert.equal(view.performance.realized,190);assert.equal(view.performance.todayRealized,190);assert.equal(view.performance.fees,16);assert.equal(view.positions[0].cost_basis,606);
 const buy=view.trades.find(t=>t.side==='buy');assert.equal(buy.realizedProfit,null);assert.equal(buy.allocatedCost,null);
 await f.call(f.a,f.trade('sell',6));view=await f.call();assert.equal(view.positions[0].quantity,0);assert.equal(view.positions[0].realized,475);assert.equal(view.performance.realized,475);assert.equal(view.performance.fees,25);assert.equal(view.shareholders.total,0);
 const tomorrow=await f.call(f.a,null,'',Date.parse('2026-11-19T00:00:00+08:00'));assert.equal(tomorrow.performance.todayRealized,0);assert.equal(tomorrow.performance.realized,475);assert.equal(tomorrow.trades.length,3);
});
test('holder pagination includes all owners in denominator and validates pages and selected symbol',async t=>{
 const f=setup(t);for(let i=0;i<52;i++){const p=f.player();f.sql.prepare('INSERT INTO stock_positions VALUES(?,\'BAY\',1,101,0,?)').run(p.id,start);}
 const first=await f.call(),second=await f.call(f.a,null,'holdersPage=1');assert.equal(first.shareholders.rows.length,50);assert.equal(second.shareholders.rows.length,2);assert.equal(first.shareholders.total,52);assert.equal(first.shareholders.rows[0].percent,100/52);assert.equal(first.shareholders.hasNext,true);assert.equal(second.shareholders.hasNext,false);assert.equal(new Set([...first.shareholders.rows,...second.shareholders.rows].map(r=>r.playerId)).size,52);
 assert.equal((await f.call(f.a,null,'holdersPage=-1')).shareholders.page,0);assert.equal((await f.call(f.a,null,'holdersPage=999999')).shareholders.page,1);assert.equal((await f.call(f.a,null,'symbol=SHIP')).shareholders.total,0);
});
test('private trade history paginates all records, including timestamp ties, without leaking another owner',async t=>{
 const f=setup(t);for(let i=0;i<52;i++)await f.call(f.a,f.trade('buy',1));await f.call(f.b,f.trade('buy',2));
 const first=await f.call(),second=await f.call(f.a,null,'tradesPage=1');assert.equal(first.trades.length,50);assert.equal(second.trades.length,2);assert.equal(first.tradeHistory.total,52);assert.equal(first.performance.fees,52);assert.equal(new Set([...first.trades,...second.trades].map(r=>r.id)).size,52);assert.equal((await f.call(f.b,null,'tradesPage=1')).trades.length,1);
 assert.equal((await f.call(f.a,null,'tradesPage=999999')).tradeHistory.page,1);
});
test('insight presentation uses text for player names, shows zero states, and clears wrong-symbol holders',()=>{
 const nodes=new Map(),el=(tag,text,cls)=>({tag,textContent:text,className:cls,children:[],append(...n){this.children.push(...n);},replaceChildren(...n){this.children=n;}}),get=id=>{if(!nodes.has(id))nodes.set(id,el('div'));return nodes.get(id);};
 const data={player:{id:'me'},positions:[{symbol:'BAY',quantity:2,cost_basis:202,realized:20}],market:{stocks:[{symbol:'BAY',price:120}]},activity:{BAY:{todayVolume:2,fiveMinuteVolume:2,totalVolume:2,todayTurnover:200,todayTrades:1,todayBuyVolume:2,todaySellVolume:0}},shareholders:{symbol:'BAY',page:0,pageSize:50,total:1,totalShares:2,rows:[{playerId:'me',name:'<script>bad</script>',quantity:2,percent:100}]},tradeHistory:{page:0,pageSize:50,total:1},performance:{fees:2,realized:20,todayRealized:20}};
 const options={get,el,number:n=>String(n),signed:n=>n>0?'+'+n:String(n),changeClass:n=>n>0?'stock-up':n<0?'stock-down':''};paintStockInsights(data,'BAY',options);assert.equal(get('stockShareholders').children[0].children[0].textContent,'<script>bad</script>（你）');assert.equal(get('stockProfitSummary').children[1].children[1].textContent,'+58');assert.equal(get('stockActivity').children.length,4);
 paintStockInsights(data,'SHIP',options);assert.equal(get('stockShareholders').children.length,0);assert.match(get('stockShareholderSummary').textContent,/正在載入/);
 data.market.stocks = ['BAY', 'TECH', 'SHIP', 'REEF'].map(symbol => ({symbol, name:symbol, price:120}));
 const position = (symbol, quantity, realized) => ({symbol, quantity, realized, cost_basis:quantity * 120});
 data.positions = [position('SHIP', 2, 0), position('BAY', 2, 7), position('REEF', 0, 500), position('TECH', 40, 0)];
 paintStockInsights(data, 'BAY', options);
 assert.deepEqual(get('stockPositions').children.map(row => row.children[0].textContent), ['TECH', 'BAY', 'SHIP']);
 assert.deepEqual(data.positions.map(p => p.symbol), ['SHIP','BAY','REEF','TECH']);
 assert.equal(get('stockPositionEmpty').hidden, true);
 data.positions = [position('REEF', 0, 500)];
 paintStockInsights(data, 'BAY', options);
 assert.equal(get('stockPositions').children.length, 0);
 assert.equal(get('stockPositionEmpty').hidden, false);
});
test('champion ranks total profit across holdings and sold positions, excludes GM and returns only name',async t=>{
 const f=setup(t),gm=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 for(const [p,name] of [[f.a,'甲'],[f.b,'乙'],[gm,'隱藏GM']])f.sql.prepare('UPDATE players SET name=? WHERE id=?').run(name,p.id);
 assert.equal((await f.call()).champion,null);
 await f.call(f.a,f.trade('buy',10));await f.call(f.b,f.trade('buy',1));await f.call(gm,f.trade('buy',100));
 assert.deepEqual({...(await f.call()).champion},{name:f.get(f.b).name}); // smaller fee loss wins
 const market=JSON.parse(f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get().data);market.stocks.find(s=>s.symbol==='BAY').price=200;
 f.sql.prepare("UPDATE stock_market SET data=? WHERE id='bay'").run(JSON.stringify(market));
 assert.deepEqual({...(await f.call()).champion},{name:f.get(f.a).name});
 await f.call(f.a,f.trade('sell',10));assert.deepEqual({...(await f.call()).champion},{name:f.get(f.a).name});
 f.sql.prepare('UPDATE stock_positions SET quantity=0,cost_basis=0,realized=20 WHERE player_id IN (?,?)').run(f.a.id,f.b.id);
 const winner=[f.a.id,f.b.id].sort()[0];assert.deepEqual({...(await f.call()).champion},{name:f.get({id:winner}).name});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id,InputError} from './profession-fixture.mjs';
import {stocksApi,marketSnapshot} from '../lib/stocks-api.mjs';
import {ensureListings,tickListing,afterOpenTicks,OBSERVATION_TICKS,FINAL_TICKS,moveHealthPrice} from '../lib/stock-delisting.mjs';
import {eventMovement} from '../lib/stock-events.mjs';
import {ensureFunds,updateFunds,basketValue} from '../lib/stock-funds.mjs';
const now=Date.parse('2026-11-25T10:00:00+08:00'),tick=300000;
function setup(t){const f=fixture(t,now),p=f.player();const call=(input=null,time=now,player=p)=>stocksApi({database:f.database,player:f.get(player),input,InputError,publicPlayer:p=>({id:p.id}),now:time,rng:()=>.5});const read=()=>JSON.parse(f.sql.prepare("SELECT data FROM stock_market WHERE id='bay'").get().data);const write=d=>f.sql.prepare("UPDATE stock_market SET data=? WHERE id='bay'").run(JSON.stringify(d));return {...f,p,call,read,write};}
function dataAt(price=4){const data={stocks:[{symbol:'BAY',price,marginPrice:20}],news:[]};ensureListings(data,now);data.stocks[0].healthPrice=price;return data;}
function advance(data,n,start=now){let t=start;for(let i=0;i<n;i++){t=afterOpenTicks(t,1);tickListing(data,data.stocks[0],t);}return t;}
test('warning requires both prices and consecutive quotes; observation gets full 3 days then final day',()=>{
 const d=dataAt(9),s=d.stocks[0];advance(d,11);assert.equal(s.listing.state,'normal');advance(d,1,now+11*tick);assert.equal(s.listing.state,'warning');
 s.price=4;s.healthPrice=4;let t=advance(d,12,now+12*tick);assert.equal(s.listing.state,'observation');assert.equal(s.listing.remaining,396);assert.equal(s.listing.deadline,afterOpenTicks(t,396));
 t=advance(d,395,t);assert.equal(s.listing.state,'observation');t=advance(d,1,t);assert.equal(s.listing.state,'notice');assert.equal(s.listing.remaining,132);
 t=advance(d,131,t);assert.equal(s.listing.state,'notice');advance(d,1,t);assert.equal(s.listing.state,'delisted');assert.equal(s.listing.cashPrice,4);assert.equal(s.listing.marginPrice,20);
});
test('recovery needs 12 consecutive healthy quotes; a one-tick bounce does not reset deadline',()=>{
 const d=dataAt(),s=d.stocks[0];let t=advance(d,12);s.price=10;s.healthPrice=10;t=advance(d,11,t);assert.equal(s.listing.state,'observation');s.price=9;t=advance(d,1,t);assert.equal(s.listing.recovery,0);s.price=10;advance(d,12,t);assert.equal(s.listing.state,'normal');assert.equal(s.listing.deadline,undefined);
});
test('bottle and nuclear events cannot drive health price; normal movement can',()=>{
 const d=dataAt(12),s=d.stocks[0];s.price=4;s.marginPrice=12;advance(d,30);assert.equal(s.listing.state,'normal');
 for(const kind of ['nuke','bottle']){d.events=[{kind,symbols:['BAY'],percent:-20,total:1,remaining:1,nextAt:now}];eventMovement(d,s,now);assert.equal(s.healthPrice,12);}
 moveHealthPrice(s,-.75);assert.equal(s.healthPrice,3);
});
test('weekends count as trading days, overnight does not count; existing low stocks get fresh grace',async t=>{
 assert.equal(afterOpenTicks(Date.parse('2026-11-27T19:55:00+08:00'),1),Date.parse('2026-11-28T09:00:00+08:00'));
 const f=setup(t);await f.call();let d=f.read();delete d.listingVersion;for(const s of d.stocks){delete s.listing;delete s.healthPrice;}d.stocks[0].price=d.stocks[0].marginPrice=4;f.write(d);
 let r=await f.call();assert.equal(r.market.stocks[0].listing.state,'normal');r=await f.call(null,now+11*tick);assert.equal(r.market.stocks[0].listing.state,'normal');r=await f.call(null,now+12*tick);assert.equal(r.market.stocks[0].listing.state,'observation');
 assert.equal(f.sql.prepare("SELECT COUNT(*) n FROM pet_battle_notices").get().n,0);
});
test('disposal forbids new leverage but permits cash and manual exits; delisted symbols reject all new orders',async t=>{
 const f=setup(t);let r=await f.call();const buy={id:id(),action:'buy',symbol:'BAY',quantity:10,quote:r.market.version};await f.call(buy);
 await f.call({id:id(),action:'margin-short',symbol:'BAY',quantity:2,quote:r.market.version});let d=f.read();d.stocks[0].listing.state='observation';d.stocks[0].listing.remaining=396;f.write(d);
 await assert.rejects(f.call({id:id(),action:'margin-long',symbol:'BAY',quantity:1,quote:r.market.version}),/處置/);
 await f.call({id:id(),action:'sell',symbol:'BAY',quantity:1,quote:r.market.version});r=await f.call();await f.call({id:id(),action:'margin-close',positionId:r.margin.open[0].id,quote:r.market.version});
 d=f.read();const l=d.stocks[0].listing;Object.assign(l,{state:'notice',remaining:1,samples:Array(11).fill(100),marginSamples:Array(11).fill(100)});f.write(d);r=await f.call(null,now+tick);
 assert.equal(r.market.stocks[0].listing.state,'delisted');for(const action of ['buy','sell','margin-long','margin-short'])await assert.rejects(f.call({id:id(),action,symbol:'BAY',quantity:1,quote:r.market.version},now+tick));
 // Old successful orders remain safely retryable, even after delisting.
 r=await f.call(buy,now+tick);assert.equal(r.receipt.id,buy.id);assert.equal(r.positions[0].quantity,0);
});
test('cash/short/long settlement is atomic and repeatable for offline owners, preserving history and separate nuke price',async t=>{
 const f=setup(t),other=f.player();await f.call();let d=f.read();d.stocks[0].price=4;d.stocks[0].marginPrice=20;d.stocks[0].healthPrice=4;f.write(d);
 await f.call({id:id(),action:'buy',symbol:'BAY',quantity:10,quote:1});
 for(const action of ['margin-short','margin-long'])await f.call({id:id(),action,symbol:'BAY',quantity:10,quote:1},now,other);
 const before=f.get(f.p).score;d=f.read();Object.assign(d.stocks[0].listing,{state:'notice',remaining:1,samples:Array(11).fill(4),marginSamples:Array(11).fill(20)});f.write(d);
 const results=await Promise.all([f.call(null,now+tick),f.call(null,now+tick)]);assert(results.every(r=>r.market.stocks[0].listing.state==='delisted'));
 assert.equal(f.get(f.p).score,before+40);const pos=f.sql.prepare('SELECT * FROM stock_positions WHERE player_id=?').get(f.p.id);assert.equal(pos.quantity,0);assert.equal(pos.cost_basis,0);assert.equal(pos.realized,-1);
 const margins=f.sql.prepare('SELECT * FROM stock_margin WHERE player_id=?').all(other.id);assert.equal(margins.length,2);assert(margins.every(p=>p.status==='delisted'&&p.close_price===20));
 const cash=f.get(other).score,n=f.sql.prepare('SELECT COUNT(*) n FROM pet_battle_notices').get().n;
 await f.call(null,now+tick*2);assert.equal(f.get(other).score,cash);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM pet_battle_notices').get().n,n);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM stock_trades WHERE player_id=?').get(f.p.id).n,2);
 assert(f.sql.prepare("SELECT message FROM pet_battle_notices WHERE recipient=? AND event LIKE 'listing:%'").get(f.p.id).message.includes('下市'));
});
test('fund/index rebalancing preserves cash and derivative NAV, excludes dead members forever, all dead becomes cash',async t=>{
 const f=setup(t);await f.call();const d=f.read();const pet=d.stocks.find(s=>s.symbol==='PET');pet.price=12;pet.marginPrice=260;pet.listing.state='delisted';
 const fund=d.stocks.find(s=>s.symbol==='PAWS'),nav=basketValue(fund.basket,d.stocks),mnav=basketValue(fund.marginBasket,d.stocks.map(s=>({...s,price:s.marginPrice})));
 ensureFunds(d,now);assert.equal(basketValue(fund.basket,d.stocks),nav);assert.equal(basketValue(fund.marginBasket,d.stocks.map(s=>({...s,price:s.marginPrice}))),mnav);assert.deepEqual(Object.keys(fund.basket.anchors),['OREO']);
 d.stocks.find(s=>s.symbol==='OREO').listing.state='delisted';ensureFunds(d,now);assert(!('OREO' in fund.basket.anchors));assert(Object.keys(fund.basket.anchors).length>0);
 for(const s of d.stocks)if(s.listing)s.listing.state='delisted';const last=basketValue(fund.basket,d.stocks);ensureFunds(d,now);updateFunds(d,now+tick);assert.deepEqual(fund.basket.anchors,{});assert.equal(basketValue(fund.basket,d.stocks),last);assert(Number.isFinite(d.index.price));
});
test('all life-cycle ticks catch up beyond one day and repeated reads never relist',async t=>{
 const f=setup(t);await f.call();let d=f.read();const s=d.stocks[0];s.price=s.marginPrice=s.healthPrice=4;Object.assign(s.listing,{state:'observation',remaining:396,deadline:afterOpenTicks(now,396)});f.write(d);
 const end=afterOpenTicks(now,528);let r=await f.call(null,end);assert.equal(r.market.stocks[0].listing.state,'delisted');r=await f.call(null,end+86400000);assert.equal(r.market.stocks[0].listing.state,'delisted');assert.equal(r.market.stocks.filter(s=>s.symbol==='BAY').length,1);
});

test('fractional natural movements allow low prices to fall and recover rather than stick at integer 6',async t=>{
 const f=setup(t);await f.call();let d=f.read(),s=d.stocks[0];s.price=s.marginPrice=s.healthPrice=6;f.write(d);
 let m=await marketSnapshot(f.database,now+12*tick,()=>.99);assert(m.data.stocks[0].price<6);
 d=f.read();s=d.stocks[0];s.price=s.marginPrice=s.healthPrice=4;delete s.naturalPriceExact;delete s.naturalMarginExact;s.listing={state:'normal',low10:0,low5:0,recovery:0,remaining:0,startedAt:now,samples:[],marginSamples:[]};f.write(d);
 m=await marketSnapshot(f.database,now+24*tick,()=>.01);assert(m.data.stocks[0].price>4);
});

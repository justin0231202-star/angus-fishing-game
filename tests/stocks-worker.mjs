// Exercise the financial batch with Cloudflare's real local D1 engine.
import {createRequire} from 'node:module';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),runtime=createRequire(require.resolve('wrangler/package.json')),{Miniflare}=runtime('miniflare'),files=new Map();
function include(name){if(files.has(name))return;const contents=fs.readFileSync(name,'utf8');files.set(name,{type:'ESModule',path:path.resolve(name),contents});for(const m of contents.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g))if(m[1].startsWith('.'))include(path.normalize(path.join(path.dirname(name),m[1])));}
include('lib/player-trading.mjs');include('lib/pet-income.mjs');include('lib/weekly-assets.mjs');include('lib/market-rumors.mjs');include('lib/stocks-api.mjs');include('lib/commerce-api.mjs');include('lib/bottle-catch.mjs');
const mf=new Miniflare({compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],modulesRoot:process.cwd(),modules:[{type:'ESModule',path:path.resolve('tests/stocks-memory-entry.mjs'),contents:`import {playerTrading} from '../lib/player-trading.mjs';import {petIncomeTick} from '../lib/pet-income.mjs';import {weeklyAssetSnapshot} from '../lib/weekly-assets.mjs';import {publishRumor} from '../lib/market-rumors.mjs';import {launchNuke} from '../lib/commerce-api.mjs';import {sharedBottleCatch} from '../lib/bottle-catch.mjs';import {useBottle} from '../lib/stock-events.mjs';import {marketSnapshot} from '../lib/stocks-api.mjs';import {stocksApi} from '../lib/stocks-api.mjs';class InputError extends Error{constructor(m,status=400){super(m);this.status=status;}}export default{async fetch(r,env){const body=await r.json(),player=await env.DB.prepare('SELECT * FROM players WHERE id=?').bind(body.player).first();try{if(body.route==='trading')return Response.json(await playerTrading({database:env.DB,player,input:body.input,InputError,now:body.now,publicPlayer:p=>p}));if(body.route==='income')return Response.json(await petIncomeTick(env.DB,player.id,body.now));if(body.route==='wealth')return Response.json(await weeklyAssetSnapshot(env.DB,await marketSnapshot(env.DB,body.now),body.now));if(body.route==='rumor')return Response.json(await publishRumor({database:env.DB,player,input:body.input,InputError,now:body.now,marketSnapshot}));if(body.input?.action==='test-bottle')return Response.json(await useBottle({database:env.DB,player,input:body.input,now:body.now,marketSnapshot,InputError,rng:()=>.5}));if(body.input?.action==='test-nuke')return Response.json(await launchNuke({database:env.DB,player,input:body.input,publicPlayer:p=>p,InputError}));if(body.input?.action==='test-pickup')return Response.json(await sharedBottleCatch(env.DB,player,body.input,body.now,p=>p,InputError));return Response.json(await stocksApi({database:env.DB,player,input:body.input,now:body.now,publicPlayer:p=>p,InputError,rng:()=>.5}));}catch(e){return Response.json({error:e.message},{status:e.status||500});}}};`},...files.values()]});
try{
 const db=await mf.getD1Database('DB');
 for(const name of fs.readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())for(const sql of fs.readFileSync('drizzle/'+name,'utf8').split('--> statement-breakpoint').map(s=>s.replace(/^\s*--.*$/gm,'').trim()).filter(Boolean))await db.prepare(sql).run();
 const player=crypto.randomUUID(),now=Date.parse('2026-11-17T10:00:00+08:00');
 await db.prepare("INSERT INTO players(id,session_hash,name,score,created_at,updated_at) VALUES(?,?,'本機驗證',10000,?,?)").bind(player,player,now,now).run();
 const call=async(input,expected=200)=>{const r=await mf.dispatchFetch('https://memory.test/',{method:'POST',body:JSON.stringify({player,input,now})}),data=await r.json();assert.equal(r.status,expected,JSON.stringify(data));return data;};
 await call(null);const buy={id:crypto.randomUUID(),action:'buy',symbol:'BAY',quantity:10,quote:1};
 await Promise.all([call(buy),call(buy)]);let data=await call(null);assert.equal(data.cash,8990);assert.equal(data.positions[0].quantity,10);assert.equal(data.trades.length,1);assert.equal(data.shareholders.totalShares,10);assert.equal(data.shareholders.rows[0].percent,100);assert.equal(data.activity.BAY.todayVolume,10);
 const sell={id:crypto.randomUUID(),action:'sell',symbol:'BAY',quantity:10,quote:1};await call(sell);await call(sell);data=await call(null);assert.equal(data.cash,9980);assert.equal(data.positions[0].quantity,0);assert.equal(data.positions[0].realized,-20);assert.equal(data.activity.BAY.todayVolume,20);assert.equal(data.performance.realized,-20);assert.equal(data.shareholders.total,0);assert.equal(data.trades.find(t=>t.side==='sell').realizedProfit,-20);
 await call({...buy,id:crypto.randomUUID(),quantity:1000},409);await call({...sell,id:crypto.randomUUID()},409);assert.equal((await call(null)).cash,9980);
 const adjustment={id:crypto.randomUUID(),action:'gm-adjust',symbol:'BAY',percent:20,quote:1};await call(adjustment,403);
 await db.prepare('UPDATE players SET is_gm=1 WHERE id=?').bind(player).run();
 await Promise.all([call(adjustment),call(adjustment)]);data=await call(null);assert.equal(data.market.stocks.find(s=>s.symbol==='BAY').price,120);assert.equal(data.market.version,2);assert.equal((await db.prepare('SELECT count(*) n FROM profession_actions').first()).n,1);
 const short={id:crypto.randomUUID(),action:'margin-short',symbol:'BAY',quantity:10,quote:2};await Promise.all([call(short),call(short)]);data=await call(null);assert.equal(data.margin.open.length,1);assert.equal(data.margin.open[0].collateral,600);
 await call({id:crypto.randomUUID(),action:'gm-adjust',symbol:'BAY',percent:100,quote:2});data=await call(null);assert.equal(data.margin.open.length,0);assert.equal(data.margin.closed[0].status,'liquidated');assert.equal(data.margin.closed[0].payout,0);assert.equal(data.margin.closed[0].realized,-612);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM pet_battle_notices WHERE actor='stocks'").first()).n,1);
 const quote=(await call(null)).market.version;const fundBuy={id:crypto.randomUUID(),action:'buy',symbol:'TECH',quantity:2,quote};await call(fundBuy);data=await call(null);assert(data.market.index.price>10000);assert.equal(data.market.stocks.filter(s=>s.etf).length,4);assert.equal(data.positions.find(p=>p.symbol==='TECH').quantity,2);
 await call({id:crypto.randomUUID(),action:'sell',symbol:'TECH',quantity:2,quote});
 const uid=crypto.randomUUID(),claim=crypto.randomUUID();
 await db.prepare("INSERT INTO room_fish(realm,slot,uid,data,owner,client,claim,lease) VALUES('sunny',0,?,?,?,?,?,?)").bind(uid,JSON.stringify({kind:'bottle',index:0}),player,'local',claim,now+15000).run();
 const pickup={id:crypto.randomUUID(),action:'test-pickup',shared:{uid,claim,client:'local'}};await Promise.all([call(pickup),call(pickup)]);
 assert.equal(JSON.parse((await db.prepare('SELECT caught FROM players WHERE id=?').bind(player).first()).caught)._bottles,1);
 const bottle={id:crypto.randomUUID(),action:'test-bottle'};await call(bottle);await call(bottle);
 assert.equal(JSON.parse((await db.prepare('SELECT caught FROM players WHERE id=?').bind(player).first()).caught)._bottles,0);
 assert.equal(JSON.parse((await db.prepare('SELECT data FROM stock_market').first()).data).events.length,1);
 const victim=crypto.randomUUID();await db.prepare("INSERT INTO players(id,session_hash,name,score,created_at,updated_at) VALUES(?,?,'本機受測',100,?,?)").bind(victim,victim,now,now).run();
 const nuke={id:crypto.randomUUID(),action:'test-nuke'};await call(nuke);await call(nuke);assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(victim).first()).score,0);
 assert.equal(JSON.parse((await db.prepare('SELECT data FROM stock_market').first()).data).events.filter(e=>e.kind==='nuke').length,1);
 const extra=async(route,p,input=null,time=now)=>{const r=await mf.dispatchFetch('https://memory.test/',{method:'POST',body:JSON.stringify({route,player:p,input,now:time})});const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data;};
 const buyer=crypto.randomUUID();await db.prepare("INSERT INTO players(id,session_hash,name,score,created_at,updated_at) VALUES(?,?,'本機買家',10000,?,?)").bind(buyer,buyer,now,now).run();
 await db.prepare('UPDATE players SET nukes=2,fake_news=1 WHERE id=?').bind(victim).run();
 const offer=crypto.randomUUID();await extra('trading',victim,{id:offer,action:'list',kind:'item',item:'nuke',quantity:1,price:100});
 const purchase={id:crypto.randomUUID(),action:'buy',offerId:offer};await Promise.all([extra('trading',buyer,purchase),extra('trading',buyer,purchase)]);assert.equal((await db.prepare('SELECT nukes FROM players WHERE id=?').bind(buyer).first()).nukes,1);
 await db.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,created_at) VALUES(?,'pet','fish:clownfish','{\"kind\":\"fish\",\"index\":0}',1,0,0)").bind(buyer).run();await db.prepare("INSERT INTO pet_slots VALUES(?,'pet',0)").bind(buyer).run();
 await extra('income',buyer);await Promise.all([extra('income',buyer,null,now+15000),extra('income',buyer,null,now+15000)]);assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(buyer).first()).score,9975);
 const wealth=await extra('wealth',buyer);assert(wealth.data.some(p=>p.cash===9975));
 const rumor={id:crypto.randomUUID(),action:'publish-rumor',symbol:'BAY',direction:'bad'};await extra('rumor',victim,rumor);await extra('rumor',victim,rumor);assert.equal((await db.prepare('SELECT fake_news FROM players WHERE id=?').bind(victim).first()).fake_news,0);

 // Exercise lifecycle notices and financial settlement on native D1, never production.
 const marketRow=await db.prepare("SELECT * FROM stock_market WHERE id='bay'").first(),marketData=JSON.parse(marketRow.data),company=marketData.stocks.find(s=>s.symbol==='BAY');
 company.price=4;company.marginPrice=20;company.healthPrice=4;delete company.naturalPriceExact;delete company.naturalMarginExact;
 Object.assign(company.listing,{state:'notice',remaining:1,startedAt:now-300000,samples:Array(11).fill(4),marginSamples:Array(11).fill(20)});
 marketData.events=[];delete company.trend;
 const nextTime=Date.parse('2026-11-25T10:05:00+08:00');company.day=Math.floor((nextTime+28800000)/86400000);
 await db.prepare("UPDATE stock_market SET data=?,tick=? WHERE id='bay'").bind(JSON.stringify(marketData),Math.floor(nextTime/300000)-1).run();
 await db.prepare("INSERT INTO stock_positions(player_id,symbol,quantity,cost_basis,realized,updated_at) VALUES(?,'BAY',10,50,0,?)").bind(buyer,nextTime-300000).run();
 const beforeDelist=(await db.prepare('SELECT score FROM players WHERE id=?').bind(buyer).first()).score;
 await Promise.all([extra('stocks',buyer,null,nextTime),extra('stocks',buyer,null,nextTime)]);
 assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(buyer).first()).score,beforeDelist+40);
 assert.equal((await db.prepare("SELECT quantity FROM stock_positions WHERE player_id=? AND symbol='BAY'").bind(buyer).first()).quantity,0);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM pet_battle_notices WHERE recipient=? AND actor='stocks' AND event LIKE 'listing:%'").bind(buyer).first()).n,1);
 await extra('stocks',buyer,null,nextTime);assert.equal((await db.prepare('SELECT score FROM players WHERE id=?').bind(buyer).first()).score,beforeDelist+40);
 console.log('PASS: native Worker/D1 stock quotes, atomic buy/sell, duplicate retries, fees and overdraft protection.');
}finally{await mf.dispose();}

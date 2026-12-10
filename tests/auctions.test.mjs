import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {auctionsApi,settleAuctions} from '../lib/auctions-api.mjs';
import {auctionDeadline,auctionIsOpen} from '../public/auction-clock.mjs';
import {purchaseSupply} from '../lib/commerce-api.mjs';
import {shopItem} from '../public/catalog.mjs';
import {captureApi} from '../lib/capture-api.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const publicPlayer=p=>({id:p.id,score:p.score,ballBasic:p.ball_basic,ballGreat:p.ball_great,ballUltra:p.ball_ultra,caught:JSON.parse(p.caught||'{}')});
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const name of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
 class Statement{constructor(text,values=[]){this.text=text;this.values=values;}bind(...values){return new Statement(this.text,values);}async first(){return sql.prepare(this.text).get(...this.values)||null;}async all(){return {results:sql.prepare(this.text).all(...this.values)};}async run(){return sql.prepare(this.text).run(...this.values);}}
 const database={prepare:text=>new Statement(text),async batch(statements){sql.exec('BEGIN');try{const out=statements.map(s=>sql.prepare(s.text).run(...s.values));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 const get=pid=>sql.prepare('SELECT * FROM players WHERE id=?').get(pid);
 function player(name='釣友'){
  const pid=id(),client=id(),now=Date.now();sql.prepare("INSERT INTO players(id,session_hash,name,score,ball_basic,ball_great,ball_ultra,created_at,updated_at) VALUES(?,?,?,2000000,5,5,5,?,?)").run(pid,id(),name,now,now);
  sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.8','idle',?)").run(pid,client,now);return {id:pid,client};
 }
 let slot=0;
 function target(overrides={}){const uid=id(),now=Date.now(),f={kind:'fish',index:0,uid,weight:.2,born:now,start:.5,depth:.6,speed:.03,phase:1,...overrides};sql.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?)').run('sunny',slot++,uid,JSON.stringify(f));return f;}
 const attempt=(p,f,ballId='capture-basic')=>({id:id(),uid:f.uid,client:p.client,ballId});
 const run=(p,input,random=()=>0)=>captureApi({database,player:get(p.id),input,random,publicPlayer,InputError});
 const buy=(p,ball,quantity=1,event=id())=>purchaseSupply({database,player:get(p.id),input:{id:event,quantity},item:shopItem(ball),publicPlayer,InputError});
 return {sql,database,get,player,target,attempt,run,buy};
}


function auctionFixture(t){const f=fixture(t),seller=f.player('販賣者'),owner=f.player('前主人'),a=f.player('競標甲'),b=f.player('競標乙'),now=Date.parse('2026-11-13T17:00:00+08:00'),pet=id(),target=JSON.stringify({kind:'fish',index:0});
 f.sql.prepare('UPDATE players SET pet_sale_cards=2 WHERE id=?').run(seller.id);
 f.sql.prepare("INSERT INTO aquarium_captures VALUES(?, 'fish:0', ?,1,'sunny',?,?)").run(owner.id,target,now,now);
 f.sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,zombie,wounds,loyalty,created_at) VALUES(?,?,'fish:0',?,1,10000,1,1,12,0,?)").run(owner.id,pet,target,now);
 f.sql.prepare('INSERT INTO pet_slots VALUES(?,?,0)').run(owner.id,pet);
 const run=(p,input,time=now)=>auctionsApi({database:f.database,player:f.get(p.id),input,publicPlayer,InputError,now:time});const sell={id:id(),action:'sell',owner:owner.id,petId:pet};return {...f,seller,owner,a,b,pet,now,run,sell};}
test('sale card confiscates exactly one pet, locks it and preserves public level, owner and deadline',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);await f.run(f.seller,f.sell);const notices=f.sql.prepare('SELECT * FROM pet_battle_notices WHERE recipient=?').all(f.owner.id);assert.equal(notices.length,1);assert(notices[0].message.includes('匿名者')&&!notices[0].message.includes('販賣者'));assert(notices[0].message.includes('18:00'));assert.equal(f.get(f.seller.id).pet_sale_cards,1);assert.equal(f.sql.prepare('SELECT pet_id FROM pet_slots WHERE player_id=?').get(f.owner.id).pet_id,null);assert(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(f.pet).consumed_at>0);
 const listings=await f.run(f.a,null);assert.equal(listings.auctions.length,1);const a=listings.auctions[0];assert.equal(a.owner_name,'前主人');assert.equal(a.seller_name,'匿名者');assert(!('seller' in a));assert.equal(a.ends_at,Date.parse('2026-11-13T18:00:00+08:00'));assert(a.pet.level>1);assert(a.pet.zombie);assert.equal(a.pet.stage,1);await assert.rejects(f.run(f.seller,{...f.sell,id:id()}),e=>e.status===409);
});
test('escrow, outbid refund, self raise, stale/replayed bid and once-only settlement conserve Token',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);const bid={id:id(),action:'bid',auctionId:f.sell.id,amount:500};await f.run(f.a,bid);await f.run(f.a,bid);assert.equal(f.get(f.a.id).score,1999500);
 await f.run(f.a,{...bid,id:id(),amount:600});assert.equal(f.get(f.a.id).score,1999400);await f.run(f.b,{...bid,id:id(),amount:1600});assert.equal(f.get(f.a.id).score,2000000);assert.equal(f.get(f.b.id).score,1998400);
 await assert.rejects(f.run(f.a,{...bid,id:id(),amount:600}),e=>e.status===409);await assert.rejects(f.run(f.seller,{...bid,id:id(),amount:1700}),e=>e.status===409);
 const end=auctionDeadline(f.now);await Promise.all([settleAuctions(f.database,end),settleAuctions(f.database,end)]);assert.equal(f.get(f.seller.id).score,2001600);assert.equal(f.get(f.owner.id).score,2000000);const pet=f.sql.prepare('SELECT * FROM pet_companions WHERE player_id=? AND id=?').get(f.b.id,'auction:'+f.sell.id);assert.equal(pet.xp,10000);assert.equal(pet.zombie,1);assert.equal(pet.wounds,12);assert.equal(pet.stage,1);await settleAuctions(f.database,end+1);assert.equal(f.get(f.seller.id).score,2001600);
 await assert.rejects(f.run(f.a,{...bid,id:id(),amount:1700},end),e=>e.status===409);
});
test('no-bid auction returns pet only to original owner, without paying seller or refunding card',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);await settleAuctions(f.database,auctionDeadline(f.now));assert.equal(f.get(f.seller.id).pet_sale_cards,1);assert.equal(f.get(f.seller.id).score,2000000);assert.equal(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(f.pet).consumed_at,0);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures WHERE player_id=?').get(f.owner.id).count,1);
});

test('competing bids serialize without losing refunds or overdrawing wallets',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);await f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:500});
 const calls=await Promise.allSettled([f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:600}),f.run(f.b,{id:id(),action:'bid',auctionId:f.sell.id,amount:600})]);assert.equal(calls.filter(r=>r.status==='fulfilled').length,1);
 const a=f.sql.prepare('SELECT * FROM pet_auctions WHERE id=?').get(f.sell.id);assert.equal(a.price,600);assert.equal(f.get(f.a.id).score+f.get(f.b.id).score,4000000-600);
 f.sql.prepare('UPDATE players SET score=0 WHERE id=?').run(f.owner.id);await assert.rejects(f.run(f.owner,{id:id(),action:'bid',auctionId:a.id,amount:700}),e=>e.status===409);assert.equal(f.get(f.owner.id).score,0);
});
test('auction sale card uses the trusted 500000 price and cannot sell without stock',async t=>{
 const f=auctionFixture(t);await f.buy(f.seller,'pet-sale-card',2);assert.equal(f.get(f.seller.id).score,1000000);assert.equal(f.get(f.seller.id).pet_sale_cards,4);
 f.sql.prepare('UPDATE players SET pet_sale_cards=0 WHERE id=?').run(f.seller.id);await assert.rejects(f.run(f.seller,f.sell),e=>e.status===409);assert.equal(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(f.pet).consumed_at,0);
});

test('Taipei weekday windows reject weekend and 18:00 bids without reserving Token',async t=>{
 const f=auctionFixture(t);
 await f.run(f.seller,f.sell,Date.parse('2026-11-13T18:00:00+08:00'));
 for(const time of ['2026-11-13T18:00:00+08:00','2026-11-14T10:00:00+08:00','2026-11-16T08:59:59+08:00']){
  const stamp=Date.parse(time);assert(!auctionIsOpen(stamp));
  await assert.rejects(f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:500},stamp),/暫停出價/);
 }
 assert.equal(f.get(f.a.id).score,2000000);
 await f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:500},Date.parse('2026-11-16T09:00:00+08:00'));
 assert.equal(f.get(f.a.id).score,1999500);
});


test('same-day close before 18:00 and next weekday close after hours or weekends',()=>{
 const pairs=[['2026-11-17T08:00:00+08:00','2026-11-17T18:00:00+08:00'],['2026-11-17T17:59:59+08:00','2026-11-17T18:00:00+08:00'],['2026-11-17T18:00:00+08:00','2026-11-18T18:00:00+08:00'],['2026-11-13T18:00:00+08:00','2026-11-16T18:00:00+08:00'],['2026-11-14T10:00:00+08:00','2026-11-16T18:00:00+08:00']];
 for(const [from,to] of pairs)assert.equal(auctionDeadline(Date.parse(from)),Date.parse(to));
});
test('former owner name is public even when selling their own pet',async t=>{
 const f=auctionFixture(t);f.sql.prepare('UPDATE players SET pet_sale_cards=1 WHERE id=?').run(f.owner.id);await f.run(f.owner,f.sell);const data=await f.run(f.a,null);assert.equal(data.auctions[0].owner_name,'前主人');assert.equal(data.auctions[0].seller_name,'匿名者');
});
test('outstanding legacy auctions adopt today close once, and elapsed auctions are never extended',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);f.sql.prepare('UPDATE pet_auctions SET schedule_version=0,ends_at=?').run(f.now+7*86400000);
 await f.run(f.a,null);let row=f.sql.prepare('SELECT * FROM pet_auctions').get();assert.equal(row.schedule_version,1);assert.equal(row.ends_at,auctionDeadline(f.now));
 await f.run(f.a,null,auctionDeadline(f.now));row=f.sql.prepare('SELECT * FROM pet_auctions').get();assert.equal(row.status,'returned');assert.equal(row.ends_at,auctionDeadline(f.now));
});
test('legacy already elapsed bids settle rather than being reopened',async t=>{
 const f=auctionFixture(t);await f.run(f.seller,f.sell);await f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:500});f.sql.prepare('UPDATE pet_auctions SET schedule_version=0,ends_at=?').run(f.now-1);
 await f.run(f.a,null);const row=f.sql.prepare('SELECT * FROM pet_auctions').get();assert.equal(row.status,'sold');assert.equal(row.ends_at,f.now-1);assert.equal(f.get(f.seller.id).score,2000500);
});

test('loyalty 100 protects against forced sale, failure consumes one card, and retries cannot reroll',async t=>{
 const f=auctionFixture(t);f.sql.prepare('UPDATE pet_companions SET loyalty=100 WHERE id=?').run(f.pet);
 const first=await f.run(f.seller,f.sell);assert.equal(first.sale.success,false);assert.equal(first.sale.chance,0);assert.equal(f.get(f.seller.id).pet_sale_cards,1);assert.equal(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(f.pet).consumed_at,0);assert.equal(f.sql.prepare('SELECT pet_id FROM pet_slots WHERE player_id=?').get(f.owner.id).pet_id,f.pet);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures WHERE player_id=?').get(f.owner.id).count,1);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM pet_auctions').get().n,0);assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM pet_battle_notices').get().n,0);
 f.sql.prepare('UPDATE pet_companions SET loyalty=0 WHERE id=?').run(f.pet);assert.deepEqual((await f.run(f.seller,f.sell)).sale,first.sale);assert.equal(f.get(f.seller.id).pet_sale_cards,1);
});
test('loyalty 85 means exactly 15% forced sale success; own-pet sale bypasses protection and ownership transfer retains loyalty',async t=>{
 for(const roll of [.149999,.15]){const f=auctionFixture(t);f.sql.prepare('UPDATE pet_companions SET loyalty=85 WHERE id=?').run(f.pet);const response=await auctionsApi({database:f.database,player:f.get(f.seller.id),input:f.sell,publicPlayer,InputError,now:f.now,rng:()=>roll});assert.equal(response.sale.success,roll<.15);assert.equal(response.sale.chance,15);}
 const f=auctionFixture(t);f.sql.prepare('UPDATE pet_companions SET loyalty=100 WHERE id=?').run(f.pet);f.sql.prepare('UPDATE players SET pet_sale_cards=1 WHERE id=?').run(f.owner.id);const response=await f.run(f.owner,f.sell);assert.equal(response.sale.success,true);await f.run(f.a,{id:id(),action:'bid',auctionId:f.sell.id,amount:500});await settleAuctions(f.database,auctionDeadline(f.now));assert.equal(f.sql.prepare('SELECT loyalty FROM pet_companions WHERE player_id=?').get(f.a.id).loyalty,100);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,id} from './profession-fixture.mjs';
import {RETURN_AUCTIONS,returnNovember17Auctions} from '../lib/auction-return-20261117.mjs';
import {settleAuctions} from '../lib/auctions-api.mjs';
const now=Date.parse('2026-11-17T16:00:00+08:00');
function setup(t){const f=fixture(t,now),owner=f.player(),bidder=f.player(),seller=f.player();
 let ordinal=0;
 function listing(auctionId,price=500,created=now,status='active'){
  const pet=id(),target='{"kind":"fish","index":0}',snapshot=JSON.stringify({realm:'sunny'});
  f.sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,wounds,zombie,consumed_at,consumed_by,created_at) VALUES(?,?,'fish:clownfish',?,?,12345,2,12,1,?,?,0)").run(owner.id,pet,target,++ordinal,now,'auction:'+auctionId);
  f.sql.prepare("INSERT INTO aquarium_captures VALUES(?,'fish:clownfish',?,0,'sunny',0,0) ON CONFLICT DO NOTHING").run(owner.id,target);
  f.sql.prepare('INSERT INTO pet_auctions(id,seller,seller_name,owner,owner_name,pet_id,snapshot,created_at,ends_at,price,bidder,bidder_name,status,schedule_version) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1)').run(auctionId,seller.id,'匿名者',owner.id,'原主人',pet,snapshot,created,now+7200000,price,price?bidder.id:null,'競標者',status);
  if(price)f.sql.prepare('UPDATE players SET score=score-? WHERE id=?').run(price,bidder.id);return pet;
 }
 return {...f,owner,bidder,seller,listing};
}
test('one-time return preserves original pets and refunds the latest bid exactly once under concurrent retries',async t=>{
 const f=setup(t),a=f.listing(RETURN_AUCTIONS[0],500),b=f.listing(RETURN_AUCTIONS[1],900);
 // A newer bid arrived after the inspection; refund the database's current escrow.
 f.sql.prepare('UPDATE pet_auctions SET price=1500 WHERE id=?').run(RETURN_AUCTIONS[0]);f.sql.prepare('UPDATE players SET score=score-1000 WHERE id=?').run(f.bidder.id);
 await Promise.all([returnNovember17Auctions(f.database,now),returnNovember17Auctions(f.database,now)]);await returnNovember17Auctions(f.database,now);
 for(const pet of [a,b]){const p=f.sql.prepare('SELECT * FROM pet_companions WHERE id=?').get(pet);assert.equal(p.player_id,f.owner.id);assert.equal(p.consumed_at,0);assert.equal(p.consumed_by,'');assert.equal(p.xp,12345);assert.equal(p.stage,2);assert.equal(p.zombie,1);assert.equal(p.wounds,12);}
 assert.equal(f.get(f.bidder).score,1000000);assert.equal(f.get(f.seller).score,1000000);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures').get().count,2);
 assert(f.sql.prepare('SELECT status FROM pet_auctions').all().every(a=>a.status==='cancelled'));
 await settleAuctions(f.database,now+86400000);assert.equal(f.get(f.seller).score,1000000);assert.equal(f.sql.prepare('SELECT count(*) AS n FROM pet_companions').get().n,2);
});
test('only inspected same-day active listings are returned, including pets without bids',async t=>{
 const f=setup(t);const returned=f.listing(RETURN_AUCTIONS[0],0),newPet=f.listing(id()),past=f.listing(RETURN_AUCTIONS[2],500,now-86400000),sold=f.listing(RETURN_AUCTIONS[3],500,now,'sold');
 await returnNovember17Auctions(f.database,now);assert.equal(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(returned).consumed_at,0);
 for(const pet of [newPet,past,sold])assert(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(pet).consumed_at>0);
 assert.equal(f.get(f.bidder).score,998500);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures').get().count,1);
});
test('a failed transaction rolls back cancellation, refunds, pet restoration and collection counts together',async t=>{
 const f=setup(t),pet=f.listing(RETURN_AUCTIONS[0]);const database={...f.database,batch:rows=>f.database.batch([...rows,f.database.prepare('SELECT no_such_column FROM pet_auctions')])};
 await assert.rejects(returnNovember17Auctions(database,now));assert.equal(f.get(f.bidder).score,999500);assert.equal(f.sql.prepare('SELECT status FROM pet_auctions').get().status,'active');assert(f.sql.prepare('SELECT consumed_at FROM pet_companions WHERE id=?').get(pet).consumed_at>0);assert.equal(f.sql.prepare('SELECT count FROM aquarium_captures').get().count,0);
 await returnNovember17Auctions(f.database,now);assert.equal(f.get(f.bidder).score,1000000);
});

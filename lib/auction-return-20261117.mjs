// Owner-requested one-time restoration, restricted to the six inspected listings.
// Keep original pet rows and auction history; never refund the same bid twice.
export const RETURN_AUCTIONS=Object.freeze([
 '0f4eb6e8-6252-422b-bd3d-53eac192d793','0fd266ec-0be2-425d-a65b-6ca1e74c3121',
 '13c2d302-2722-415f-8922-5fc2e14fa6a4','278e52e4-b886-4742-bd94-8b19b004b38e',
 '60a3a46f-6214-4ed0-a3b4-9337409e20d5','bf004e23-0d48-454c-ab27-4fbaa74e2b2a'
]);
const start=Date.parse('2026-11-17T00:00:00+08:00'),end=start+86400000;
export async function returnNovember17Auctions(db,now=Date.now()){
 const placeholders=RETURN_AUCTIONS.map(()=>'?').join(','),stmt=(sql,...args)=>db.prepare(sql).bind(...args);
 if(!await stmt(`SELECT id FROM pet_auctions WHERE id IN (${placeholders}) AND status='active' AND created_at>=? AND created_at<? LIMIT 1`,...RETURN_AUCTIONS,start,end).first())return;
 const pending="a.status='restoring-20261117'";
 await db.batch([
  stmt(`UPDATE pet_auctions SET status='restoring-20261117' WHERE id IN (${placeholders}) AND status='active' AND created_at>=? AND created_at<?
   AND EXISTS(SELECT 1 FROM pet_companions p WHERE p.player_id=pet_auctions.owner AND p.id=pet_auctions.pet_id AND p.consumed_at>0 AND p.consumed_by='auction:'||pet_auctions.id)`,...RETURN_AUCTIONS,start,end),
  stmt(`UPDATE players SET score=score+(SELECT COALESCE(SUM(a.price),0) FROM pet_auctions a WHERE ${pending} AND a.bidder=players.id),updated_at=?
   WHERE is_gm=0 AND EXISTS(SELECT 1 FROM pet_auctions a WHERE ${pending} AND a.bidder=players.id)`,now),
  stmt(`UPDATE pet_companions SET consumed_at=0,consumed_by='' WHERE EXISTS(SELECT 1 FROM pet_auctions a WHERE ${pending} AND a.owner=pet_companions.player_id AND a.pet_id=pet_companions.id AND pet_companions.consumed_by='auction:'||a.id)`),
  stmt(`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at)
   SELECT a.owner,p.target_key,p.target,1,COALESCE(json_extract(a.snapshot,'$.realm'),'sunny'),?,? FROM pet_auctions a JOIN pet_companions p ON p.player_id=a.owner AND p.id=a.pet_id WHERE ${pending}
   ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1,target=excluded.target,last_at=excluded.last_at`,now,now),
  stmt("UPDATE pet_auctions SET status='cancelled',settled_at=? WHERE status='restoring-20261117'",now)
 ]);
}

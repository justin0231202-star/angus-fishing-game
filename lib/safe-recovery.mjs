import {playerMaxHp} from '../public/player-combat.mjs';
import {publicPet} from '../public/pet-rules.mjs';
export async function safeRecovery(db,realm,now,viewer){
 const ids=viewer?[{id:viewer}]:(await db.prepare('SELECT p.id FROM players p JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm WHERE p.realm=? AND r.updated_at>?').bind(realm,now-15000).all()).results;
 for(const {id} of ids){
  const row=await db.prepare('SELECT * FROM safe_recovery WHERE player_id=?').bind(id).first();
  if(!row||row.realm!==realm||!row.last_at){await db.prepare('INSERT INTO safe_recovery(player_id,realm,last_at) VALUES(?,?,?) ON CONFLICT(player_id) DO UPDATE SET realm=excluded.realm,last_at=excluded.last_at').bind(id,realm,now).run();continue;}
  if(realm!=='sunny')continue;const ticks=Math.min(100,Math.floor((now-row.last_at)/5000));if(ticks<1)continue;
  const p=await db.prepare('SELECT fishing_xp FROM players WHERE id=? AND realm=?').bind(id,'sunny').first();if(!p)continue;
  const pets=(await db.prepare('SELECT * FROM pet_companions WHERE player_id=? AND wounds>0 AND dead=0 AND consumed_at=0 LIMIT 100').bind(id).all()).results;
  const gate="EXISTS(SELECT 1 FROM safe_recovery r JOIN players p ON p.id=r.player_id WHERE r.player_id=? AND r.realm='sunny' AND r.last_at=? AND p.realm='sunny')";
  const stmt=(s,...args)=>db.prepare(s).bind(...args);
  const batch=[stmt(`UPDATE player_health SET wounds=MAX(0,wounds-?),revision=revision+1 WHERE player_id=? AND wounds>0 AND ${gate} AND NOT EXISTS(SELECT 1 FROM pvp_duels WHERE realm='sunny' AND status='active' AND expires>? AND ? IN (challenger,target))`,Math.max(1,Math.ceil(playerMaxHp(p.fishing_xp)*.05))*ticks,id,id,row.last_at,now,id)];
  for(const pet of pets)batch.push(stmt(`UPDATE pet_companions SET wounds=MAX(0,wounds-?) WHERE player_id=? AND id=? AND dead=0 AND consumed_at=0 AND ${gate}`,Math.max(1,Math.ceil(publicPet(pet).maxHp*.05))*ticks,id,pet.id,id,row.last_at));
  batch.push(stmt("UPDATE safe_recovery SET last_at=? WHERE player_id=? AND realm='sunny' AND last_at=?",row.last_at+Math.floor((now-row.last_at)/5000)*5000,id,row.last_at));await db.batch(batch);
 }
}

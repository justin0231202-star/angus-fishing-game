import {professionRest,professionReduction} from './profession-protection.mjs';
import {safeRecovery} from './safe-recovery.mjs';
import {petPose} from '../public/pet-position.mjs';
import {petLoyalty,publicPet} from '../public/pet-rules.mjs';
import {safeRealm,playerMaxHp,HOSTILE_INTERVAL,HOSTILE_REACH,hostileDamage,hostileSpecies} from '../public/player-combat.mjs';
import {fishPosition} from './room-world.mjs';
import {SPECIES} from '../public/engine.mjs';
export async function readPlayerHealth(db,id,xp){await professionRest(db,id);
 const row=await db.prepare('SELECT wounds,defeated_at FROM player_health WHERE player_id=?').bind(id).first();
 const slow=await db.prepare("SELECT expires,data FROM profession_buffs WHERE player_id=? AND kind='slow' AND expires>?").bind(id,Date.now()).first();const maxHp=playerMaxHp(xp);return {slowUntil:slow?.expires||0,slowX:slow?JSON.parse(slow.data).x:null,hp:Math.max(0,maxHp-(row?.wounds||0)),maxHp,defeatedAt:row?.defeated_at||0};
}
export async function updatePlayerCombat(db,realm,now,viewer){
 await safeRecovery(db,realm,now,viewer);
 if(safeRealm(realm))return;
 const fish=(await db.prepare("SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND lease<=? AND json_extract(data,'$.hostile')=1 ORDER BY slot LIMIT 32").bind(realm,now).all()).results;
 if(!fish.length)return;
 const eligible=hostileSpecies(realm);
 const pets=(await db.prepare(`SELECT c.*,p.name AS owner_name,r.x FROM pet_companions c JOIN pet_slots s ON s.player_id=c.player_id AND s.pet_id=c.id JOIN players p ON p.id=c.player_id JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm WHERE p.realm=? AND p.is_gm=0 AND c.dead=0 AND c.consumed_at=0 AND r.updated_at>? AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?)`).bind(realm,now-15000,now).all()).results;
 for(const row of fish){
  const f=JSON.parse(row.data);if(f.jobSlowUntil>now)continue;if(!eligible.includes(f.index))continue;
  const position=fishPosition(f,now),id=`hostile:${row.uid}:${Math.floor(now/HOSTILE_INTERVAL)}`;
  if(await db.prepare('SELECT 1 FROM room_effects WHERE id=?').bind(id).first())continue;
  const candidates=(await db.prepare(`SELECT p.id,p.name,p.fishing_xp,r.x,h.wounds,h.revision FROM players p JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm LEFT JOIN player_health h ON h.player_id=p.id WHERE p.realm=? AND p.is_gm=0 AND r.updated_at>? AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?)`).bind(realm,now-15000,now).all()).results;
  const target=candidates.filter(p=>Math.abs(Number(p.x)-position.x)<=HOSTILE_REACH).sort((a,b)=>Math.abs(Number(a.x)-position.x)-Math.abs(Number(b.x)-position.x)||a.id.localeCompare(b.id))[0];
  const nearPet=pets.map(p=>({row:p,pet:publicPet(p),pose:petPose({...publicPet(p),boatX:Number(p.x)},now)})).map(p=>({...p,distance:Math.hypot(p.pose.x-position.x,p.pose.y-position.y)})).filter(p=>p.distance<=HOSTILE_REACH).sort((a,b)=>a.distance-b.distance)[0];
  if(nearPet&&(!target||nearPet.distance<=Math.abs(Number(target.x)-position.x)+.06)){await strikePet(db,{realm,now,fishRow:row,f,position,id,target:nearPet.row,pet:nearPet.pet,pose:nearPet.pose});continue;}
  if(!target)continue;
  await db.prepare('INSERT INTO player_health(player_id) VALUES(?) ON CONFLICT DO NOTHING').bind(target.id).run();
  const maxHp=playerMaxHp(target.fishing_xp),hp=Math.max(0,maxHp-(target.wounds||0)),damage=Math.min(hp,await professionReduction(db,target.id,hostileDamage(f.index),now)),defeated=damage>=hp;
  const data={uid:f.uid,index:f.index,source:position,targetId:target.id,targetName:target.name,x:Number(target.x),damage,defeated,hp:Math.max(0,hp-damage),maxHp};
  const gate='EXISTS(SELECT 1 FROM room_effects WHERE id=? AND applied=0)';
  const bind=(sql,...args)=>db.prepare(sql).bind(...args);
  const statements=[bind(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at)
   SELECT ?,?,? ,?,'hostile',?,? FROM players p JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm JOIN player_health h ON h.player_id=p.id
   WHERE p.id=? AND p.realm=? AND p.realm<>'sunny' AND p.is_gm=0 AND r.updated_at>? AND r.x=? AND p.fishing_xp=? AND h.revision=?
   AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active')
   AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?)
   AND EXISTS(SELECT 1 FROM room_fish WHERE realm=? AND uid=? AND gone=0 AND lease<=? AND data=?) AND NOT EXISTS(SELECT 1 FROM room_effects WHERE realm=? AND kind='hostile' AND json_extract(data,'$.uid')=? AND created_at>?)
   ON CONFLICT DO NOTHING`,id,realm,'wildlife',SPECIES[f.index].name,JSON.stringify(data),now,target.id,realm,now-15000,target.x,target.fishing_xp,target.revision||0,now,realm,row.uid,now,row.data,realm,row.uid,now-HOSTILE_INTERVAL),
   bind(`UPDATE player_health SET wounds=?,revision=revision+1,defeated_at=CASE WHEN ? THEN ? ELSE defeated_at END WHERE player_id=? AND ${gate}`,defeated?0:(target.wounds||0)+damage,Number(defeated),now,target.id,id)];
  if(defeated){
   statements.push(bind(`UPDATE players SET realm='sunny' WHERE id=? AND ${gate}`,target.id,id));
   statements.push(bind(`DELETE FROM room_presence WHERE player_id=? AND ${gate}`,target.id,id));
   statements.push(bind(`UPDATE room_fish SET owner=NULL,client=NULL,claim=NULL,lease=0 WHERE owner=? AND ${gate}`,target.id,id));
   statements.push(bind(`UPDATE skill_bindings SET until=? WHERE (caster_id=? OR target_id=?) AND until>? AND ${gate}`,now,target.id,target.id,now,id));
  }
  statements.push(bind('UPDATE room_effects SET applied=1 WHERE id=?',id));await db.batch(statements);
 }
}
async function strikePet(db,{realm,now,fishRow,f,position,id,target,pet,pose}){
 const damage=Math.min(pet.hp,await professionReduction(db,target.player_id,hostileDamage(f.index),now,true)),killed=damage>=pet.hp,gate='EXISTS(SELECT 1 FROM room_effects WHERE id=? AND applied=0)',owner=target.player_id;
 const victim={...pet,ownerId:owner,ownerName:target.owner_name};
 const data={uid:f.uid,index:f.index,source:position,targetId:owner,targetName:target.owner_name,targetPoint:pose,x:pose.x,damage,defeated:false,petVictim:victim,killed,hp:Math.max(0,pet.hp-damage),maxHp:pet.maxHp};
 const stmt=(q,...args)=>db.prepare(q).bind(...args);
 const batch=[stmt(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at)
 SELECT ?,?,'wildlife',?,'hostile',?,? FROM pet_companions c JOIN pet_slots s ON s.player_id=c.player_id AND s.pet_id=c.id JOIN players p ON p.id=c.player_id JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm
 WHERE c.player_id=? AND c.id=? AND c.wounds=? AND c.xp=? AND c.stage=? AND c.zombie=? AND c.dead=0 AND c.consumed_at=0 AND p.realm=? AND p.is_gm=0 AND r.x=? AND r.updated_at>?
 AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?)
 AND EXISTS(SELECT 1 FROM room_fish WHERE realm=? AND uid=? AND data=? AND gone=0)
 AND NOT EXISTS(SELECT 1 FROM room_effects WHERE realm=? AND kind='hostile' AND json_extract(data,'$.uid')=? AND created_at>?) ON CONFLICT DO NOTHING`,id,realm,SPECIES[f.index].name,JSON.stringify(data),now,owner,target.id,target.wounds,target.xp,target.stage,target.zombie,realm,target.x,now-15000,now,realm,fishRow.uid,fishRow.data,realm,fishRow.uid,now-HOSTILE_INTERVAL),
 stmt(`UPDATE pet_companions SET wounds=wounds+?,dead=?,loyalty=MAX(0,COALESCE(loyalty,?)-?) WHERE player_id=? AND id=? AND ${gate}`,damage,Number(killed),petLoyalty(target),killed?5:0,owner,target.id,id)];
 if(killed){batch.push(stmt(`UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND ${gate}`,owner,target.id,id));batch.push(stmt(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'wildlife',?,?,? WHERE ${gate}`,owner,id,`你的寵物「${pet.name}」被狂暴「${SPECIES[f.index].name}」打死了。`,now,id));}
 batch.push(stmt('UPDATE room_effects SET applied=1 WHERE id=?',id));await db.batch(batch);
}

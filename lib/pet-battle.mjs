import {petPose} from '../public/pet-position.mjs';
import {petLoyalty,publicPet,PET_INTERVAL,petDefinition,petStats} from '../public/pet-rules.mjs';

function gatedEvent(stmt,pid,id){
 const gate='EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND applied=0)';
 return (query,...params)=>stmt(query.replace('{event}',gate),...params,pid,id);
}
export async function changePetState({stmt,database,player,input,pet,now,InputError}){
 const pid=player.id,act=input.action,confirm=gatedEvent(stmt,pid,input.id);
 const recovery=act==='revive'||act==='zombify';
 const valid=act==='revive'?'c.dead=1 AND (p.rebirth_cards>=1 OR p.is_gm=1)':act==='zombify'?'c.dead=1 AND c.zombie=0 AND p.gold_axes>=1 AND p.silver_axes>=1':'c.dead=0';
 const updates=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,created_at) SELECT p.id,?,c.id,?,? FROM players p JOIN pet_companions c ON c.player_id=p.id WHERE p.id=? AND c.id=? AND c.consumed_at=0 AND ${valid} ON CONFLICT DO NOTHING`,input.id,act,now,pid,pet.id)];
 if(recovery){
  const cost=act==='revive'?'rebirth_cards=CASE WHEN is_gm=1 THEN rebirth_cards ELSE rebirth_cards-1 END':'gold_axes=gold_axes-1,silver_axes=silver_axes-1';
  updates.push(confirm(`UPDATE players SET ${cost} WHERE id=? AND {event}`,pid));
  updates.push(confirm(`UPDATE pet_companions SET dead=0,wounds=0,dueling=0${act==='zombify'?',zombie=1':''} WHERE player_id=? AND id=? AND {event}`,pid,pet.id));
 }else updates.push(confirm('UPDATE pet_companions SET dueling=? WHERE player_id=? AND id=? AND {event}',Number(act==='duel-on'),pid,pet.id));
 updates.push(confirm('UPDATE pet_events SET applied=1 WHERE player_id=? AND id=? AND {event}',pid,input.id));
 await database.batch(updates);
 const event=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND action=? AND pet_id=? AND applied=1',pid,input.id,act,pet.id).first();
 if(!event)throw new InputError('寵物狀態已變更，或所需的卡片／斧頭不足。',409);
 return event;
}

// Both clients render this same position from the room clock and each owner's boat.
export async function attackNearbyPet({database,stmt,player,pet,presence,input,now,rng,InputError}){
 if(player.is_gm||player.realm==='sunny')return null;
 const attacker=publicPet(pet),origin=petPose({...attacker,boatX:Number(presence.x)},now);
 const rows=(await stmt(`SELECT c.*,p.name AS owner_name,r.x FROM pet_companions c JOIN pet_slots s ON s.player_id=c.player_id AND s.pet_id=c.id JOIN players p ON p.id=c.player_id JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm WHERE c.player_id<>? AND p.realm=? AND p.is_gm=0 AND r.updated_at>? AND c.dead=0 AND c.consumed_at=0 AND abs(r.x-?)<0.33`,player.id,player.realm,now-15000,presence.x).all()).results;
 const nearby=rows.map(row=>{
  const target=publicPet(row),pose=petPose({...target,boatX:Number(row.x)},now);
  return {row,target,pose,distance:Math.hypot(pose.x-origin.x,pose.y-origin.y)};
 }).filter(r=>r.distance<=.14).sort((a,b)=>a.distance-b.distance);
 if(!nearby.length)return null;
 const {row,target,pose}=nearby[0],pid=player.id,confirm=gatedEvent(stmt,pid,input.id);
 const stats=petStats(attacker.target,attacker.xp,attacker.stage),special=rng()<stats.proc;
 const damage=Math.round((22+attacker.level*2+attacker.stage*9)*(special?1.65:1)),killed=damage>=target.hp;
 const event={id:input.id,at:now,pet:attacker,skill:special?petDefinition(attacker.target).skill:'普通攻擊',special,mode:special?petDefinition(attacker.target).mode:'dash',targets:[pose],origin,damage,killed,victim:{...target,ownerId:row.player_id,ownerName:row.owner_name},points:0,xp:0};
 const batch=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at)
 SELECT a.player_id,?,a.id,'attack',?,? FROM pet_companions a JOIN pet_slots sa ON sa.player_id=a.player_id AND sa.pet_id=a.id JOIN room_presence ra ON ra.player_id=a.player_id JOIN players pa ON pa.id=a.player_id AND pa.realm=ra.realm
 JOIN pet_companions b ON b.player_id=? AND b.id=? JOIN pet_slots sb ON sb.player_id=b.player_id AND sb.pet_id=b.id JOIN room_presence rb ON rb.player_id=b.player_id AND rb.realm=ra.realm JOIN players pb ON pb.id=b.player_id AND pb.realm=rb.realm
 WHERE a.player_id=? AND a.id=? AND ra.realm=? AND ra.realm<>'sunny' AND ra.client=? AND ra.x=? AND rb.x=? AND ra.updated_at>? AND rb.updated_at>? AND sa.last_attack<=? AND a.dead=0 AND b.dead=0 AND a.consumed_at=0 AND b.consumed_at=0 AND b.wounds=? AND b.stage=? AND b.xp=? AND b.zombie=? AND a.stage=? AND a.xp=? AND pa.is_gm=0 AND pb.is_gm=0
 AND NOT EXISTS(SELECT 1 FROM arcade_rounds WHERE player_id IN (pa.id,pb.id) AND status='active')
 AND NOT EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id IN (pa.id,pb.id) AND status='active' AND expires>?) ON CONFLICT DO NOTHING`,input.id,JSON.stringify(event),now,row.player_id,row.id,pid,pet.id,player.realm,input.client,presence.x,row.x,now-15000,now-15000,now-PET_INTERVAL,row.wounds,row.stage,row.xp,row.zombie,pet.stage,pet.xp,now),
 confirm('UPDATE pet_slots SET last_attack=? WHERE player_id=? AND {event}',now,pid),
 confirm('UPDATE pet_companions SET wounds=wounds+?,dead=?,loyalty=MAX(0,COALESCE(loyalty,?)-?) WHERE player_id=? AND id=? AND {event}',Math.min(target.hp,damage),Number(killed),petLoyalty(row),killed?5:0,row.player_id,row.id)];
 if(killed){
  batch.push(confirm('UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND {event}',row.player_id,row.id));
  for(const [recipient,message] of [[pid,`你的寵物「${attacker.name}」擊敗了 ${row.owner_name} 的「${target.name}」！`],[row.player_id,`你的寵物「${target.name}」被 ${player.name} 的「${attacker.name}」打死了。`]]){
   batch.push(confirm('INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,?,?,?,? WHERE {event}',recipient,pid,input.id,message,now));
  }
 }
 batch.push(confirm("INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,'pet',?,?,1 WHERE {event}",pid+':pet:'+input.id,player.realm,pid,player.name,JSON.stringify(event),now));
 batch.push(confirm('UPDATE pet_events SET applied=1 WHERE player_id=? AND id=? AND {event}',pid,input.id));
 await database.batch(batch);
 const saved=await stmt("SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1 AND action='attack' AND pet_id=?",pid,input.id,pet.id).first();
 if(!saved)throw new InputError('雙方位置或戰況已改變。',409);
 return saved;
}

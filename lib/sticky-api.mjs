import {TRAVEL_SCENES} from '../public/engine.mjs';
const valid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
export async function stickyApi({database,player,publicPlayer,InputError,input=null,search='',offset=0,now=Date.now()}){
 const stmt=(sql,...args)=>database.prepare(sql).bind(...args),pid=player.id;
 if(!input){
  const rows=(await stmt('SELECT id,name,realm FROM players WHERE id<>? AND is_gm=0 AND instr(name,?)>0 ORDER BY name,id LIMIT 31 OFFSET ?',pid,String(search).trim().slice(0,40),Math.max(0,Math.min(1000000,Math.floor(Number(offset)||0)))).all()).results;
  return {player:publicPlayer(player),entries:rows.slice(0,30),hasMore:rows.length>30};
 }
 if(!valid(input.id)||!valid(input.targetId)||input.targetId===pid)throw new InputError('請選擇其他玩家。',400);
 const previous=await stmt('SELECT * FROM sticky_events WHERE actor_id=? AND event_id=? AND applied=1',pid,input.id).first();
 if(previous){if(previous.target_id!==input.targetId)throw new InputError('請重試原本的黏黏手目標。',409);return {player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),transport:{targetId:previous.target_id,targetName:previous.target_name,from:previous.from_realm,to:previous.to_realm}};}
 if(!TRAVEL_SCENES.some(s=>s.id===player.realm))throw new InputError('目前地圖無法使用黏黏手。',409);
 const gate='EXISTS(SELECT 1 FROM sticky_events WHERE actor_id=? AND event_id=? AND applied=0)',args=[pid,input.id];
 const noChallenge=alias=>`NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=${alias}.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=${alias}.id AND ((d.status='active' AND d.expires>?) OR (d.status='won' AND d.choice=-1))) AND NOT EXISTS(SELECT 1 FROM axe_events e WHERE e.actor_id=${alias}.id AND e.presented=0)`;
 await database.batch([
  stmt(`INSERT INTO sticky_events(actor_id,event_id,target_id,actor_name,target_name,from_realm,to_realm,created_at)
   SELECT p.id,?,t.id,CASE WHEN p.is_gm=1 THEN '神祕釣客' ELSE p.name END,t.name,t.realm,p.realm,? FROM players p JOIN players t ON t.id=? WHERE p.id=? AND p.realm=? AND t.is_gm=0 AND t.realm<>p.realm AND (p.sticky_hands>0 OR p.is_gm=1) AND ${noChallenge('p')} AND ${noChallenge('t')} ON CONFLICT DO NOTHING`,input.id,now,input.targetId,pid,player.realm,now,now),
  stmt(`UPDATE players SET realm=(SELECT to_realm FROM sticky_events WHERE actor_id=? AND event_id=?),updated_at=? WHERE id=? AND ${gate}`,...args,now,input.targetId,...args),
  stmt(`UPDATE players SET sticky_hands=CASE WHEN is_gm=1 THEN sticky_hands ELSE sticky_hands-1 END,updated_at=? WHERE id=? AND ${gate}`,now,pid,...args),
  stmt(`UPDATE room_fish SET owner=NULL,client=NULL,claim=NULL,lease=0 WHERE owner=? AND ${gate}`,input.targetId,...args),
  stmt(`DELETE FROM room_presence WHERE player_id=? AND ${gate}`,input.targetId,...args),
  stmt(`UPDATE skill_bindings SET until=? WHERE (target_id=? OR caster_id=?) AND until>? AND ${gate}`,now,input.targetId,input.targetId,now,...args),
  stmt('UPDATE sticky_events SET applied=1 WHERE actor_id=? AND event_id=?',...args)
 ]);
 const event=await stmt('SELECT * FROM sticky_events WHERE actor_id=? AND event_id=? AND applied=1',...args).first();
 if(!event)throw new InputError('黏黏手不足、對方已在同一張地圖，或有人正在未完成的挑戰／劇情中；本次未消耗道具。',409);
 return {player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),transport:{targetId:event.target_id,targetName:event.target_name,from:event.from_realm,to:event.to_realm}};
}

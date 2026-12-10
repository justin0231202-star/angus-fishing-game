import {captureBall,captureRate,capturable,captureKey,captureSnapshot} from '../public/capture-rules.mjs';
import {fishAllowedInRealm} from '../public/engine.mjs';
import {fishPosition} from './room-world.mjs';

const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const secureRoll=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;

export async function aquariumApi({database,player}){
 const rows=await database.prepare('SELECT target_key AS key,target,count,first_at AS firstAt,last_at AS lastAt,realm FROM aquarium_captures WHERE player_id=? AND count>0 ORDER BY last_at DESC,target_key').bind(player.id).all();
 const entries=rows.results.map(r=>({...r,target:JSON.parse(r.target)}));
 return {entries,total:entries.reduce((n,r)=>n+r.count,0),species:entries.length};
}

export async function captureApi({database,player,input,publicPlayer,InputError,random=secureRoll}){
 const ball=captureBall(input.ballId);
 if(!validId(input.id)||!validId(input.uid)||!validId(input.client)||!ball||ball.locked)throw new InputError('請選擇已開放的捕捉球與場上目標。');
 const respond=async event=>{
  if(event.ball_id!==ball.id||event.target_uid!==input.uid)throw new InputError('請重試原本的捕捉；同一筆操作不會再次消耗球。',409);
  const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first();
  return {player:publicPlayer(row),capture:JSON.parse(event.result)};
 };
 const previous=await database.prepare('SELECT * FROM capture_events WHERE player_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(previous)return respond(previous);
 const now=Date.now(),row=await database.prepare('SELECT * FROM room_fish WHERE uid=? AND realm=? AND gone=0').bind(input.uid,player.realm).first();
 if(!row)throw new InputError('目標已離開或被帶走，沒有消耗捕捉球。',409);
 const target=JSON.parse(row.data),pose=fishPosition(target,now);
 if(target.hostile)throw new InputError('狂暴生物必須先透過戰鬥擊敗，沒有消耗捕捉球。',409);
 if(!capturable(target)||target.kind==='fish'&&!fishAllowedInRealm(target.index,player.realm)||target.expires&&target.expires<=now||pose.x<.03||pose.x>.97||pose.y<.25||pose.y>.95||row.owner&&row.lease>now)throw new InputError('這個目標目前無法捕捉，沒有消耗捕捉球。',409);
 const snapshot=captureSnapshot(target),success=random()<captureRate(ball,target),key=captureKey(target);
 const result={id:input.id,uid:input.uid,ballId:ball.id,success,target:snapshot,realm:player.realm,at:now};
 const encoded=JSON.stringify(result),gate='EXISTS(SELECT 1 FROM capture_events WHERE player_id=? AND event_id=? AND applied=0 AND ball_id=? AND target_uid=?)';
 const gateArgs=[player.id,input.id,ball.id,input.uid];
 // D1 batch is atomic. Recheck ownership, realm, stock, presence and cooldown
 // inside the transaction; a race with a fishhook, bomb or another ball cannot double-award.
 await database.batch([
  database.prepare(`INSERT INTO capture_events(player_id,event_id,ball_id,target_uid,result,created_at)
   SELECT p.id,?,?,?,?,? FROM players p JOIN room_fish f ON f.uid=?
   WHERE p.id=? AND p.realm=? AND (p.${ball.column}>0 OR p.is_gm=1)
   AND f.realm=p.realm AND f.gone=0 AND f.data=? AND (f.owner IS NULL OR f.lease<=?)
   AND (json_extract(f.data,'$.expires') IS NULL OR json_extract(f.data,'$.expires')>?)
   AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.client=? AND r.realm=p.realm AND r.updated_at>?)
   AND NOT EXISTS(SELECT 1 FROM capture_events c WHERE c.player_id=p.id AND c.created_at>?)
   ON CONFLICT(player_id,event_id) DO NOTHING`).bind(input.id,ball.id,input.uid,encoded,now,input.uid,player.id,player.realm,row.data,now,now,input.client,now-15000,now-2500),
  database.prepare(`UPDATE players SET ${ball.column}=CASE WHEN is_gm=1 THEN ${ball.column} ELSE ${ball.column}-1 END,updated_at=? WHERE id=? AND ${gate}`).bind(now,player.id,...gateArgs),
  database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND ?=1 AND ${gate}`).bind(now+7000,input.uid,success?1:0,...gateArgs),
  database.prepare(`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at)
   SELECT ?,?,?,1,?,?,? WHERE ?=1 AND ${gate}
   ON CONFLICT(player_id,target_key) DO UPDATE SET count=aquarium_captures.count+1,target=excluded.target,last_at=excluded.last_at,realm=excluded.realm`).bind(player.id,key,JSON.stringify(snapshot),player.realm,now,now,success?1:0,...gateArgs),
  database.prepare(`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at,xp,stage,zombie,wounds,loyalty)
   SELECT ?,?,?,?,COALESCE((SELECT MAX(ordinal) FROM pet_companions WHERE player_id=aquarium_captures.player_id AND target_key=aquarium_captures.target_key),0)+1,?,?,?,?,?,50 FROM aquarium_captures WHERE player_id=? AND target_key=? AND ?=1 AND ${gate}
   ON CONFLICT DO NOTHING`).bind(player.id,input.id,key,JSON.stringify(snapshot),now,target.kind==='released-pet'?target.pet.xp:0,target.kind==='released-pet'?target.pet.stage:0,target.kind==='released-pet'&&target.pet.zombie?1:0,target.kind==='released-pet'?target.pet.wounds||0:0,player.id,key,success?1:0,...gateArgs),
  database.prepare(`UPDATE pet_companions SET business_career=? WHERE player_id=? AND id=? AND ${gate}`).bind(JSON.stringify(target.kind==='released-pet'?(target.pet.businessCareer||{seed:target.pet.businessSeed||input.id}):{seed:crypto.randomUUID()}),player.id,input.id,...gateArgs),
  database.prepare(`UPDATE players SET caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,?,json('true')) WHERE id=? AND ?=1 AND ${gate}`).bind('$.'+JSON.stringify(key),player.id,success?1:0,...gateArgs),
  database.prepare(`UPDATE capture_events SET applied=1 WHERE player_id=? AND event_id=? AND ball_id=? AND target_uid=?`).bind(...gateArgs)
 ]);
 const event=await database.prepare('SELECT * FROM capture_events WHERE player_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(!event)throw new InputError('球已用完、目標已離開／被勾住，或投球太快。請稍後重新選擇；本次沒有消耗球。',409);
 return respond(event);
}

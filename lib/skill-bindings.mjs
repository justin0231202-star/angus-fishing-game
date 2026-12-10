import {botRealm,botPose,botSeed} from '../public/offline-bots.mjs';

// The request selects a visible identity; positions, online state and realm come from D1.
export async function resolveSkillTarget(database,displayId,realm,now){
 if(typeof displayId!=='string'||displayId.length>80)return null;
 const isBot=displayId.startsWith('bot:'),id=isBot?displayId.slice(4):displayId;
 const row=await database.prepare(`SELECT p.id,p.name,p.equipment,p.realm,p.is_gm,r.realm AS room_realm,r.x,r.updated_at
 FROM players p LEFT JOIN room_presence r ON r.player_id=p.id WHERE p.id=?`).bind(id).first();
 if(!row||row.is_gm)return null;
 if(isBot&&(await visibleBotId(database,realm,now))!==id)return null;
 const online=row.updated_at>=now-15000;
 if(isBot?(online||botRealm(id)!==realm):(!online||row.room_realm!==realm||row.realm!==realm))return null;
 return {id,displayId,name:row.name,isBot,kind:isBot?'bot':'online',equipment:JSON.parse(row.equipment||'{}'),x:isBot?botPose(botSeed(id),now).x:Number(row.x)};
}

// Keep departed targets/casters from reappearing under an old contract on return.
export function expireSkillBindings(database,realm,playerId,now){
 return database.prepare(`UPDATE skill_bindings SET until=? WHERE until>? AND (realm=? OR caster_id=? OR target_id=?) AND (
 NOT EXISTS(SELECT 1 FROM players p JOIN room_presence r ON r.player_id=p.id WHERE p.id=skill_bindings.caster_id AND p.realm=skill_bindings.realm AND r.realm=skill_bindings.realm AND r.updated_at>=?)
 OR (target_kind='online' AND NOT EXISTS(SELECT 1 FROM players p JOIN room_presence r ON r.player_id=p.id WHERE p.id=skill_bindings.target_id AND p.is_gm=0 AND p.realm=skill_bindings.realm AND r.realm=skill_bindings.realm AND r.updated_at>=?))
 OR (target_kind='bot' AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=skill_bindings.target_id AND r.updated_at>=?)))`)
 .bind(now,now,realm,playerId,playerId,now-15000,now-15000,now-15000);
}

export async function readSkillBindings(database,realm,viewer,now){
 const rows=await database.prepare(`SELECT b.*,c.name AS caster_name,c.is_gm AS caster_gm,t.name AS target_name FROM skill_bindings b JOIN players c ON c.id=b.caster_id JOIN players t ON t.id=b.target_id WHERE b.realm=? AND b.until>? AND t.is_gm=0 ORDER BY b.started,b.cast_id LIMIT 100`).bind(realm,now).all();
 return rows.results.map(b=>({id:b.cast_id,casterId:b.caster_gm&&viewer!==b.caster_id?'hidden':b.caster_id,casterName:b.caster_gm&&viewer!==b.caster_id?'神秘釣客':b.caster_name,targetId:(b.target_kind==='bot'?'bot:':'')+b.target_id,targetName:b.target_name,realm:b.realm,isBot:b.target_kind==='bot',started:b.started,until:b.until,lastEvent:b.last_event,lastAt:b.last_at,results:JSON.parse(b.last_results),points:b.last_points,totalPoints:b.total_points}));
}

export async function visibleBotId(database,realm,now){
 const rows=(await database.prepare(`SELECT p.id FROM players p WHERE p.is_gm=0 AND NOT EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.updated_at>?) ORDER BY p.created_at,p.id`).bind(now-15000).all()).results.filter(p=>botRealm(p.id)===realm);
 if(!rows.length)return null;
 const binding=(await database.prepare("SELECT target_id FROM skill_bindings WHERE realm=? AND target_kind='bot' AND until>? ORDER BY started,cast_id").bind(realm,now).all()).results.find(b=>rows.some(p=>p.id===b.target_id));
 return binding?.target_id||rows[Math.floor(now/60000)%rows.length].id;
}

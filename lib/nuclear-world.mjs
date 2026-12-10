import {MAP_SCENES,habitatFish,SPECIES} from '../public/engine.mjs';
import {NUCLEAR_MODES} from '../public/expansion-rules.mjs';
export function nuclearWorldStatements(db,player,input,event,now,rng=Math.random){
 const mode=NUCLEAR_MODES.find(m=>m.id===(input.mode||'standard'));if(!mode)return [];
 const pool=MAP_SCENES.filter(m=>m.id!=='sunny').map(m=>m.id),maps=[];while(pool.length&&maps.length<8)maps.push(pool.splice(Math.floor(rng()*pool.length),1)[0]);
 event.maps=maps;event.mode=mode.id;event.text+=` ${mode.name}波及 ${maps.length} 張地圖。`;
 const gate='EXISTS(SELECT 1 FROM nuke_events WHERE actor_id=? AND event_id=? AND applied=0)',statements=[];
 for(const realm of maps){
  const effectId='nuclear:'+input.id+':'+realm;
  statements.push(db.prepare(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,?,?,?,1 WHERE ${gate} ON CONFLICT DO NOTHING`).bind(effectId,realm,player.is_gm?'world':player.id,player.is_gm?'神祕訪客':player.name,'nuclear',JSON.stringify({mode:mode.id}),now,player.id,input.id));
  if(rng()>=mode.chance)continue;
  const index=habitatFish(realm)[0];if(index===undefined)continue;
  // Transform one free living ordinary fish; existing pet/lease/hostile identities stay untouched.
  statements.push(db.prepare(`UPDATE room_fish SET data=json_set(data,'$.nuclear',1,'$.hostile',1,'$.maxHp',6000,'$.hp',6000,'$.expires',?,'$.nuclearMode',?) WHERE uid=(SELECT uid FROM room_fish WHERE realm=? AND gone=0 AND (owner IS NULL OR lease<=?) AND json_extract(data,'$.kind')='fish' AND COALESCE(json_extract(data,'$.hostile'),0)=0 ORDER BY slot LIMIT 1) AND ${gate}`).bind(now+3600000,mode.id,realm,now,player.id,input.id));
 }
 return statements;
}

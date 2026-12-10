import {SPECIES} from '../public/engine.mjs';
import {hostileSpecies} from '../public/player-combat.mjs';
import {hostileState} from '../public/hostile-rules.mjs';
export async function deadBranchApi({database,player,input,publicPlayer,InputError}){
 if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||typeof input.client!=='string')throw new InputError('召喚資料不正確。');
 const respond=async event=>({player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first()),summon:JSON.parse(event.result)});
 const old=await database.prepare('SELECT result FROM branch_events WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();if(old)return respond(old);
 const pool=hostileSpecies(player.realm);if(!pool.length)throw new InputError('晴日海灣是安全區，不能使用枯樹枝。',409);
 const now=Date.now(),slots=(await database.prepare('SELECT slot,gone,data FROM room_fish WHERE realm=? AND slot BETWEEN 200 AND 219').bind(player.realm).all()).results;
 const slot=Array.from({length:20},(_,i)=>200+i).find(s=>{const f=slots.find(r=>r.slot===s);return !f||f.gone>0;});
 if(slot===undefined)throw new InputError('目前地圖的枯樹枝召喚已達 20 隻，請先擊敗召喚生物；未消耗道具。',409);
 const index=pool[Math.floor(Math.random()*pool.length)],species=SPECIES[index],range=species.speed||[.019,.045];
 const f={kind:'fish',uid:crypto.randomUUID(),index,...hostileState({hostile:true,index}),weight:species.weight[0],born:now,start:Math.random()*2,depth:.39,speed:range[0],phase:Math.random()*6.28,summoned:true};
 const result=JSON.stringify({uid:f.uid,index,name:'狂暴'+species.name,realm:player.realm});
 const gate='EXISTS(SELECT 1 FROM branch_events WHERE player_id=? AND id=? AND applied=0)',args=[player.id,input.id];
 await database.batch([
  database.prepare(`INSERT INTO branch_events(player_id,id,result,created_at) SELECT id,?,?,? FROM players p WHERE p.id=? AND p.realm=? AND (p.dead_branches>0 OR p.is_gm=1)
   AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.realm=p.realm AND r.client=? AND r.updated_at>?)
   AND NOT EXISTS(SELECT 1 FROM room_fish WHERE realm=p.realm AND slot=? AND gone=0)
   ON CONFLICT(player_id,id) DO NOTHING`).bind(input.id,result,now,player.id,player.realm,input.client,now-15000,slot),
  database.prepare(`INSERT INTO room_fish(realm,slot,uid,data) SELECT ?,?,?,? WHERE ${gate} ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,client=NULL,claim=NULL,lease=0`).bind(player.realm,slot,f.uid,JSON.stringify(f),...args),
  database.prepare(`UPDATE players SET dead_branches=CASE WHEN is_gm=1 THEN dead_branches ELSE dead_branches-1 END,updated_at=? WHERE id=? AND ${gate}`).bind(now,player.id,...args),
  database.prepare('UPDATE branch_events SET applied=1 WHERE player_id=? AND id=?').bind(...args)
 ]);
 const event=await database.prepare('SELECT result FROM branch_events WHERE player_id=? AND id=? AND applied=1').bind(...args).first();if(!event)throw new InputError('枯樹枝不足、召喚已滿，或地圖狀態已改變；未消耗道具。',409);return respond(event);
}

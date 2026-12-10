import {TRAVEL_SCENES} from '../public/engine.mjs';

export async function useTravelMap({database,player,input,InputError,random=Math.random}){
 // A lost response must replay the saved trip, even after arriving at its destination.
 const previous=await database.prepare('SELECT destination FROM map_uses WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(previous)return previous.destination;
 if(input.destination!==undefined&&input.destination!=='mist-bay')throw new InputError('這條直達航線尚未開放。');
 if(input.destination===player.realm)throw new InputError('你已經在迷霧海灣。',409);
 const choices=TRAVEL_SCENES.filter(s=>s.id!==player.realm);
 const destination=input.destination??choices[Math.floor(random()*choices.length)].id;
 const gate='EXISTS(SELECT 1 FROM map_uses WHERE player_id=? AND id=? AND applied=0)';
 await database.batch([
  database.prepare('INSERT INTO map_uses(player_id,id,destination) SELECT id,?,? FROM players WHERE id=? AND maps>0 AND realm<>? ON CONFLICT(player_id,id) DO NOTHING').bind(input.id,destination,player.id,destination),
  database.prepare(`UPDATE players SET maps=maps-1,realm=(SELECT destination FROM map_uses WHERE player_id=? AND id=?) WHERE id=? AND ${gate}`).bind(player.id,input.id,player.id,player.id,input.id),
  database.prepare('UPDATE map_uses SET applied=1 WHERE player_id=? AND id=?').bind(player.id,input.id)
 ]);
 const saved=await database.prepare('SELECT destination FROM map_uses WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(!saved)throw new InputError('目前沒有可用的地圖，或已經抵達目的地。',409);
 return saved.destination;
}

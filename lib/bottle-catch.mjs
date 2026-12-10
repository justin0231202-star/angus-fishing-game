
export async function sharedBottleCatch(database,player,input,now,publicPlayer,InputError){
 const shared=input.shared,gate='EXISTS(SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=0)';
 await database.batch([
 database.prepare("INSERT INTO catch_events(player_id,event_id,points,created_at) SELECT ?,?,0,? FROM room_fish WHERE uid=? AND realm=? AND owner=? AND client=? AND claim=? AND lease>? AND gone=0 AND json_extract(data,'$.kind')='bottle' ON CONFLICT DO NOTHING").bind(player.id,input.id,now,shared.uid,player.realm,player.id,shared.client,shared.claim,now),
 database.prepare(`UPDATE players SET caught=json_set(COALESCE(NULLIF(caught,''),'{}'),'$._bottles',COALESCE(json_extract(COALESCE(NULLIF(caught,''),'{}'),'$._bottles'),0)+1) WHERE id=? AND ${gate}`).bind(player.id,player.id,input.id),
 database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,claim=NULL,lease=0 WHERE uid=? AND ${gate}`).bind(now+6000,shared.uid,player.id,input.id),
 database.prepare('UPDATE catch_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 if(!await database.prepare('SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first())throw new InputError('瓶中信已被帶走，請重新釣取。',409);
 return {player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first())};
}

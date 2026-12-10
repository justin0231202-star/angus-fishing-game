import {petBusinessCareer} from '../public/pet-rules.mjs';
import {publicPet} from '../public/pet-rules.mjs';
export async function removePet({database:db,player,pet,input,now,InputError}){
 const wild=input.action==='release';if(wild&&pet.dead)throw new InputError('陣亡寵物不能野放，可先復活或選擇永久移除。',409);
 const stmt=(s,...v)=>db.prepare(s).bind(...v),pid=player.id,gate='EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND applied=0)',args=[pid,input.id];
 let slot=null,entity=null;
 if(wild){const empty=await stmt('SELECT slot FROM room_fish WHERE realm=? AND slot>=300 AND gone>0 ORDER BY slot LIMIT 1',player.realm).first();slot=empty?.slot??(await stmt('SELECT COALESCE(MAX(slot),299)+1 AS slot FROM room_fish WHERE realm=? AND slot>=300',player.realm).first()).slot;
 const p=publicPet(pet);entity={kind:'released-pet',expires:now+86400000,uid:crypto.randomUUID(),born:now,start:Math.random()*2,depth:.5+Math.random()*.28,speed:.018,phase:Math.random()*6.28,pet:{...p,businessCareer:petBusinessCareer(pet),xp:pet.xp,wounds:pet.wounds,targetKey:pet.target_key,formerOwner:player.is_gm?'神祕訪客':player.name}};}
 const result=JSON.stringify({removed:true,released:wild,petId:pet.id,uid:entity?.uid,realm:player.realm});
 const batch=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at) SELECT p.id,?,c.id,?,?,? FROM players p JOIN pet_companions c ON c.player_id=p.id WHERE p.id=? AND p.realm=? AND c.id=? AND c.consumed_at=0 AND c.xp=? AND c.stage=? AND c.wounds=? AND c.dead=? AND c.zombie=? AND EXISTS(SELECT 1 FROM aquarium_captures a WHERE a.player_id=c.player_id AND a.target_key=c.target_key AND a.count>0) ${wild?'AND NOT EXISTS(SELECT 1 FROM room_fish WHERE realm=p.realm AND slot=? AND gone=0)':''} ON CONFLICT DO NOTHING`,input.id,input.action,result,now,pid,player.realm,pet.id,pet.xp,pet.stage,pet.wounds,pet.dead,pet.zombie,...(wild?[slot]:[])),
 stmt(`UPDATE pet_companions SET consumed_at=?,consumed_by=? WHERE player_id=? AND id=? AND ${gate}`,now,input.action+':'+input.id,pid,pet.id,...args),
 stmt(`UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND ${gate}`,pid,pet.id,...args),
 stmt(`UPDATE aquarium_captures SET count=count-1 WHERE player_id=? AND target_key=? AND ${gate}`,pid,pet.target_key,...args)];
 if(wild)batch.push(stmt(`INSERT INTO room_fish(realm,slot,uid,data) SELECT ?,?,?,? WHERE ${gate} ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,gone=0,owner=NULL,client=NULL,claim=NULL,lease=0`,player.realm,slot,entity.uid,JSON.stringify(entity),...args));
 batch.push(stmt('UPDATE pet_events SET applied=1 WHERE player_id=? AND id=?',...args));await db.batch(batch);
 const saved=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1',...args).first();if(!saved)throw new InputError('寵物或地圖狀態已改變，沒有執行移除。請重新整理後再試。',409);return saved;
}

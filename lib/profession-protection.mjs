import {playerMaxHp} from '../public/player-combat.mjs';
export async function professionRest(db,id,now=Date.now()){
 const b=await db.prepare("SELECT b.*,p.fishing_xp,r.x,h.wounds FROM profession_buffs b JOIN players p ON p.id=b.player_id JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm JOIN player_health h ON h.player_id=p.id WHERE b.player_id=? AND b.kind='rest'").bind(id).first();if(!b)return;
 const d=JSON.parse(b.data);if(b.expires<=now||Math.abs(Number(b.x)-d.x)>.015||b.wounds!==d.wounds){await db.prepare("DELETE FROM profession_buffs WHERE player_id=? AND kind='rest' AND data=?").bind(id,b.data).run();return;}
 const ticks=Math.min(3,Math.floor((now-(b.expires-6000))/2000)),due=ticks-d.ticks;if(due<=0)return;
 const amount=Math.ceil(playerMaxHp(b.fishing_xp)*.08)*due,next=Math.max(0,b.wounds-amount),gate="EXISTS(SELECT 1 FROM profession_buffs WHERE player_id=? AND kind='rest' AND data=?)";
 await db.batch([db.prepare(`UPDATE player_health SET wounds=?,revision=revision+1 WHERE player_id=? AND wounds=? AND ${gate}`).bind(next,id,b.wounds,id,b.data),db.prepare("UPDATE profession_buffs SET data=? WHERE player_id=? AND kind='rest' AND data=? AND EXISTS(SELECT 1 FROM player_health WHERE player_id=? AND wounds=?)").bind(JSON.stringify({...d,wounds:next,ticks}),id,b.data,id,next)]);
}
export async function professionReduction(db,id,damage,now,pet=false){const row=await db.prepare(`SELECT MAX(value) AS n FROM profession_buffs WHERE player_id=? AND kind IN (${pet?"'pet-guard'":"'guard','counter'"}) AND expires>?`).bind(id,now).first();return Math.max(1,Math.floor(damage*(1-(row?.n||0)/100)));}

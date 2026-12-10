import {pvpClosesAt,PVP_CLOSED} from '../public/pvp-hours.mjs';
import {shopItem} from '../public/catalog.mjs';
import {professionTransaction} from './profession-transactions.mjs';

const ONLINE=15000,INVITATION=120000,DUEL=300000;
export const PVP_ACTIONS=['pvp-toggle','pvp-invite','pvp-accept','pvp-decline'];
export const PVP_STRIKE={id:'pvp-strike',name:'船槳擊',mode:'attack',cooldown:3,color:'#e6c37a',damage:35};
const participants='((d.challenger=p.id AND d.target=t.id) OR (d.target=p.id AND d.challenger=t.id))';
const activeDuel=`EXISTS(SELECT 1 FROM pvp_duels d WHERE ${participants} AND d.realm=p.realm AND d.status='active' AND d.expires>?)`;
export const pvpCondition=`EXISTS(SELECT 1 FROM players t WHERE t.id=? AND t.realm=p.realm AND p.is_gm=0 AND t.is_gm=0
 AND (${activeDuel} OR (p.realm<>'sunny' AND p.pvp_enabled=1 AND t.pvp_enabled=1
 AND NOT EXISTS(SELECT 1 FROM pvp_duels d WHERE d.realm=p.realm AND d.status='active' AND d.expires>?
   AND (p.id IN (d.challenger,d.target) OR t.id IN (d.challenger,d.target)))
 AND NOT EXISTS(SELECT 1 FROM profession_links l WHERE l.accepted=1 AND l.expires>?
   AND ((l.inviter=p.id AND l.target=t.id) OR (l.target=p.id AND l.inviter=t.id))))))`;

export async function pvpState(db,id,realm,now){
 const {results}=await db.prepare(`SELECT d.id,d.challenger,d.target,d.status,d.expires,a.name AS challengerName,b.name AS targetName
  FROM pvp_duels d JOIN players a ON a.id=d.challenger JOIN players b ON b.id=d.target
  WHERE (d.challenger=? OR d.target=?) AND d.realm=? AND d.expires>? AND d.status IN ('pending','active')
  AND a.realm=d.realm AND b.realm=d.realm ORDER BY d.expires DESC LIMIT 30`).bind(id,id,realm,now).all();
 return results;
}

const notify=(recipient,event,message,now)=>[
 "INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'pvp',?,?,? WHERE {gate}",recipient,event,message,now
];

export async function pvpAction({database:db,player,input,InputError,now}){
 const pid=player.id,run=options=>professionTransaction({database:db,player,input,InputError,now,...options});
 if(player.is_gm)throw new InputError('GM 無法參與玩家對戰。',403);
 if(input.action==='pvp-toggle'){
  if(typeof input.enabled!=='boolean')throw new InputError('請選擇開啟或關閉 PvP。',400);
  return run({condition:'p.is_gm=0',changes:[['UPDATE players SET pvp_enabled=? WHERE id=? AND {gate}',Number(input.enabled),pid]],
   result:{message:input.enabled?'已開啟自由 PvP 設定。開放時段可在晴日海灣之外和同樣開啟的玩家交戰。':'已關閉自由 PvP。已接受的單挑可繼續進行。'}});
 }
 if(input.action==='pvp-decline'){
  return run({condition:"EXISTS(SELECT 1 FROM pvp_duels WHERE id=? AND (challenger=p.id OR target=p.id) AND status='pending' AND expires>?)",
   params:[input.duelId||'',now],changes:[["UPDATE pvp_duels SET status='cancelled' WHERE id=? AND {gate}",input.duelId||'']],
   result:{message:'已取消這場挑戰。'}});
 }
 const closesAt=pvpClosesAt(now);
 if(!closesAt)throw new InputError(PVP_CLOSED,409);
 const stmt=(sql,...values)=>db.prepare(sql).bind(...values);
 const invite=input.action==='pvp-invite';
 const existing=invite?null:await stmt("SELECT * FROM pvp_duels WHERE id=? AND target=? AND status='pending' AND expires>?",input.duelId||'',pid,now).first();
 const targetId=invite?input.targetId:existing?.challenger;
 if(typeof targetId!=='string'||targetId===pid)throw new InputError('請選擇同地圖的其他線上玩家，或重新整理挑戰。',409);
 const target=await stmt('SELECT name FROM players WHERE id=? AND realm=? AND is_gm=0',targetId,player.realm).first();
 if(!target||existing&&existing.realm!==player.realm)throw new InputError('對方已離開釣場。',409);
 const available=`EXISTS(SELECT 1 FROM players t JOIN room_presence r ON r.player_id=t.id AND r.realm=t.realm
  WHERE t.id=? AND t.realm=p.realm AND t.is_gm=0 AND r.updated_at>?
  AND NOT EXISTS(SELECT 1 FROM pvp_duels d WHERE d.realm=p.realm AND d.expires>?
   AND (d.status='active' AND (p.id IN (d.challenger,d.target) OR t.id IN (d.challenger,d.target))
     OR (d.status='pending' AND ${participants} AND ?))))`;
 const condition=`p.is_gm=0 AND p.realm=? AND EXISTS(SELECT 1 FROM room_presence WHERE player_id=p.id AND realm=p.realm AND updated_at>?) AND ${available}`;
 const params=[player.realm,now-ONLINE,targetId,now-ONLINE,now,Number(invite)];
 if(invite){
  const expires=Math.min(now+INVITATION,closesAt);
  return run({condition:condition+' AND p.challenge_letters>0',params,changes:[
   ["INSERT INTO pvp_duels(id,challenger,target,realm,status,expires) SELECT ?,?,?,?,'pending',? WHERE {gate}",input.id,pid,targetId,player.realm,expires],
   ['UPDATE players SET challenge_letters=challenge_letters-1 WHERE id=? AND {gate}',pid],
   notify(targetId,'invite:'+input.id,`${player.name} 向你發出單挑邀請。到 PvP 選單確認規則並接受或拒絕。邀請最多有效 2 分鐘，18:00 截止。`,now)
  ],result:{message:`已向 ${target.name} 發出挑戰書，等待對方接受。`}});
 }
 const expires=Math.min(now+DUEL,closesAt);
 return run({condition:condition+" AND EXISTS(SELECT 1 FROM pvp_duels WHERE id=? AND target=p.id AND status='pending' AND expires>?)",
  params:[...params,existing.id,now],changes:[
   ["UPDATE pvp_duels SET status='active',expires=? WHERE id=? AND {gate}",expires,existing.id],
   notify(targetId,'accept:'+input.id,`${player.name} 接受了你的挑戰。單挑已開始，最多 5 分鐘，18:00 截止。`,now)
  ],result:{message:`你和 ${target.name} 的單挑已開始，最多 5 分鐘，18:00 截止。`}});
}

export function pvpDefeat(player,target,eventId,now,availableScore){
 const amount=Math.min(50000,Math.floor(Math.max(0,availableScore)*.05));
 const equipped=JSON.parse(target.equipment||'{}'),inventory=JSON.parse(target.inventory||'[]'),owned=JSON.parse(player.inventory||'[]');
 const item=Object.values(equipped).map(id=>shopItem(id)).find(item=>item&&!item.profession&&!item.consumable&&inventory.includes(item.id)&&!owned.includes(item.id));
 const changes=[
  ['UPDATE players SET score=score-? WHERE id=? AND {gate}',amount,target.id],
  ['UPDATE players SET score=score+? WHERE id=? AND {gate}',amount,player.id],
  ["UPDATE pvp_duels SET status='finished' WHERE realm=? AND status='active' AND ((challenger=? AND target=?) OR (target=? AND challenger=?)) AND {gate}",player.realm,player.id,target.id,player.id,target.id]
 ];
 if(item){
  changes.push(
   ['UPDATE players SET inventory=?,equipment=json_remove(equipment,?) WHERE id=? AND {gate}',JSON.stringify(inventory.filter(id=>id!==item.id)),'$.'+item.category,target.id],
   ["UPDATE players SET inventory=json_insert(inventory,'$[#]',?) WHERE id=? AND {gate}",item.id,player.id]
  );
 }
 const loot=`${amount.toLocaleString('zh-TW')} Token${item?' 和「'+item.name+'」':''}`;
 changes.push(notify(target.id,'result:'+eventId,`你在 PvP 敗給 ${player.name}，掉落 ${loot}，已返回晴日海灣。`,now),
  notify(player.id,'result:'+eventId,`你在 PvP 擊敗 ${target.name}，獲得 ${loot}。`,now));
 return {changes,loot,condition:` AND p.inventory=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND score=? AND equipment=? AND inventory=?)`,
  params:[player.inventory,target.id,target.score,target.equipment,target.inventory]};
}

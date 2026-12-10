import {professionTransaction} from './profession-transactions.mjs';
export const allied=async(db,a,b,now)=>a===b||!!await db.prepare('SELECT 1 FROM profession_links WHERE accepted=1 AND expires>? AND ((inviter=? AND target=?) OR (inviter=? AND target=?))').bind(now,a,b,b,a).first();
export async function socialState(db,pid,now){
 const links=(await db.prepare(`SELECT l.*,CASE WHEN a.is_gm=1 THEN '神祕訪客' ELSE a.name END AS inviter_name,CASE WHEN b.is_gm=1 THEN '神祕訪客' ELSE b.name END AS target_name FROM profession_links l JOIN players a ON a.id=l.inviter JOIN players b ON b.id=l.target WHERE (l.inviter=? OR l.target=?) AND l.expires>?`).bind(pid,pid,now).all()).results;
 const begs=(await db.prepare("SELECT b.*,CASE WHEN p.is_gm=1 THEN '神祕訪客' ELSE p.name END AS name FROM profession_buffs b JOIN players p ON p.id=b.source WHERE b.player_id=? AND b.kind LIKE 'beg:%' AND b.expires>?").bind(pid,now).all()).results;const blocked=!!await db.prepare("SELECT 1 FROM profession_buffs WHERE player_id=? AND kind='no-beg' AND expires>?").bind(pid,now).first();return {links,begs,begBlocked:blocked};
}
export async function settleProfessionEscrow(db,pid,now){
 const row=await db.prepare("SELECT * FROM profession_buffs WHERE player_id=? AND kind='bounty' AND expires<=?").bind(pid,now).first();if(!row)return;
 const input={id:`escrow-${pid}-${row.expires}`,action:'refund'};
 await professionTransaction({database:db,player:{id:pid},input,InputError:Error,now,condition:"EXISTS(SELECT 1 FROM profession_buffs WHERE player_id=p.id AND kind='bounty' AND expires=?)",params:[row.expires],changes:[["UPDATE players SET score=score+? WHERE id=? AND {gate}",row.value,pid],["DELETE FROM profession_buffs WHERE player_id=? AND kind='bounty' AND expires=? AND {gate}",pid,row.expires]],result:{refund:row.value}});
}
export async function professionSocial({database:db,player,input,InputError,now}){
 if(input.action==='block-beg')return professionTransaction({database:db,player,input,InputError,now,changes:[["INSERT INTO profession_buffs(player_id,kind,source,value,expires) SELECT ?,'no-beg',?,0,? WHERE {gate} ON CONFLICT(player_id,kind) DO UPDATE SET expires=excluded.expires",player.id,player.id,input.blocked?now+315360000000:0]],result:{message:input.blocked?'已關閉討飯邀請。':'已開啟討飯邀請。'}});
 const target=await db.prepare('SELECT p.* FROM players p JOIN room_presence r ON r.player_id=p.id WHERE p.id=? AND p.is_gm=0 AND p.realm=? AND r.realm=p.realm AND r.updated_at>?').bind(input.targetId||'',player.realm,now-15000).first();
 if(!target||target.id===player.id)throw new InputError('請選擇同場其他線上玩家。',409);
 let changes=[],condition='p.realm=?',params=[player.realm],message='';
 if(input.action==='invite'){
  changes.push(['INSERT INTO profession_links(inviter,target,accepted,expires) SELECT ?,?,0,? WHERE {gate} ON CONFLICT(inviter,target) DO UPDATE SET accepted=0,expires=excluded.expires',player.id,target.id,now+120000]);message='已發出組隊邀請，對方接受後才能施放隊友輔助技能。';
 }else if(input.action==='accept'){
  condition+=' AND EXISTS(SELECT 1 FROM profession_links WHERE inviter=? AND target=p.id AND accepted=0 AND expires>?)';params.push(target.id,now);
  changes.push(['UPDATE profession_links SET accepted=1,expires=? WHERE inviter=? AND target=? AND {gate}',now+3600000,target.id,player.id]);message='已組成臨時隊伍，有效一小時。';
 }else if(input.action==='leave'){
  changes.push(['DELETE FROM profession_links WHERE ((inviter=? AND target=?) OR (inviter=? AND target=?)) AND {gate}',player.id,target.id,target.id,player.id]);message='已離開隊伍。';
 }else if(['tip','reject-tip'].includes(input.action)){
  const request=await db.prepare('SELECT * FROM profession_buffs WHERE player_id=? AND kind=? AND source=? AND expires>?').bind(player.id,'beg:'+target.id,target.id,now).first();if(!request)throw new InputError('討飯邀請已結束。',409);
  if(input.action==='tip'){
   if(![100,500,1000].includes(input.amount))throw new InputError('請選擇 100、500 或 1,000 Token。',400);
   condition+=' AND p.score>=? AND EXISTS(SELECT 1 FROM profession_buffs WHERE player_id=p.id AND kind=? AND expires>?)';params.push(input.amount,'beg:'+target.id,now);
   changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',input.amount,player.id],['UPDATE players SET score=score+? WHERE id=? AND {gate}',input.amount,target.id]);message=`已打賞 ${input.amount} Token。`;
  }else message='已拒絕打賞。';
  changes.push(['DELETE FROM profession_buffs WHERE player_id=? AND kind=? AND {gate}',player.id,'beg:'+target.id]);
 }else throw new InputError('互動操作不正確。',400);
 condition+=' AND EXISTS(SELECT 1 FROM players t JOIN room_presence r ON r.player_id=t.id WHERE t.id=? AND t.realm=p.realm AND t.is_gm=0 AND r.realm=t.realm AND r.updated_at>?)';params.push(target.id,now-15000);
 return professionTransaction({database:db,player,input,InputError,now,condition,params,changes,result:{message}});
}

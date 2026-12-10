import {ROBBERY_MAX_AMOUNT,ROBBERY_PAGE_SIZE} from '../public/robbery-rules.mjs';
import {professionById,jobProgress} from '../public/professions.mjs';
import {fishingLevel} from '../public/xp-equipment.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const fmt=n=>n.toLocaleString('zh-TW');
// Never serialize the database row: a pending victim must not receive the attacker ID/name.
export function publicRobbery(c,pid){
 const incoming=c.victim_id===pid,settled=c.status!=='pending';
 return {id:c.id,role:incoming?'victim':'attacker',amount:c.amount,status:c.status,createdAt:c.created_at,settledAt:c.settled_at,
  ...(!incoming||settled?{victimName:c.victim_name}:{}),
  ...(settled?{...(!incoming||c.status==='caught'?{attackerName:c.attacker_name}:{}),guessedName:c.guessed_name,correct:c.status==='caught',received:((incoming&&c.status==='caught')||(!incoming&&c.status==='escaped'))?2*c.amount:0}:{})};
}
export async function robberyApi({database:db,player,input=null,query=new URLSearchParams(),publicPlayer,InputError,now=Date.now()}){
 const pid=player.id,stmt=(q,...a)=>db.prepare(q).bind(...a),offset=Math.max(0,Math.min(1000000,Math.floor(Number(query.get('offset'))||0)));
 async function state(caseId=null){
  const [p,rows,held,detail]=await Promise.all([
   stmt('SELECT * FROM players WHERE id=?',pid).first(),
   stmt("SELECT * FROM robbery_cases WHERE attacker_id=? OR victim_id=? ORDER BY CASE WHEN status='pending' THEN 0 ELSE 1 END,created_at DESC,id DESC LIMIT ? OFFSET ?",pid,pid,ROBBERY_PAGE_SIZE+1,offset).all(),
   stmt("SELECT COALESCE(SUM(amount),0) AS held,COALESCE(SUM(CASE WHEN victim_id=? THEN 1 ELSE 0 END),0) AS awaiting FROM robbery_cases WHERE status='pending' AND (attacker_id=? OR victim_id=?)",pid,pid,pid).first(),
   caseId?stmt('SELECT * FROM robbery_cases WHERE id=? AND (attacker_id=? OR victim_id=?)',caseId,pid,pid).first():null
  ]);
  return {player:publicPlayer(p),held:held.held,awaiting:held.awaiting,cases:rows.results.slice(0,ROBBERY_PAGE_SIZE).map(c=>publicRobbery(c,pid)),hasMore:rows.results.length>ROBBERY_PAGE_SIZE,...(detail?{outcome:publicRobbery(detail,pid)}:{})};
 }
 if(!input){
  if(query.get('mode')==='players'){
   if(query.get('case')){const c=await stmt("SELECT id FROM robbery_cases WHERE id=? AND victim_id=? AND status='pending'",query.get('case'),pid).first();if(!c)throw new InputError('只有受害者可以為尚未結算的案件選人。',404);}
   const search=(query.get('search')||'').trim().slice(0,40);
   const rows=(await stmt('SELECT id,name,profession,fishing_xp,job_xp FROM players WHERE is_gm=0 AND id<>? AND instr(name,?)>0 ORDER BY name COLLATE NOCASE,id LIMIT ? OFFSET ?',pid,search,ROBBERY_PAGE_SIZE+1,offset).all()).results;
   return {players:rows.slice(0,ROBBERY_PAGE_SIZE).map(p=>({id:p.id,name:p.name,profession:professionById(p.profession)?.name||'未轉職',level:p.profession?jobProgress(p.job_xp).level:fishingLevel(p.fishing_xp).level})),hasMore:rows.length>ROBBERY_PAGE_SIZE};
  }
  return state();
 }
 if(!validId(input.id)||!['rob','guess'].includes(input.action))throw new InputError('強劫資料不正確。');
 if(player.is_gm)throw new InputError('GM 的身分不列入猜人名單，不能參與強劫。',403);
 const rob=input.action==='rob';
 if(rob&&(!validId(input.targetId)||input.targetId===pid||!Number.isSafeInteger(input.amount)||input.amount<1||input.amount>ROBBERY_MAX_AMOUNT))throw new InputError('請選擇其他玩家與有效的正整數 Token 金額。');
 if(!rob&&(!validId(input.caseId)||!validId(input.suspectId)||input.suspectId===pid))throw new InputError('請選擇案件與一位嫌疑玩家。');
 const payload=JSON.stringify(rob?{action:'rob',targetId:input.targetId,amount:input.amount}:{action:'guess',caseId:input.caseId,suspectId:input.suspectId});
 const old=await stmt('SELECT * FROM robbery_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
 if(old){if(old.payload!==payload)throw new InputError('請重試原本的強劫操作，不能變更同一筆交易。',409);return state(old.case_id);}
 const gate='EXISTS(SELECT 1 FROM robbery_actions WHERE player_id=? AND id=? AND applied=0)',args=[pid,input.id];
 const notify=(recipient,event,message)=>stmt(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'robbery',?,?,? WHERE ${gate} ON CONFLICT DO NOTHING`,recipient,event,message,now,...args);
 if(rob){
  const target=await stmt('SELECT id,name FROM players WHERE id=? AND is_gm=0',input.targetId).first();if(!target)throw new InputError('找不到可強劫的玩家。',404);
  const caseId=crypto.randomUUID(),amount=input.amount;
  await db.batch([
   stmt(`INSERT INTO robbery_actions(player_id,id,payload,case_id,created_at) SELECT a.id,?,?,?,? FROM players a JOIN players v ON v.id=? WHERE a.id=? AND a.is_gm=0 AND v.is_gm=0 AND a.id<>v.id AND a.robbery_cards>0 AND a.score>=? AND v.score>=? ON CONFLICT DO NOTHING`,input.id,payload,caseId,now,target.id,pid,amount,amount),
   stmt(`INSERT INTO robbery_cases(id,attacker_id,attacker_name,victim_id,victim_name,amount,created_at) SELECT ?,a.id,a.name,v.id,v.name,?,? FROM players a JOIN players v ON v.id=? WHERE a.id=? AND ${gate}`,caseId,amount,now,target.id,pid,...args),
   stmt(`UPDATE players SET score=score-?,robbery_cards=robbery_cards-1,updated_at=? WHERE id=? AND ${gate}`,amount,now,pid,...args),
   stmt(`UPDATE players SET score=score-?,updated_at=? WHERE id=? AND ${gate}`,amount,now,target.id,...args),
   notify(target.id,caseId+':opened',`有匿名玩家對你使用強劫卡！你的 ${fmt(amount)} Token 與對方同額保證金已由系統保管。請到「背包 → 強劫事件」猜人；只有一次機會，猜對取得兩筆款項，猜錯兩筆歸對方。`),
   notify(pid,caseId+':opened',`你已對「${target.name}」使用強劫卡。你的保證金 ${fmt(amount)} Token 與對方同額款項已凍結，等待對方猜人。`),
   stmt('UPDATE robbery_actions SET applied=1 WHERE player_id=? AND id=?',...args)
  ]);
 }else{
  const c=await stmt('SELECT * FROM robbery_cases WHERE id=? AND victim_id=?',input.caseId,pid).first();if(!c)throw new InputError('找不到屬於你的強劫案件。',404);
  if(c.status!=='pending')throw new InputError('此案件已結算，每宗強劫只能猜一次。',409);
  const suspect=await stmt('SELECT id,name FROM players WHERE id=? AND is_gm=0',input.suspectId).first();if(!suspect)throw new InputError('請選擇名單中的玩家。',404);
  const correct=suspect.id===c.attacker_id,winner=correct?pid:c.attacker_id,total=2*c.amount,status=correct?'caught':'escaped';
  await db.batch([
   stmt(`INSERT INTO robbery_actions(player_id,id,payload,case_id,created_at) SELECT ?,?,?,c.id,? FROM robbery_cases c JOIN players w ON w.id=? WHERE c.id=? AND c.victim_id=? AND c.status='pending' AND w.score<=? ON CONFLICT DO NOTHING`,pid,input.id,payload,now,winner,c.id,pid,Number.MAX_SAFE_INTEGER-total),
   stmt(`UPDATE robbery_cases SET status=?,guessed_id=?,guessed_name=?,settled_at=? WHERE id=? AND status='pending' AND ${gate}`,status,suspect.id,suspect.name,now,c.id,...args),
   stmt(`UPDATE players SET score=score+?,updated_at=? WHERE id=? AND ${gate}`,total,now,winner,...args),
   notify(pid,c.id+':settled',correct?`你猜對了！強劫者是「${c.attacker_name}」。已返還 ${fmt(c.amount)} Token，並取得對方保證金 ${fmt(c.amount)} Token，共收到 ${fmt(total)} Token。`:`你猜的是「${suspect.name}」，猜錯了！強劫者的身分不公布，系統保管的 ${fmt(c.amount)} Token 已交給對方。`),
   notify(c.attacker_id,c.id+':settled',correct?`「${c.victim_name}」猜對了你的身分！你的保證金 ${fmt(c.amount)} Token 已交給對方。`:`「${c.victim_name}」猜錯了！已取得強劫款 ${fmt(c.amount)} Token，並退回你的保證金 ${fmt(c.amount)} Token，共收到 ${fmt(total)} Token。`),
   stmt('UPDATE robbery_actions SET applied=1 WHERE player_id=? AND id=?',...args)
  ]);
 }
 const saved=await stmt('SELECT payload,case_id FROM robbery_actions WHERE player_id=? AND id=? AND applied=1',...args).first();
 if(!saved)throw new InputError(rob?'卡片不足、任一方可用 Token 不足，或狀態已改變；未扣卡與金額。':'案件已結算或餘額狀態改變，請重新整理。',409);
 if(saved.payload!==payload)throw new InputError('請重試原本的強劫操作，不能變更同一筆交易。',409);
 return state(saved.case_id);
}

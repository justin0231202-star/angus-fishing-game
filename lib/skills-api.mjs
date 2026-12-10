import {attackHostile} from './hostile-battle.mjs';
import {resolveSkillTarget} from './skill-bindings.mjs';
import {skillById,skillRank,skillStats,SKILL_PRICES,requiredXp} from '../public/skills.mjs';
import {SPECIES,catchPoints,collectionKey,fishAllowedInRealm} from '../public/engine.mjs';

// All purchases, cooldowns and shared catches are settled in one D1 batch.
// No XP, charging, quest progress or manual-catch unlock is granted by skills.
export async function skillsApi({database,player,publicPlayer,InputError,input,position,now=Date.now()}){
 if(player.profession&&input.action!=='upgrade')throw new InputError('轉職後請使用自己的職業技能。',409);
 if(input.targetUid||(input.skill==='harpoon'&&input.action==='cast'))return attackHostile({database,player,publicPlayer,InputError,input,now});
 const skill=skillById(input.skill),action=input.action,id=input.id;
 if(!skill||!['upgrade','cast','pulse'].includes(action)||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw new InputError('技能操作不正確。');
 const response=async()=>{
  const event=await database.prepare('SELECT * FROM skill_events WHERE player_id=? AND id=?').bind(player.id,id).first();
  if(!event)return null;
  if(event.skill!==skill.id||event.action!==action)throw new InputError('這次操作編號已用於其他技能。',409);
  const fresh=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first();
  const context=JSON.parse(event.context||'{}');
  if(skill.id==='helper'&&context.targetId&&((action==='cast'&&input.targetId!==context.targetId)||(action==='pulse'&&input.runId!==context.runId)))throw new InputError('這次操作編號已用於其他奴役目標。',409);
  return {player:publicPlayer(fresh),skill:skill.id,action,rank:event.rank,points:event.points,results:JSON.parse(event.results),context,now};
 };
 const prior=await response();if(prior)return prior;
 const me=publicPlayer(player),rank=skillRank(me,skill.id),path='$."'+skill.id+'"';
 const gate='EXISTS(SELECT 1 FROM skill_events WHERE player_id=? AND id=? AND applied=0)';
 const rankSql="MAX(1,COALESCE(json_extract(skill_ranks,?),1))";
 const statements=[];
 if(action==='upgrade'){
  if(!rank)throw new InputError(`角色 Lv.${skill.levels[0]} 自動學會這個技能。`,409);
  if(rank>=5)throw new InputError('技能已經滿級。',409);
  if(input.rank!==rank+1)throw new InputError('技能等級已更新，請重新選擇。',409);
  const price=SKILL_PRICES[rank],xp=requiredXp(skill.levels[rank]);
  statements.push(database.prepare(`INSERT INTO skill_events(player_id,id,skill,action,rank,points,created_at)
   SELECT id,?,?,?,?,-?,? FROM players WHERE id=? AND fishing_xp>=? AND score>=? AND ${rankSql}=? ON CONFLICT DO NOTHING`)
   .bind(id,skill.id,action,rank+1,price,now,player.id,xp,price,path,rank));
  statements.push(database.prepare(`UPDATE players SET score=score-?,skill_ranks=json_set(skill_ranks,?,?),updated_at=? WHERE id=? AND ${gate}`).bind(price,path,rank+1,now,player.id,player.id,id));
 }else{
  if(!rank||skill.passive)throw new InputError('技能尚未解鎖，或屬於自動生效的被動技能。',409);
  if(await database.prepare("SELECT 1 FROM arcade_rounds WHERE player_id=? AND status='active'").bind(player.id).first())throw new InputError('請回到釣場後再施放技能。',409);
  const v=skillStats(skill.id,rank),helper=me.skillHelper||{},pulse=action==='pulse';
  if(pulse&&(skill.id!=='helper'||input.runId!==helper.id||helper.realm!==player.realm||now>=helper.until||now<helper.started+5000))throw new InputError('奴役已結束，或還沒到下次代釣時間。',409);
  const due=pulse?Math.min(3,Math.floor((now-helper.started)/5000)-(helper.ticks||0)):0;
  if(pulse&&due<1)throw new InputError('奴役目標正在收線中。',409);
  const presence=await database.prepare('SELECT x,updated_at FROM room_presence WHERE player_id=? AND realm=?').bind(player.id,player.realm).first();
  if(!presence||presence.updated_at<now-15000)throw new InputError('釣場同步中，請稍後再施放。',409);
  const realm=player.realm;let target=null,ended=false;
  if(skill.id==='helper'){
   if(pulse){
    const binding=await database.prepare('SELECT * FROM skill_bindings WHERE caster_id=? AND cast_id=?').bind(player.id,helper.id).first();
    if(binding?.until>now&&binding.realm===realm)target=await resolveSkillTarget(database,(binding.target_kind==='bot'?'bot:':'')+binding.target_id,realm,now);
    ended=!target;
   }else{
    target=await resolveSkillTarget(database,input.targetId,realm,now);
    if(!target||target.id===player.id)throw new InputError('請選擇同場的其他線上玩家或離線機器人。',409);
    if(await database.prepare('SELECT 1 FROM skill_bindings WHERE until>? AND (target_id=? OR caster_id=?)').bind(now,target.id,player.id).first())throw new InputError('這個目標正在被奴役，或你已有奴役目標。',409);
   }
  }
  const x=target?.x??Number(presence.x),origin={x,y:.65};
  const context=skill.id==='helper'?{realm,targetId:target?.displayId||helper.targetId,targetName:target?.name||helper.targetName,runId:pulse?helper.id:id,x,ended}:{realm,x};
  const count=ended?0:pulse?due:skill.id==='helper'?1:v.count;
  const candidates=count?(await database.prepare('SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND (owner IS NULL OR lease<=?)').bind(realm,now).all()).results.map(row=>{
   const f=JSON.parse(row.data),p=position(f,now);return {...f,...p,uid:row.uid,distance:Math.hypot(p.x-origin.x,p.y-origin.y)};
  }).filter(f=>!f.hostile&&(f.kind==='fish'?fishAllowedInRealm(f.index,realm)&&(!SPECIES[f.index].king||f.expires>now):skill.id!=='helper'&&['swimmer','visitor'].includes(f.kind)&&f.expires>now)&&f.distance<=v.radius).sort((a,b)=>a.distance-b.distance).slice(0,count):[];
  // A cast into empty water does not spend its cooldown.
  if(count&&!candidates.length&&!pulse&&skill.id!=='helper')throw new InputError('範圍內沒有可捕獲的魚，移動船隻再試試。',409);
  let condition,values;
  if(pulse){condition="json_extract(skill_helper,'$.id')=? AND json_extract(skill_helper,'$.ticks')=? AND realm=?";values=[helper.id,helper.ticks||0,realm];}
  else{condition=`(is_gm=1 OR fishing_xp>=?) AND (is_gm=1 OR ${rankSql}=?) AND (COALESCE(json_extract(skill_cooldowns,'$._seconds'),0)<>5 OR COALESCE(json_extract(skill_cooldowns,?),0)<=?) AND realm=?`;values=[requiredXp(skill.levels[0]),path,rank,path,now,realm];}
  if(skill.id==='helper'&&!ended){
   // Recheck membership and the exclusive target lock inside the reward transaction.
   const targetState=target.isBot?`NOT EXISTS(SELECT 1 FROM room_presence tr WHERE tr.player_id=t.id AND tr.updated_at>=?)`:`t.realm=? AND EXISTS(SELECT 1 FROM room_presence tr WHERE tr.player_id=t.id AND tr.realm=? AND tr.updated_at>=?)`;
   condition+=` AND EXISTS(SELECT 1 FROM players t WHERE t.id=? AND t.is_gm=0 AND ${targetState})`;
   values.push(target.id,...(target.isBot?[now-15000]:[realm,realm,now-15000]));
   if(pulse){condition+=' AND EXISTS(SELECT 1 FROM skill_bindings b WHERE b.caster_id=players.id AND b.cast_id=? AND b.target_id=? AND b.until>?)';values.push(helper.id,target.id,now);}
   else{condition+=' AND NOT EXISTS(SELECT 1 FROM skill_bindings b WHERE b.until>? AND (b.target_id=? OR b.caster_id=players.id))';values.push(now,target.id);}
  }
  condition+=' AND EXISTS(SELECT 1 FROM room_presence pr WHERE pr.player_id=players.id AND pr.realm=players.realm AND pr.updated_at>=?)';values.push(now-15000);
  statements.push(database.prepare(`INSERT INTO skill_events(player_id,id,skill,action,rank,created_at,context) SELECT id,?,?,?,?,?,? FROM players WHERE id=? AND ${condition} ON CONFLICT DO NOTHING`).bind(id,skill.id,action,rank,now,JSON.stringify(context),player.id,...values));
  if(skill.id==='helper'&&!pulse){
   statements.push(database.prepare(`INSERT INTO skill_bindings(target_id,caster_id,cast_id,realm,target_kind,started,until) SELECT ?,?,?,?,?,?,? WHERE ${gate}
    ON CONFLICT(target_id) DO UPDATE SET caster_id=excluded.caster_id,cast_id=excluded.cast_id,realm=excluded.realm,target_kind=excluded.target_kind,started=excluded.started,until=excluded.until,last_event='',last_at=0,last_results='[]',last_points=0,total_points=0`)
    .bind(target.id,player.id,id,realm,target.kind,now,now+v.duration*1000,player.id,id));
  }
  if(!pulse)statements.push(database.prepare(`UPDATE players SET skill_cooldowns=json_set(CASE WHEN json_extract(skill_cooldowns,'$._seconds')=5 THEN skill_cooldowns ELSE '{}' END,?,?,'$._seconds',5) WHERE id=? AND ${gate}`).bind(path,now+v.cooldown*1000,player.id,player.id,id));
  if(skill.id==='helper'){
   const value=pulse?{...helper,ticks:(helper.ticks||0)+due,...(ended?{until:now}:{targetName:target.name,targetX:target.x})}:{id,rank,realm,started:now,until:now+v.duration*1000,ticks:0,targetId:target.displayId,targetName:target.name,targetKind:target.kind,targetX:target.x};
   statements.push(database.prepare(`UPDATE players SET skill_helper=? WHERE id=? AND ${gate}`).bind(JSON.stringify(value),player.id,player.id,id));
  }
  for(const f of candidates){
   const points=catchPoints(f),result={kind:f.kind,uid:f.uid,index:f.index,...(f.weight!==undefined?{weight:f.weight}:{}),...(f.form?{form:f.form}:{}),x:f.x,y:f.y,points};
   statements.push(database.prepare(`UPDATE room_fish SET gone=?,owner=?,client='skill',claim=?,lease=0 WHERE uid=? AND realm=? AND gone=0 AND (owner IS NULL OR lease<=?) AND ${gate}`).bind(now+7000,player.id,id,f.uid,realm,now,player.id,id));
   const owned="EXISTS(SELECT 1 FROM room_fish WHERE uid=? AND owner=? AND client='skill' AND claim=?)";
   statements.push(database.prepare(`UPDATE skill_events SET points=points+?,results=json_insert(results,'$[#]',json(?)) WHERE player_id=? AND id=? AND applied=0 AND ${owned}`).bind(points,JSON.stringify(result),player.id,id,f.uid,player.id,id));
   if(f.kind==='fish'){const a='$."'+SPECIES[f.index].id+'".count',b='$."'+SPECIES[f.index].id+'".best';
   statements.push(database.prepare(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id=? AND ${gate} AND ${owned}`).bind(a,a,b,b,f.weight,player.id,player.id,id,f.uid,player.id,id));
   }else statements.push(database.prepare(`UPDATE players SET caught=json_set(caught,?,json('true')) WHERE id=? AND ${gate} AND ${owned}`).bind('$.\"'+collectionKey(f)+'\"',player.id,player.id,id,f.uid,player.id,id));
  }
  if(skill.id==='helper'){
   statements.push(database.prepare(`UPDATE skill_bindings SET until=MIN(until,?),last_event=?,last_at=?,last_results=(SELECT results FROM skill_events WHERE player_id=? AND id=?),last_points=(SELECT points FROM skill_events WHERE player_id=? AND id=?),total_points=total_points+(SELECT points FROM skill_events WHERE player_id=? AND id=?) WHERE caster_id=? AND cast_id=? AND ${gate}`)
    .bind(ended?now:now+v.duration*1000,id,now,player.id,id,player.id,id,player.id,id,player.id,pulse?helper.id:id,player.id,id));
  }
  statements.push(database.prepare(`UPDATE players SET score=score+(SELECT points FROM skill_events WHERE player_id=? AND id=?),total=total+(SELECT COUNT(*) FROM skill_events e,json_each(e.results) j WHERE e.player_id=? AND e.id=? AND json_extract(j.value,'$.kind')='fish'),updated_at=? WHERE id=? AND ${gate}`).bind(player.id,id,player.id,id,now,player.id,player.id,id));
 }
 statements.push(database.prepare('UPDATE skill_events SET applied=1 WHERE player_id=? AND id=?').bind(player.id,id));
 await database.batch(statements);
 const result=await response();if(!result)throw new InputError(action==='upgrade'?`需角色 Lv.${skill.levels[rank]}、${(SKILL_PRICES[rank]||0).toLocaleString()} Token，且技能等級未變更。`:'技能仍在冷卻，或釣場已變更。',409);
 return result;
}

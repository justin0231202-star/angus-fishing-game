import {SPECIES,catchPoints} from '../public/engine.mjs';
import {jobSkill,jobProgress,jobRequiredXp,JOB_XP_MAX} from '../public/professions.mjs';
import {hostileState,hostileHitDamage} from '../public/hostile-rules.mjs';
import {playerMaxHp} from '../public/player-combat.mjs';
import {publicPet} from '../public/pet-rules.mjs';
import {fishPosition} from './room-world.mjs';
import {professionTransaction} from './profession-transactions.mjs';
import {pvpClosesAt,PVP_CLOSED} from '../public/pvp-hours.mjs';
import {pvpCondition,pvpDefeat,PVP_STRIKE} from './pvp.mjs';
import {allied} from './profession-interactions.mjs';
export async function professionCombat({database:db,player,input,publicPlayer,InputError,now=Date.now(),rng=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296}){
 const pid=player.id,stmt=(q,...a)=>db.prepare(q).bind(...a),basic=input.skill===PVP_STRIKE.id,s=basic?PVP_STRIKE:jobSkill(input.skill),level=jobProgress(player.job_xp).level;
 if(!s||!['cast'].includes(input.action)||!/^[a-f0-9-]{36}$/.test(input.id||'')||(!basic&&(s.profession!==player.profession||level<s.levels[0])))throw new InputError('尚未學會這個職業技能。',403);
 const prior=await stmt('SELECT * FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();if(prior){if(prior.payload!==JSON.stringify(input))throw new InputError('請重試原本的技能。',409);return {player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),context:JSON.parse(prior.result),results:[],points:0,now};}
 const presence=await stmt('SELECT * FROM room_presence WHERE player_id=? AND realm=? AND updated_at>?',pid,player.realm,now-15000).first();if(!presence)throw new InputError('請回到釣場同步後施放。',409);
 const health=await stmt('SELECT * FROM player_health WHERE player_id=?',pid).first();
 if((health?.wounds||0)>=playerMaxHp(player.fishing_xp))throw new InputError('人物已倒下。',409);
 if(await stmt("SELECT 1 FROM arcade_rounds WHERE player_id=? AND status='active' UNION ALL SELECT 1 FROM dungeon_runs WHERE player_id=? AND status='active' AND expires>?",pid,pid,now).first())throw new InputError('請先離開副本或遊戲。',409);
 const path='$.'+JSON.stringify(s.id),cool=JSON.parse(player.job_cooldowns||'{}');if((cool[s.id]||0)>now)throw new InputError('職業技能仍在冷卻。',409);
 let condition='p.profession=? AND p.job_xp>=? AND p.realm=? AND COALESCE(json_extract(p.job_cooldowns,?),0)<=? AND EXISTS(SELECT 1 FROM room_presence WHERE player_id=p.id AND realm=p.realm AND updated_at>?)',params=[player.profession||'',basic?0:jobRequiredXp(s.levels[0]),player.realm,path,now,now-15000];
 const changes=[],event={ownerId:pid,profession:true,skill:basic?'job-beggar-0':s.id,name:s.name,color:s.color,mode:s.mode,id:input.id,at:now,x:Number(presence.x),targets:[],hits:[],message:s.name,stolen:0};
 const buff=(id,kind,value,duration,data={})=>changes.push([`INSERT INTO profession_buffs(player_id,kind,source,value,expires,data) SELECT ?,?,?,?,?,? WHERE {gate} ON CONFLICT(player_id,kind) DO UPDATE SET source=excluded.source,value=excluded.value,expires=excluded.expires,data=excluded.data WHERE profession_buffs.expires<=${now} OR profession_buffs.value<=excluded.value`,id,kind,pid,value,now+duration,JSON.stringify(data)]);
 let target=null;if(s.mode!=='beg'&&input.targetId&&input.targetId!==pid){target=await stmt('SELECT p.*,r.x FROM players p JOIN room_presence r ON r.player_id=p.id AND r.realm=p.realm WHERE p.id=? AND p.realm=? AND p.is_gm=0 AND r.updated_at>?',input.targetId,player.realm,now-15000).first();if(!target)throw new InputError('目標已離開釣場。',409);condition+=' AND EXISTS(SELECT 1 FROM players t JOIN room_presence r ON r.player_id=t.id AND r.realm=t.realm WHERE t.id=? AND t.realm=p.realm AND t.is_gm=0 AND r.updated_at>? AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=t.id AND a.status=\'active\') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=t.id AND d.status=\'active\' AND d.expires>?))';params.push(target.id,now-15000,now);}
 if(basic&&!target)throw new InputError('請選擇同地圖的 PvP 對手。',409);
 const friendly=['guard','pet-heal','pet-guard','pet-power','share','group-guard'].includes(s.mode);
 if(friendly){
  target??={...player,x:Number(presence.x)};if(!await allied(db,pid,target.id,now))throw new InputError('先發出組隊邀請，對方接受後才能施放隊友技能。',409);
  event.targets=[{x:Number(target.x),y:.34}];event.targetId=target.id;
  if(s.mode==='pet-heal'){
   const p=await stmt('SELECT c.* FROM pet_slots ps JOIN pet_companions c ON c.player_id=ps.player_id AND c.id=ps.pet_id WHERE ps.player_id=? AND c.dead=0 AND c.consumed_at=0',target.id).first();if(!p)throw new InputError('目標沒有存活的出戰寵物。',409);
   const amount=Math.ceil(publicPet(p).maxHp*.4);changes.push(['UPDATE pet_companions SET wounds=MAX(0,wounds-?) WHERE player_id=? AND id=? AND dead=0 AND consumed_at=0 AND {gate}',amount,target.id,p.id]);event.message=`${s.name}：寵物恢復最多 ${amount} HP`;
  }else if(['group-guard','pet-power'].includes(s.mode)){
   const links=(await stmt('SELECT inviter,target FROM profession_links WHERE accepted=1 AND expires>? AND (inviter=? OR target=?)',now,pid,pid).all()).results,ids=new Set([pid,...links.map(l=>l.inviter===pid?l.target:l.inviter)]);
   for(const id of [...ids].slice(0,4)){const ally=await stmt('SELECT id FROM players WHERE id=? AND realm=?',id,player.realm).first();if(ally)buff(id,s.mode==='pet-power'?'pet-power':'guard',s.mode==='pet-power'?150:50,8000);}
  }else if(s.mode==='share'){if(target.id===pid)throw new InputError('請先選擇一位隊友。',409);buff(target.id,'share',40,8000,{limit:Math.floor(playerMaxHp(player.fishing_xp)*.2)});}
  else buff(target.id,s.mode==='pet-guard'?'pet-guard':'guard',50,8000);
 }else if(s.mode==='beg'){
  changes.push(
   [`INSERT INTO profession_beg_hits(recipient,actor_id,event_id,actor_name,amount,created_at)
     SELECT p.id,?,?,?,MIN(MAX(0,p.score),(random() & 2147483647) % 5001),?
     FROM room_presence r JOIN players p ON p.id=r.player_id AND p.realm=r.realm
     WHERE r.realm=? AND r.updated_at>? AND p.id<>? AND p.is_gm=0 AND {gate}`,
    pid,input.id,player.is_gm?'神祕訪客':player.name,now,player.realm,now-15000,pid],
   [`UPDATE players SET score=MAX(0,score-h.amount),updated_at=?
     FROM profession_beg_hits h WHERE players.id=h.recipient AND h.actor_id=? AND h.event_id=? AND h.amount>0 AND {gate}`,
    now,pid,input.id]
  );
  event.message='已施放「大爺賞點吧」！同地圖的其他玩家會收到各自的扣款通知。';
 }else if(['dash','evade','counter','rest'].includes(s.mode)){
  if(s.mode==='dash'){
   const x=Number(input.x);if(!Number.isFinite(x)||Math.abs(x-Number(presence.x))>.18||x<.08||x>.92)throw new InputError('位移範圍為前後 18%。',400);
   changes.push(['UPDATE room_presence SET x=? WHERE player_id=? AND realm=? AND {gate}',String(x),pid,player.realm]);event.moveX=x;buff(pid,'guard',30,1800);
  }else if(s.mode==='rest'){buff(pid,'rest',0,6000,{x:Number(presence.x),wounds:health?.wounds||0,ticks:0});}
  else buff(pid,s.mode==='counter'?'counter':'guard',s.mode==='counter'?35:60,s.mode==='counter'?3000:1800);
 }else{
  if(s.mode.startsWith('pet-')){if(!await stmt('SELECT 1 FROM pet_slots ps JOIN pet_companions c ON c.player_id=ps.player_id AND c.id=ps.pet_id WHERE ps.player_id=? AND c.dead=0 AND c.consumed_at=0',pid).first())throw new InputError('請先帶一隻存活寵物出海。',409);}
  let damage=basic?s.damage+Math.floor(playerMaxHp(player.fishing_xp)*.1):s.damage+level*4;
  if(target){
   if(s.mode!=='steal'&&!pvpClosesAt(now))throw new InputError(PVP_CLOSED,409);
   if(s.mode==='steal'&&(player.realm==='sunny'||await allied(db,pid,target.id,now)))throw new InputError('安全區與隊友之間不能偷錢。',409);
   if(Math.abs(Number(target.x)-Number(presence.x))>.3)throw new InputError('請靠近目標玩家。',409);
   event.targetId=target.id;event.targets=[{x:Number(target.x),y:.34}];if(s.mode==='board'){const x=Math.max(.08,Math.min(.92,Number(presence.x)+Math.sign(Number(target.x)-Number(presence.x))*Math.min(.16,Math.abs(Number(target.x)-Number(presence.x)))));changes.push(['UPDATE room_presence SET x=? WHERE player_id=? AND {gate}',String(x),pid]);event.moveX=x;}
   if(s.mode==='steal'){
    if(player.score<5000)throw new InputError('海盜需要 5,000 Token 作為通緝押金。',409);
    if(await stmt("SELECT 1 FROM profession_buffs WHERE (player_id=? AND kind='rob-protection' OR player_id=? AND kind='bounty') AND expires>?",target.id,pid,now).first())throw new InputError('目標受防搶保護，或你尚在通緝中。',409);
    if(target.score<=50000)throw new InputError('對方的 50,000 Token 保護金不能搶。',409);
    const day=now-now%86400000,limits=await stmt("SELECT COALESCE(SUM(CASE WHEN player_id=? THEN CAST(json_extract(result,'$.stolen') AS INTEGER) ELSE 0 END),0) AS own,COALESCE(SUM(CASE WHEN json_extract(result,'$.targetId')=? THEN CAST(json_extract(result,'$.stolen') AS INTEGER) ELSE 0 END),0) AS victim FROM profession_actions WHERE applied=1 AND created_at>=?",pid,target.id,day).first();
    const amount=Math.max(0,Math.min(2000,Math.floor(target.score*.005),target.score-50000,10000-limits.own,5000-limits.victim));if(amount<1)throw new InputError('今日搶劫或被搶額度已達上限。',409);
    const won=rng()<.3;event.stolen=won?amount:0;
    condition+=' AND p.score=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND score=? AND realm=p.realm) AND NOT EXISTS(SELECT 1 FROM profession_buffs WHERE (player_id=? AND kind=\'rob-protection\' OR player_id=p.id AND kind=\'bounty\') AND expires>?)';params.push(player.score,target.id,target.score,target.id,now);
    changes.push(['UPDATE players SET score=score-5000+? WHERE id=? AND {gate}',event.stolen,pid],['UPDATE players SET score=score-? WHERE id=? AND {gate}',event.stolen,target.id]);buff(target.id,'rob-protection',0,1800000);buff(pid,'bounty',5000,300000,{victim:target.id,stolen:event.stolen});
    event.message=won?`偷取 ${target.name} 的 ${event.stolen} Token！通緝 5 分鐘；押金 5,000 暫時保管。`:'偷竊失敗，身分暴露！5,000 押金暫時保管，5 分鐘後返還。';
   }else{
    const pvpParams=[target.id,now,now,now];
    if(!await stmt(`SELECT 1 FROM players p WHERE p.id=? AND ${pvpCondition}`,pid,...pvpParams).first()){
     throw new InputError('請雙方開啟 PvP，或先接受單挑。晴日海灣只開放已接受的單挑。',409);
    }
    condition+=' AND '+pvpCondition;params.push(...pvpParams);
    const max=playerMaxHp(target.fishing_xp),h=await stmt('SELECT * FROM player_health WHERE player_id=?',target.id).first(),b=await stmt("SELECT MAX(value) AS n FROM profession_buffs WHERE player_id=? AND kind IN ('guard','counter') AND expires>?",target.id,now).first();
    damage=Math.max(1,Math.floor(Math.min(max*.2,damage)*(1-(b?.n||0)/100)));
    const share=await stmt("SELECT b.*,p.fishing_xp FROM profession_buffs b JOIN players p ON p.id=b.source WHERE b.player_id=? AND b.kind='share' AND b.expires>?",target.id,now).first();if(share){const d=JSON.parse(share.data),redirect=Math.min(Math.floor(damage*share.value/100),d.limit||0);if(redirect>0){damage-=redirect;changes.push(['INSERT INTO player_health(player_id,wounds,revision,defeated_at) SELECT ?,0,0,0 WHERE {gate} ON CONFLICT DO NOTHING',share.source],['UPDATE player_health SET wounds=MIN(?,wounds+?),revision=revision+1 WHERE player_id=? AND {gate}',playerMaxHp(share.fishing_xp)-1,redirect,share.source],["UPDATE profession_buffs SET data=? WHERE player_id=? AND kind='share' AND {gate}",JSON.stringify({...d,limit:d.limit-redirect}),target.id]);}}
    const mark=await stmt("SELECT 1 FROM profession_buffs WHERE player_id=? AND kind='mark' AND expires>?",target.id,now).first();if(mark)damage=Math.min(Math.floor(max*.25),Math.floor(damage*1.2));
    const hp=Math.max(0,max-(h?.wounds||0));if(hp<=0)throw new InputError('目標已倒下，請重新選擇。',409);const dead=damage>=hp;event.damage=Math.min(hp,damage);event.defeated=dead;event.message=`${s.name} 命中 ${target.name}，造成 ${event.damage} 傷害${dead?'，對方返回晴日海灣':''}。`;
    changes.push(['INSERT INTO player_health(player_id,wounds,revision,defeated_at) SELECT ?,0,0,0 WHERE {gate} ON CONFLICT DO NOTHING',target.id],['UPDATE player_health SET wounds=CASE WHEN wounds+?>=? THEN 0 ELSE wounds+? END,defeated_at=CASE WHEN wounds+?>=? THEN ? ELSE defeated_at END,revision=revision+1 WHERE player_id=? AND {gate}',damage,max,damage,damage,max,now,target.id]);
    condition+=' AND COALESCE((SELECT revision FROM player_health WHERE player_id=?),0)=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND fishing_xp=?)';params.push(target.id,h?.revision||0,target.id,target.fishing_xp);
    if(dead){changes.push(["UPDATE players SET realm='sunny' WHERE id=? AND {gate}",target.id],['DELETE FROM room_presence WHERE player_id=? AND {gate}',target.id],['UPDATE room_fish SET owner=NULL,client=NULL,claim=NULL,lease=0 WHERE owner=? AND {gate}',target.id]);
     let availableScore=target.score;
     const bounty=await stmt("SELECT * FROM profession_buffs WHERE player_id=? AND kind='bounty' AND expires>?",target.id,now).first();if(bounty){const d=JSON.parse(bounty.data),refund=Math.min(d.stolen||0,target.score);availableScore-=refund;
      condition+=" AND EXISTS(SELECT 1 FROM profession_buffs WHERE player_id=? AND kind='bounty' AND expires=? AND data=?)";params.push(target.id,bounty.expires,bounty.data);changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',refund,target.id],['UPDATE players SET score=score+? WHERE id=? AND {gate}',bounty.value+refund,d.victim],["DELETE FROM profession_buffs WHERE player_id=? AND kind='bounty' AND {gate}",target.id]);event.message+=' 被害者已領回海盜押金與可追回贓款。';}
     const defeat=pvpDefeat(player,target,input.id,now,availableScore);
     changes.push(...defeat.changes);condition+=defeat.condition;params.push(...defeat.params);
     event.message+=` 獲得 ${defeat.loot}。`;
    }
    if(s.mode==='slow'&&!await stmt("SELECT 1 FROM profession_buffs WHERE player_id=? AND kind='control-immunity' AND expires>?",target.id,now).first()){buff(target.id,'slow',50,1200,{x:Number(target.x)});buff(target.id,'control-immunity',0,6200);}
    if(s.mode==='mark')buff(target.id,'mark',15,8000);
    const counter=await stmt("SELECT * FROM profession_buffs WHERE player_id=? AND kind='counter' AND expires>?",target.id,now).first();if(counter){changes.push(['INSERT INTO player_health(player_id,wounds,revision,defeated_at) SELECT ?,0,0,0 WHERE {gate} ON CONFLICT DO NOTHING',pid],['UPDATE player_health SET wounds=MIN(?,wounds+?),revision=revision+1 WHERE player_id=? AND {gate}',playerMaxHp(player.fishing_xp)-1,Math.floor(damage*.5),pid],["DELETE FROM profession_buffs WHERE player_id=? AND kind='counter' AND {gate}",target.id]);}
   }
  }else{
   const rows=(await stmt("SELECT * FROM room_fish WHERE realm=? AND gone=0 AND json_extract(data,'$.hostile')=1",player.realm).all()).results;
   let foes=rows.map(row=>({row,f:hostileState(JSON.parse(row.data))})).filter(({f})=>f.hp>0&&(f.summoned||!f.expires||f.expires>now));
   const selected=foes.find(a=>a.row.uid===input.targetUid);if(!selected)throw new InputError('先點選一隻狂暴怪物。',409);
   const center=fishPosition(selected.f,now);foes.sort((a,b)=>Number(b===selected)-Number(a===selected));foes=foes.filter(a=>Math.hypot(fishPosition(a.f,now).x-center.x,fishPosition(a.f,now).y-center.y)<.5).slice(0,s.count);
   let earned=0,rewards=0;for(const {row,f} of foes){const hit=hostileHitDamage(f,Math.floor(damage*(f.jobMarkedUntil>now?1.15:1)/(foes.length>1?1.4:1))),next={...f,hp:f.hp-hit},killed=next.hp<=0,point=fishPosition(f,now);if(s.mode==='slow')next.jobSlowUntil=now+1200;if(s.mode==='mark')next.jobMarkedUntil=now+8000;
    condition+=' AND EXISTS(SELECT 1 FROM room_fish WHERE uid=? AND realm=p.realm AND data=? AND gone=0)';params.push(row.uid,row.data);
    changes.push(['UPDATE room_fish SET data=?,gone=CASE WHEN ? THEN ? ELSE 0 END,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND {gate}',JSON.stringify(next),Number(killed),now+8000,row.uid]);
    event.hits.push({uid:row.uid,...point,damage:hit,hp:next.hp,maxHp:f.maxHp,killed});event.targets.push(point);if(killed){rewards+=Math.max(0,Math.min(5000,catchPoints(f)));if(!f.summoned)earned+=1000;}
   }
   if(rewards)changes.push(['UPDATE players SET score=score+? WHERE id=? AND {gate}',rewards,pid]);event.points=rewards;
   if(earned)changes.push(['UPDATE players SET job_xp=MIN(?,job_xp+?) WHERE id=? AND {gate}',JOB_XP_MAX,earned,pid]);event.message=`${s.name} 命中，造成 ${event.hits.map(h=>h.damage).join('／')} 傷害${earned?`，職業經驗 +${earned}`:''}${rewards?`，Token +${rewards}`:''}。`;
  }
  if(s.mode==='guard-attack')buff(pid,'guard',30,3000);
 }
 changes.push(['UPDATE players SET job_cooldowns=json_set(job_cooldowns,?,?) WHERE id=? AND {gate}',path,now+s.cooldown*1000,pid]);
 if(!player.is_gm)changes.push(["INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,'profession',?,?,1 WHERE {gate} ON CONFLICT DO NOTHING",pid+':job:'+input.id,player.realm,pid,player.name,JSON.stringify(event),now]);
 const saved=await professionTransaction({database:db,player,input,InputError,condition,params,changes,result:event,now});
 return {player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),context:saved,results:[],points:0,now};
}

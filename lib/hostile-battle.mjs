import {hostileState,hostileHitDamage,characterHostileDamage} from '../public/hostile-rules.mjs';
import {SPECIES,catchPoints} from '../public/engine.mjs';
import {fishPosition} from './room-world.mjs';
import {petPose} from '../public/pet-position.mjs';
import {petLoyalty,petLevelSql,publicPet,petStats,petDefinition,PET_INTERVAL,petRequiredXp} from '../public/pet-rules.mjs';
import {skillRank,skillStats,requiredXp,skillById} from '../public/skills.mjs';
import {fishingLevel} from '../public/catalog.mjs';

export async function attackHostile({database:db,player,input,publicPlayer,InputError,now=Date.now(),pet=null,presence=null,rng=Math.random}){
 const isPet=!!pet,pid=player.id,skill=input.skill,table=isPet?'pet_events':'skill_events';
 if(!isPet&&(!['harpoon','blast','chain','ultimate'].includes(skill)||input.action!=='cast'||!/^[-a-f0-9]{36}$/.test(input.id||'')))throw new InputError('狂暴生物只能用魚叉、爆破魚鉤、連鎖雷擊或深海大絕攻擊。',400);
 const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
 const read=()=>stmt(`SELECT * FROM ${table} WHERE player_id=? AND id=? AND applied=1`,pid,input.id).first();
 const respond=async(saved)=>{if(isPet)return saved;const context=JSON.parse(saved.context);if(saved.skill!==skill||context.targetUid!==input.targetUid)throw new InputError('請重試原本的狂暴目標與技能。',409);return {player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),skill,action:'cast',rank:saved.rank,points:saved.points,results:[],context,now};};
 const previous=await read();if(previous)return respond(previous);
 if(player.realm==='sunny'){if(isPet)return null;throw new InputError('晴日海灣是安全區。',409);}
 presence??=await stmt('SELECT * FROM room_presence WHERE player_id=? AND realm=? AND updated_at>?',pid,player.realm,now-15000).first();
 if(!presence){if(isPet)return null;throw new InputError('請先回到釣場同步。',409);}
 const rank=isPet?0:skillRank(publicPlayer(player),skill);
 if(!isPet&&!rank)throw new InputError('人物尚未解鎖這個技能。',409);
 const attacker=isPet?publicPet(pet):null,origin=isPet?petPose({...attacker,boatX:Number(presence.x)},now):{x:Number(presence.x),y:.35};
 const all=(await stmt("SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND json_extract(data,'$.hostile')=1",player.realm).all()).results.map(row=>({row,f:hostileState({...JSON.parse(row.data),uid:row.uid}),pose:fishPosition(JSON.parse(row.data),now)})).filter(a=>a.f.hp>0&&(a.f.summoned||!a.f.expires||a.f.expires>now));
 let selected;
 if(isPet)selected=all.filter(a=>Math.hypot(a.pose.x-origin.x,a.pose.y-origin.y)<=.32).sort((a,b)=>Math.hypot(a.pose.x-origin.x,a.pose.y-origin.y)-Math.hypot(b.pose.x-origin.x,b.pose.y-origin.y))[0];
 else selected=all.find(a=>a.f.uid===input.targetUid&&Math.hypot(a.pose.x-origin.x,a.pose.y-origin.y)<=.8);
 if(!selected){if(isPet)return null;throw new InputError('狂暴目標已離開、被擊敗或距離太遠。',409);}
 const special=isPet?rng()<petStats(attacker.target,attacker.xp,attacker.stage).proc:false;
 const targets=!isPet&&skill!=='harpoon'?all.filter(a=>Math.hypot(a.pose.x-selected.pose.x,a.pose.y-selected.pose.y)<=skillStats(skill,rank).radius).sort((a,b)=>Number(b===selected)-Number(a===selected)||Math.hypot(a.pose.x-selected.pose.x,a.pose.y-selected.pose.y)-Math.hypot(b.pose.x-selected.pose.x,b.pose.y-selected.pose.y)).slice(0,skillStats(skill,rank).count):[selected];
 const baseDamage=isPet?Math.round((22+attacker.level*2+attacker.stage*9)*(special?1.65:1)):characterHostileDamage(skill,fishingLevel(player.fishing_xp||0).level,rank);
 const powerBuff=isPet?await stmt("SELECT value FROM profession_buffs WHERE player_id=? AND kind='pet-power' AND expires>?",pid,now).first():null;
 const hits=targets.map(({f,pose})=>{const damage=hostileHitDamage(f,baseDamage*(powerBuff?.value||100)/100);return {uid:f.uid,index:f.index,...pose,damage,hp:f.hp-damage,maxHp:f.maxHp,killed:damage>=f.hp};});
 const points=hits.reduce((n,h)=>n+(h.killed?Math.max(0,Math.min(5000,Math.floor(catchPoints(targets.find(t=>t.f.uid===h.uid).f)*.3))):0),0);
 const event={id:input.id,at:now,realm:player.realm,x:origin.x,origin,hostile:true,targetUid:selected.f.uid,hits,pet:attacker,skill:isPet?(special?petDefinition(attacker.target).skill:'普通攻擊'):skill,special,ownerId:pid,ownerName:player.name};
 const gate=`EXISTS(SELECT 1 FROM ${table} WHERE player_id=? AND id=? AND applied=0)`,g=[pid,input.id];
 const locks=targets.map(()=>"EXISTS(SELECT 1 FROM room_fish WHERE realm=? AND uid=? AND data=? AND gone=0)").join(' AND '),lockArgs=targets.flatMap(a=>[player.realm,a.f.uid,a.row.data]);
 const available=`p.id=? AND p.realm=? AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.realm=p.realm AND r.client=? AND r.x=? AND r.updated_at>?) AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?) AND ${locks}`;
 const vals=[pid,player.realm,presence.client,presence.x,now-15000,now,...lockArgs];let statements=[];
 if(isPet){
  statements.push(stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at) SELECT p.id,?,?,'attack',?,? FROM players p JOIN pet_slots s ON s.player_id=p.id JOIN pet_companions c ON c.player_id=p.id AND c.id=s.pet_id WHERE ${available} AND s.pet_id=? AND s.last_attack<=? AND c.xp=? AND c.stage=? AND c.dead=0 AND c.consumed_at=0 ON CONFLICT DO NOTHING`,input.id,pet.id,JSON.stringify({...event,xp:12,points}),now,...vals,pet.id,now-PET_INTERVAL,pet.xp,pet.stage));
  statements.push(stmt(`UPDATE pet_slots SET last_attack=? WHERE player_id=? AND ${gate}`,now,pid,...g));
  statements.push(stmt(`UPDATE pet_companions SET xp=MIN(?,xp+12),loyalty=MIN(100,COALESCE(loyalty,?)+2*((${petLevelSql("xp+12")})-?)) WHERE player_id=? AND id=? AND ${gate}`,petRequiredXp(100),petLoyalty(pet),publicPet(pet).level,pid,pet.id,...g));
 }else{
  const path='$."'+skill+'"',definition=skillById(skill);
  statements.push(stmt(`INSERT INTO skill_events(player_id,id,skill,action,rank,points,created_at,context) SELECT p.id,?,?,'cast',?,?,?,? FROM players p WHERE ${available} AND (p.is_gm=1 OR (p.fishing_xp>=? AND MAX(1,COALESCE(json_extract(p.skill_ranks,?),1))=?)) AND (COALESCE(json_extract(p.skill_cooldowns,'$._seconds'),0)<>5 OR COALESCE(json_extract(p.skill_cooldowns,?),0)<=?) ON CONFLICT DO NOTHING`,input.id,skill,rank,points,now,JSON.stringify(event),...vals,requiredXp(definition.levels[0]),path,rank,path,now));
  statements.push(stmt(`UPDATE players SET skill_cooldowns=json_set(CASE WHEN json_extract(skill_cooldowns,'$._seconds')=5 THEN skill_cooldowns ELSE '{}' END,?,?,'$._seconds',5) WHERE id=? AND ${gate}`,path,now+5000,pid,...g));
 }
 for(let i=0;i<targets.length;i++){
  const {f}=targets[i],hit=hits[i],data=JSON.stringify({...f,hp:hit.hp,expires:f.summoned?undefined:Math.min(f.born+300000,Math.max(f.expires||0,now+45000))});
  statements.push(stmt(`UPDATE room_fish SET data=?,gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND realm=? AND ${gate}`,data,hit.killed?now+7000:0,f.uid,player.realm,...g));
 }
 statements.push(stmt(`UPDATE players SET score=score+CASE WHEN is_gm=1 THEN 0 ELSE ? END,updated_at=? WHERE id=? AND ${gate}`,points,now,pid,...g));
 statements.push(stmt(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,'hostile-hit',?,?,1 WHERE ${gate} AND NOT EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=1)`,pid+':hostile:'+input.id,player.realm,pid,player.name,JSON.stringify(event),now,...g,pid));
 statements.push(stmt(`UPDATE ${table} SET applied=1 WHERE player_id=? AND id=? AND ${gate}`,pid,input.id,...g));
 await db.batch(statements);const saved=await read();if(!saved)throw new InputError('目標戰況或技能冷卻已改變，請重新瞄準。',409);return respond(saved);
}

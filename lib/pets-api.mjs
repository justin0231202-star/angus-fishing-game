import {fusePets} from './pet-fusion.mjs';
import {removePet} from './pet-release.mjs';
import {attackHostile} from './hostile-battle.mjs';
import {changePetState,attackNearbyPet} from './pet-battle.mjs';
import {petLoyalty,petLevelSql,petDefinition,publicPet,petStats,petRequiredXp,PET_INTERVAL,evolutionRequirement} from '../public/pet-rules.mjs';
import {SPECIES,catchPoints,fishAllowedInRealm} from '../public/engine.mjs';
import {fishPosition} from './room-world.mjs';
const uuid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;

// Materialize old aquarium specimens in small resumable batches. Historical
// fishing catches never become pets; only actually captured specimens qualify.
export async function ensurePetCollection(database,pid){
 const captures=(await database.prepare('SELECT * FROM aquarium_captures WHERE player_id=?').bind(pid).all()).results;
 const existing=(await database.prepare('SELECT target_key,ordinal,consumed_at FROM pet_companions WHERE player_id=?').bind(pid).all()).results;
 const have=new Set(existing.map(r=>r.target_key+':'+r.ordinal));const statements=[];let remaining=0;
 for(const row of captures){if(!petDefinition(JSON.parse(row.target)))continue;
  remaining+=Math.max(0,row.count-existing.filter(p=>p.target_key===row.target_key&&!p.consumed_at).length);
  for(let i=1;i<=row.count+existing.filter(p=>p.target_key===row.target_key&&p.consumed_at).length&&statements.length<80;i++){if(have.has(row.target_key+':'+i))continue;
   statements.push(database.prepare('INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(pid,'legacy:'+row.target_key+':'+i,row.target_key,row.target,i,row.first_at));
  }
 }
 if(statements.length)await database.batch(statements);
 return Math.max(0,remaining-statements.length);
}
export async function readPets(database,pid){
 const rows=(await database.prepare('SELECT * FROM pet_companions WHERE player_id=? AND consumed_at=0 ORDER BY created_at DESC,id').bind(pid).all()).results;
 const slot=await database.prepare('SELECT * FROM pet_slots WHERE player_id=?').bind(pid).first();
 const history=(await database.prepare('SELECT target_key,MAX(stage) AS stage FROM pet_companions WHERE player_id=? GROUP BY target_key').bind(pid).all()).results;
 return {unlocks:Object.fromEntries(history.map(r=>[r.target_key,Math.max(0,Math.min(3,r.stage))])),pets:rows.map(publicPet).filter(Boolean),equipped:slot?.pet_id||null,nextAttack:(slot?.last_attack||0)+PET_INTERVAL};
}
export async function roomPets(database,realm,viewer,now){
 const rows=(await database.prepare(`SELECT c.*,p.name AS owner_name,p.id AS owner_id,r.x FROM pet_slots s JOIN pet_companions c ON c.player_id=s.player_id AND c.id=s.pet_id AND c.dead=0 AND c.consumed_at=0 JOIN players p ON p.id=s.player_id JOIN room_presence r ON r.player_id=p.id WHERE r.realm=? AND p.realm=r.realm AND r.updated_at>? AND (p.is_gm=0 OR p.id=?) LIMIT 100`).bind(realm,now-15000,viewer).all()).results;
 return rows.map(r=>({...publicPet(r),ownerId:r.owner_id,ownerName:r.owner_name,boatX:Number(r.x),realm}));
}
export async function petsApi({database,player,publicPlayer,InputError,input=null,now=Date.now(),rng=secureRandom}){
 if(input?.action==='duel-off')throw new InputError('出戰寵物固定參與對戰。',409);
 const pid=player.id,stmt=(sql,...args)=>database.prepare(sql).bind(...args);
 const reply=async event=>({player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),...await readPets(database,pid),event:event?JSON.parse(event.result):null});
 if(!input){const remaining=await ensurePetCollection(database,pid);return {...await reply(),remaining};}
 if(input.action==='fuse'){if(!uuid(input.id))throw new InputError('合成操作不正確。',400);return reply(await fusePets({database,player,input,now,rng,InputError}));}
 if(!uuid(input.id)||!['release','delete','equip','recall','attack','evolve','feed-candy','duel-on','duel-off','revive','zombify'].includes(input.action))throw new InputError('寵物操作不正確。',400);
 const prev=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
 if(prev){if(input.action==='feed-candy'&&(JSON.parse(prev.result).quantity??1)!==(input.quantity??1))throw new InputError('請重試原本的軟糖數量。',409);if(input.action==='evolve'){if(!Array.isArray(input.materialIds))throw new InputError('請重試原本的養分選擇。',409);const saved=JSON.parse(prev.result);if(saved.stage!==input.stage||JSON.stringify(saved.materialIds)!==JSON.stringify([...(input.materialIds||[])].sort()))throw new InputError('請重試原本的進化與養分選擇。',409);}
 if(prev.action!==input.action||prev.pet_id!==(input.petId||''))throw new InputError('請重試原本的寵物操作。',409);return reply(prev);}
 const pet=input.action==='recall'?null:await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0',pid,typeof input.petId==='string'?input.petId:'').first();
 if(pet?.company_job)throw new InputError('寵物正在公司任職，請先解除派任。',409);
 if(input.action!=='recall'&&!pet)throw new InputError('請從自己的水族箱選擇寵物。',404);
 const gate='EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND applied=0)',args=[pid,input.id];
 if(['release','delete'].includes(input.action))return reply(await removePet({database,player,pet,input,now,InputError}));
 if(['revive','zombify','duel-on','duel-off'].includes(input.action))return reply(await changePetState({database,stmt,player,pet,input,now,InputError}));
 if(pet?.dead)throw new InputError('寵物已陣亡，請先復活。',409);
 if(input.action==='feed-candy'){
  const {level,into}=publicPet(pet);
  const quantity=input.quantity??1;
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>100-level)throw new InputError('數量超過可升級等級。',409);
  if(level>=100)throw new InputError('這隻寵物已滿等。',409);
  const xp=Math.min(petRequiredXp(100),petRequiredXp(level+quantity)+into);
  await database.batch([
   stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at)
    SELECT p.id,?,c.id,'feed-candy',?,? FROM players p JOIN pet_companions c ON c.player_id=p.id
    WHERE p.id=? AND c.id=? AND c.xp=? AND c.dead=0 AND c.consumed_at=0 AND (p.pet_candy>=? OR p.is_gm=1) ON CONFLICT DO NOTHING`,
    input.id,JSON.stringify({level:level+quantity,quantity}),now,pid,pet.id,pet.xp,quantity),
   stmt(`UPDATE players SET pet_candy=pet_candy-? WHERE id=? AND is_gm=0 AND ${gate}`,quantity,pid,...args),
   stmt(`UPDATE pet_companions SET xp=?,loyalty=MIN(100,COALESCE(loyalty,?)+?) WHERE player_id=? AND id=? AND ${gate}`,xp,petLoyalty(pet),quantity*2,pid,pet.id,...args),
   stmt("UPDATE pet_events SET applied=1 WHERE player_id=? AND id=? AND pet_id=? AND action='feed-candy' AND applied=0",...args,pet.id)
  ]);
  const saved=await stmt("SELECT * FROM pet_events WHERE player_id=? AND id=? AND pet_id=? AND action='feed-candy' AND applied=1",...args,pet.id).first();
  if(!saved)throw new InputError('軟糖不足或寵物狀態已更新，請重新整理。',409);
  return reply(saved);
 }
 if(input.action==='evolve')return evolvePet({database,player,input,pet,reply,InputError,now});
 if(input.action!=='attack'){
  await database.batch([
   stmt('INSERT INTO pet_events(player_id,id,pet_id,action,created_at) SELECT ?,?,?,?,? WHERE ? IS NULL OR EXISTS(SELECT 1 FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0 AND dead=0) ON CONFLICT DO NOTHING',pid,input.id,pet?.id||'',input.action,now,pet?.id||null,pid,pet?.id||''),
   stmt(`INSERT INTO pet_slots(player_id,pet_id,last_attack) SELECT ?,?,? WHERE ${gate} ON CONFLICT(player_id) DO UPDATE SET pet_id=excluded.pet_id,last_attack=MAX(pet_slots.last_attack,excluded.last_attack)`,pid,pet?.id||null,now,...args),
   stmt(`UPDATE pet_events SET applied=1 WHERE player_id=? AND id=?`,...args)
  ]);return reply(await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=?',...args).first());
 }
 if(!uuid(input.client))throw new InputError('請回到釣場同步寵物。',400);
 const presence=await stmt('SELECT * FROM room_presence WHERE player_id=? AND realm=? AND client=? AND updated_at>?',pid,player.realm,input.client,now-15000).first();
 const slot=await stmt('SELECT * FROM pet_slots WHERE player_id=?',pid).first();
 if(!presence||slot?.pet_id!==pet.id||slot.last_attack>now-PET_INTERVAL)throw new InputError('寵物正在準備下一次攻擊。',409);
 const hostileBattle=await attackHostile({database,player,input,publicPlayer,InputError,now,pet,presence,rng});if(hostileBattle)return reply(hostileBattle);
 const battle=await attackNearbyPet({database,stmt,player,pet,presence,input,now,rng,InputError});
 if(battle)return reply(battle);
 const def=petDefinition(JSON.parse(pet.target)),stats=petStats(JSON.parse(pet.target),pet.xp,pet.stage),skill=rng()<stats.proc,origin={x:Number(presence.x),y:.62};
 const candidates=(await stmt('SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND (owner IS NULL OR lease<=?)',player.realm,now).all()).results.map(r=>({...JSON.parse(r.data),uid:r.uid,raw:r.data,...fishPosition(JSON.parse(r.data),now)})).filter(f=>!f.hostile&&f.kind==='fish'&&fishAllowedInRealm(f.index,player.realm)&&(!f.expires||f.expires>now)).sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y));
 const first=candidates[0];if(!first)throw new InputError('寵物正在尋找目標。',409);
 const targets=candidates.filter(f=>Math.hypot(f.x-first.x,f.y-first.y)<=stats.radius).slice(0,skill?stats.count:1);
 const hits=targets.filter(f=>rng()<Math.min(.9,stats.chance*(skill?stats.power*1.7:1)/(SPECIES[f.index].king?2.2:1)));
 const context={id:input.id,pet:publicPet(pet),skill:skill?def.skill:'普通攻擊',mode:skill?def.mode:'dash',special:skill,origin,targets:targets.map(({raw,...f})=>f),collected:[],points:0,xp:12,at:now};
 const statements=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at) SELECT p.id,?,?,?,?,? FROM players p JOIN pet_slots s ON s.player_id=p.id JOIN pet_companions c ON c.player_id=p.id AND c.id=s.pet_id WHERE p.id=? AND p.realm=? AND s.pet_id=? AND s.last_attack<=? AND c.xp=? AND c.stage=? AND c.dead=0 AND c.consumed_at=0 AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.realm=p.realm AND r.client=? AND r.updated_at>?) AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?) ON CONFLICT DO NOTHING`,input.id,pet.id,'attack',JSON.stringify(context),now,pid,player.realm,pet.id,now-PET_INTERVAL,pet.xp,pet.stage,input.client,now-15000,now),
 stmt(`UPDATE pet_slots SET last_attack=? WHERE player_id=? AND ${gate}`,now,pid,...args)];
 for(const f of hits){const points=Math.max(0,Math.min(5000,Math.floor(catchPoints(f)*.3))),{raw,...target}=f;
  statements.push(stmt(`INSERT INTO pet_hits(player_id,event_id,uid,target,points) SELECT ?,?,?,?,? FROM room_fish WHERE uid=? AND realm=? AND data=? AND gone=0 AND (owner IS NULL OR lease<=?) AND ${gate} ON CONFLICT DO NOTHING`,pid,input.id,f.uid,JSON.stringify(target),points,f.uid,player.realm,raw,now,...args));
  statements.push(stmt(`UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND EXISTS(SELECT 1 FROM pet_hits WHERE player_id=? AND event_id=? AND uid=?) AND ${gate}`,now+7000,f.uid,pid,input.id,f.uid,...args));
 }
 const count='(SELECT COUNT(*) FROM pet_hits WHERE player_id=? AND event_id=?)',points='COALESCE((SELECT SUM(points) FROM pet_hits WHERE player_id=? AND event_id=?),0)';
 statements.push(stmt(`UPDATE pet_events SET result=json_set(result,'$.collected',json((SELECT json_group_array(json(target)) FROM pet_hits WHERE player_id=? AND event_id=?)),'$.points',${points},'$.xp',12+12*${count}) WHERE player_id=? AND id=? AND applied=0`,...args,...args,...args,...args));
 statements.push(stmt(`UPDATE pet_companions SET xp=MIN(?,xp+12+12*${count}) WHERE player_id=? AND id=? AND ${gate}`,petRequiredXp(100),...args,pid,pet.id,...args));
 statements.push(stmt(`UPDATE pet_companions SET loyalty=MIN(100,COALESCE(loyalty,?)+2*((${petLevelSql()})-?)) WHERE player_id=? AND id=? AND ${gate}`,petLoyalty(pet),publicPet(pet).level,pid,pet.id,...args));
 statements.push(stmt(`UPDATE players SET score=score+CASE WHEN is_gm=1 THEN 0 ELSE ${points} END,updated_at=? WHERE id=? AND ${gate}`,...args,now,pid,...args));
 statements.push(stmt(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,?,result,?,1 FROM pet_events WHERE player_id=? AND id=? AND applied=0 AND NOT EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=1) ON CONFLICT DO NOTHING`,pid+':pet:'+input.id,player.realm,pid,player.name,'pet',now,...args,pid));
 statements.push(stmt('UPDATE pet_events SET applied=1 WHERE player_id=? AND id=?',...args));
 await database.batch(statements);
 const event=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1',...args).first();if(!event)throw new InputError('釣場狀態已更新，寵物會稍後再試。',409);
 return reply(event);
}

async function evolvePet({database,player,input,pet,reply,InputError,now}){
 const pid=player.id,stmt=(sql,...args)=>database.prepare(sql).bind(...args),requirement=evolutionRequirement(pet),ids=input.materialIds;
 if(!requirement||input.stage!==requirement.stage||pet.xp<petRequiredXp(requirement.level))throw new InputError(requirement?`進化需要 Lv.${requirement.level}，且必須逐階進化。`:'這位寵物已達神話階段。',409);
 if(!Array.isArray(ids)||ids.length!==requirement.count||new Set(ids).size!==ids.length||ids.some(v=>typeof v!=='string'||v.length>160||v===pet.id))throw new InputError(`請選擇 ${requirement.count} 隻同名寵物作為養分。`,400);
 const placeholders=ids.map(()=>'?').join(','),gate='EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND applied=0)',args=[pid,input.id];
 const result={evolved:true,petId:pet.id,stage:requirement.stage,materialIds:[...ids].sort(),consumed:requirement.count};
 await database.batch([
  stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at)
   SELECT c.player_id,?,c.id,'evolve',?,? FROM pet_companions c WHERE c.player_id=? AND c.id=? AND c.dead=0 AND c.consumed_at=0 AND c.stage=? AND c.xp>=?
   AND (SELECT COUNT(*) FROM pet_companions m WHERE m.player_id=c.player_id AND m.id IN (${placeholders}) AND m.target_key=c.target_key AND m.dead=0 AND m.consumed_at=0 AND m.company_job='' AND m.id<>c.id AND NOT EXISTS(SELECT 1 FROM pet_slots s WHERE s.player_id=m.player_id AND s.pet_id=m.id))=?
   AND EXISTS(SELECT 1 FROM aquarium_captures a WHERE a.player_id=c.player_id AND a.target_key=c.target_key AND a.count>=?) ON CONFLICT DO NOTHING`,input.id,JSON.stringify(result),now,pid,pet.id,pet.stage,petRequiredXp(requirement.level),...ids,requirement.count,requirement.count+1),
  stmt(`UPDATE pet_companions SET consumed_at=?,consumed_by=? WHERE player_id=? AND id IN (${placeholders}) AND ${gate}`,now,input.id,pid,...ids,...args),
  stmt(`UPDATE aquarium_captures SET count=count-? WHERE player_id=? AND target_key=? AND ${gate}`,requirement.count,pid,pet.target_key,...args),
  stmt(`UPDATE pet_companions SET stage=? WHERE player_id=? AND id=? AND ${gate}`,requirement.stage,pid,pet.id,...args),
  stmt('UPDATE pet_events SET applied=1 WHERE player_id=? AND id=?',...args)
 ]);
 const event=await stmt("SELECT * FROM pet_events WHERE player_id=? AND id=? AND action='evolve' AND applied=1",...args).first();
 if(!event)throw new InputError('養分不足、已被消耗，或有材料正在出戰；本次沒有消耗寵物。',409);
 return reply(event);
}

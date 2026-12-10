import {FUSION_CHANCE,FUSION_LEVEL,fusionRecipeForKeys} from '../public/fusion-data.mjs';
import {SPECIES} from '../public/engine.mjs';
import {petRequiredXp,publicPet} from '../public/pet-rules.mjs';

export async function fusePets({database,player,input,now,rng,InputError}){
 const pid=player.id,stmt=(q,...v)=>database.prepare(q).bind(...v);
 if(!Array.isArray(input.materialIds)||input.materialIds.length!==2||new Set(input.materialIds).size!==2||input.materialIds.some(v=>typeof v!=='string'||v.length>160))throw new InputError('請選擇兩隻不同的寵物。',400);
 const ids=[...input.materialIds].sort();
 const check=event=>{if(event.action!=='fuse'||JSON.stringify(JSON.parse(event.result).materialIds)!==JSON.stringify(ids))throw new InputError('請重試原本的合成材料。',409);return event;};
 const previous=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();if(previous)return check(previous);
 const rows=(await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id IN (?,?) AND consumed_at=0 ORDER BY id',pid,...ids).all()).results;
 if(rows.length!==2||rows.some(p=>p.company_job||p.dead||p.xp<petRequiredXp(FUSION_LEVEL)))throw new InputError('合成需要自己持有的兩隻存活 Lv.20 以上寵物。',409);
 rows.sort((a,b)=>input.materialIds.indexOf(a.id)-input.materialIds.indexOf(b.id));
 const recipe=fusionRecipeForKeys(rows.map(p=>p.target_key));
 const level=Math.floor(rows.reduce((sum,p)=>sum+publicPet(p).level,0)/2),success=rng()<FUSION_CHANCE;
 const parents=rows.map(p=>JSON.parse(p.target)),base={...parents[0]};delete base.hybrid;
 const target=recipe?{kind:'fish',index:SPECIES.findIndex(s=>s.id===recipe.speciesId)}:{...base,hybrid:{id:input.id,name:rows.map(p=>publicPet(p).name.slice(0,12)).join('・'),variant:Math.floor(rng()*3),parents:parents.map(p=>p.hybrid?p.hybrid.parents[Math.floor(rng()*2)]:p)}};
 if(!recipe)target.hybrid.id=encodeURIComponent(JSON.stringify([target.hybrid.parents.map(p=>[p.kind,p.index,p.form||'',p.type||'']),target.hybrid.variant]));
 const key=recipe?'fish:'+recipe.speciesId:'hybrid:'+target.hybrid.id,childId='fusion:'+input.id;
 const result={fused:true,success,recipeId:recipe?.id||'free',materialIds:ids,parents:rows.map(publicPet),level,chance:FUSION_CHANCE,petId:success?childId:null,name:recipe?.name||target.hybrid.name,target};
 const gate="EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND action='fuse' AND applied=0)",args=[pid,input.id];
 // Each material is rechecked inside the atomic batch: stale reads never consume
 // an auctioned/released/dead pet or manufacture a specimen after a race.
 const conditions=rows.map(()=>`EXISTS(SELECT 1 FROM pet_companions c WHERE c.player_id=? AND c.id=? AND c.target_key=? AND c.target=? AND c.xp=? AND c.stage=? AND c.wounds=? AND c.zombie=? AND c.loyalty IS ? AND c.dead=0 AND c.consumed_at=0) AND EXISTS(SELECT 1 FROM aquarium_captures a WHERE a.player_id=? AND a.target_key=? AND a.count>=?)`).join(' AND ');
 const checks=rows.flatMap(p=>[pid,p.id,p.target_key,p.target,p.xp,p.stage,p.wounds,p.zombie,p.loyalty,pid,p.target_key,rows.filter(r=>r.target_key===p.target_key).length]);
 const batch=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at) SELECT ?,?,'','fuse',?,? WHERE ${conditions} ON CONFLICT DO NOTHING`,pid,input.id,JSON.stringify(result),now,...checks),
  stmt(`UPDATE pet_companions SET consumed_at=?,consumed_by=? WHERE player_id=? AND id IN (?,?) AND ${gate}`,now,'fusion:'+input.id,pid,...ids,...args),
  stmt(`UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id IN (?,?) AND ${gate}`,pid,...ids,...args),
  ...rows.map(p=>stmt(`UPDATE aquarium_captures SET count=count-1 WHERE player_id=? AND target_key=? AND ${gate}`,pid,p.target_key,...args))];
 if(success)batch.push(
  stmt(`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,loyalty,created_at) SELECT ?,?,?,?,COALESCE((SELECT MAX(ordinal) FROM pet_companions WHERE player_id=? AND target_key=?),0)+1,?,0,50,? WHERE ${gate}`,pid,childId,key,JSON.stringify(target),pid,key,petRequiredXp(level),now,...args),
  stmt(`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at) SELECT ?,?,?,1,?,?,? WHERE ${gate} ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1,target=excluded.target,last_at=excluded.last_at`,pid,key,JSON.stringify(target),player.realm,now,now,...args),
  stmt(`UPDATE players SET caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,?,json('true')),updated_at=? WHERE id=? AND ${gate}`,'$.'+JSON.stringify(key),now,pid,...args));
 batch.push(stmt("UPDATE pet_events SET applied=1 WHERE player_id=? AND id=? AND action='fuse' AND applied=0",...args));
 await database.batch(batch);
 const saved=await stmt('SELECT * FROM pet_events WHERE player_id=? AND id=? AND applied=1',...args).first();
 if(!saved)throw new InputError('寵物狀態已改變，本次沒有消耗材料。請重新整理再試。',409);
 return check(saved);
}

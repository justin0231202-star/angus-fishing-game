import {publishRumor} from './market-rumors.mjs';
import {useBottle} from './stock-events.mjs';
import {marketSnapshot} from './stocks-api.mjs';
import {POTIONS} from '../public/backpack-rules.mjs';
import {readPets} from './pets-api.mjs';
import {playerMaxHp} from '../public/player-combat.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function backpackApi({database,player,input,publicPlayer,InputError,now=Date.now()}){
 const pid=player.id,stmt=(q,...a)=>database.prepare(q).bind(...a);let outcome=null;
 if(input?.action==='publish-rumor')outcome=await publishRumor({database,player,input,InputError,now,marketSnapshot});
 else if(input?.action==='use-bottle')outcome=await useBottle({database,player,input,InputError,now,marketSnapshot});
 else if(input){
  const potion=POTIONS.find(p=>p.id===input.itemId);if(input.action!=='use-potion'||!potion||!/^[a-f0-9-]{36}$/.test(input.id||''))throw new InputError('請選擇有效的紅色藥水。',400);
  const old=await stmt('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
  if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本的藥水與目標，不會重複消耗。',409);outcome=JSON.parse(old.result);}
  else{
   let condition=`(p.${potion.column}>0 OR p.is_gm=1)`,params=[],changes=[],name='人物',healed=0;
   if(potion.id==='red-potion'){
    const health=await stmt('SELECT * FROM player_health WHERE player_id=?',pid).first(),max=playerMaxHp(player.fishing_xp);
    if(!health||health.wounds<=0)throw new InputError('人物已滿血，不會消耗藥水。',409);
    if(health.wounds>=max)throw new InputError('人物已倒下，請先返回晴日海灣。',409);
    healed=Math.min(50,health.wounds);condition+=' AND EXISTS(SELECT 1 FROM player_health WHERE player_id=p.id AND wounds=? AND revision=?)';params.push(health.wounds,health.revision);
    changes.push(['UPDATE player_health SET wounds=MAX(0,wounds-50),revision=revision+1 WHERE player_id=? AND {gate}',pid]);
   }else{
    const pet=await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0',pid,typeof input.petId==='string'?input.petId:'').first();
    if(!pet)throw new InputError('請選擇自己名下的寵物。',404);if(pet.dead)throw new InputError('死亡寵物需要死者甦醒，紅色藥水不能復活。',409);if(pet.wounds<=0)throw new InputError('這隻寵物已滿血，不會消耗藥水。',409);
    healed=Math.min(50,pet.wounds);name=(await readPets(database,pid)).pets.find(p=>p.id===pet.id)?.name||'寵物';condition+=' AND EXISTS(SELECT 1 FROM pet_companions WHERE player_id=p.id AND id=? AND consumed_at=0 AND dead=0 AND wounds=?)';params.push(pet.id,pet.wounds);
    changes.push(['UPDATE pet_companions SET wounds=MAX(0,wounds-50) WHERE player_id=? AND id=? AND dead=0 AND consumed_at=0 AND {gate}',pid,pet.id]);
   }
   changes.push([`UPDATE players SET ${potion.column}=CASE WHEN is_gm=1 THEN ${potion.column} ELSE ${potion.column}-1 END WHERE id=? AND {gate}`,pid]);
   outcome=await professionTransaction({database,player,input,InputError,now,condition,params,changes,result:{healed,message:`${name}恢復 ${healed} HP。`}});
  }
 }
 const fresh=await stmt('SELECT * FROM players WHERE id=?',pid).first(),health=await stmt('SELECT * FROM player_health WHERE player_id=?',pid).first(),maxHp=playerMaxHp(fresh.fishing_xp);
 return {player:publicPlayer(fresh),...await readPets(database,pid),health:{hp:Math.max(0,maxHp-(health?.wounds||0)),maxHp},outcome};
}

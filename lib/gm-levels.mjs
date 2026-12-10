import {fishingLevel,requiredFishingXp} from '../public/xp-equipment.mjs';
import {jobRequiredXp,jobProgress,professionById} from '../public/professions.mjs';
import {playerMaxHp} from '../public/player-combat.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function gmSetLevel({database,player,input,publicPlayer,InputError,now=Date.now()}){
 if(!player.is_gm)throw new InputError('需要 GM 登入。',403);
 if(!/^[a-f0-9-]{36}$/.test(input.id||'')||!Number.isSafeInteger(input.level)||input.level<1||input.level>70||typeof input.targetId!=='string')throw new InputError('請選擇玩家並輸入 1～70 的整數等級。',400);
 const target=await database.prepare('SELECT * FROM players WHERE id=? AND is_gm=0').bind(input.targetId).first();if(!target)throw new InputError('找不到可調整的玩家。',404);
 const job=!!target.profession,column=job?'job_xp':'fishing_xp',xp=job?jobRequiredXp(input.level):requiredFishingXp(input.level),oldLevel=job?jobProgress(target.job_xp).level:fishingLevel(target.fishing_xp).level;
 const changes=[[`UPDATE players SET ${column}=?,updated_at=? WHERE id=? AND is_gm=0 AND {gate}`,xp,now,target.id]];
 if(!job)changes.push(['UPDATE player_health SET wounds=MIN(wounds,?),revision=revision+1 WHERE player_id=? AND {gate}',playerMaxHp(xp)-1,target.id]);
 const result=await professionTransaction({database,player,input,InputError,now,condition:'p.is_gm=1 AND EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=0 AND profession=?)',params:[target.id,target.profession],changes,result:{targetId:target.id,targetName:target.name,level:input.level,oldLevel,type:job?'職業':'人物',profession:target.profession,message:`已將 ${target.name} 的${job?professionById(target.profession)?.name+'職業':'人物'}等級設定為 Lv.${input.level}。`}});
 return {player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first()),levelAdjustment:result};
}

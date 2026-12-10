// Independent product IDs: existing cosmetics, ownership and prices are unchanged.
export const XP_EQUIPMENT=[
 ['rod-tide','潮汐研習竿','rod',1,5,15000],
 ['rod-star','星光探索竿','rod',2,10,60000],
 ['rod-ocean','海神學識竿','rod',3,20,180000],
 ['hook-wave','細浪啟蒙鉤','hook',1,5,10000],
 ['hook-crystal','藍晶洞察鉤','hook',2,10,45000],
 ['hook-moon','月曜博學鉤','hook',3,15,100000],
 ['boat-dawn','晨光研習艇','boat',1,5,25000],
 ['boat-coral','珊瑚探索艇','boat',2,10,75000],
 ['boat-cosmos','星海觀測艇','boat',3,15,150000]
].map(([artId,name,category,tier,xpBonus,price])=>({id:'xp-'+artId,artId:String(artId),name:String(name),category:String(category),slot:String(category),tier:Number(tier),xpBonus:Number(xpBonus),price:Number(price),premium:true,consumable:false,...(category==='hook'?{size:['小','中','大'][tier-1],radius:[1.1,1.3,1.6][tier-1]}:{})}));
export const PLAYER_LEVEL_CAP = 70;
const levelStarts = [0];
for (let level = 1; level < PLAYER_LEVEL_CAP; level++) {
  const baseCost = 60 * (2 * level - 1);
  levelStarts.push(levelStarts[level - 1] + baseCost * (level >= 50 ? 100 : 1));
}
export const XP_MAX = levelStarts[PLAYER_LEVEL_CAP - 1];
export const xpItem=id=>XP_EQUIPMENT.find(i=>i.id===id);
export function equipmentBonus(record={}){
 const owned=new Set(record.inventory||[]),equipment=record.equipment||{};
 return Math.min(50,['rod','hook','boat'].reduce((sum,slot)=>{const item=xpItem(equipment[slot]);return sum+(item?.category===slot&&owned.has(item.id)?item.xpBonus:0);},0));
}
export function fishingLevel(xp=0){
 xp=Math.min(XP_MAX,Math.max(0,Math.floor(Number(xp)||0)));
 const nextIndex = levelStarts.findIndex(start => start > xp);
 const level = nextIndex === -1 ? PLAYER_LEVEL_CAP : nextIndex;
 const start = levelStarts[level - 1];
 const next = levelStarts[level] ?? XP_MAX;
 const needed = next - start;
 const current = xp - start;
 return {xp, level, progress: needed ? current / needed : 1, remaining: next - xp, current, needed};
}
// Server calls this only after validating a manual fish catch. Skill / offline /
// casino / treasure rewards have no XP path, so they cannot multiply it.
export function manualCatchXp(species,record){
 if(!species||species.retired)return 0;
 const base=species.king?300:({common:50,uncommon:70,rare:100,epic:160,legendary:250}[species.tier]||50);
 return base+Math.floor(base*equipmentBonus(record)/100);
}

export const requiredFishingXp=level=>levelStarts[Math.max(0,Math.min(69,Math.floor(level)-1))];

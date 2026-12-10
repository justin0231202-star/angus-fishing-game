// Only actual server-owned evolution stages unlock artwork; XP never does.
export function appearanceUnlocked(stage,{isGm=false,petStage=0,historyStage=0,catalog=false}={}){
 return isGm===true||stage<=Math.max(0,Math.min(3,catalog?Math.max(petStage,historyStage):petStage));
}

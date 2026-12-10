import {SPECIES} from './engine.mjs';
export function confirmedFirstFish(before,after,result){
 if(!['fish','monster'].includes(result?.kind))return false;
 const id=SPECIES[result.index]?.id;if(!id)return false;
 return !(before?.fish?.[id]?.count>0)&&after?.fish?.[id]?.count===1;
}
export const shouldShowCatchResult=(result,flags)=>!['fish','monster'].includes(result?.kind)||flags?.isNew===true;

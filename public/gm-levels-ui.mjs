import {eventId} from './cloud.mjs';
export function initGmLevels(cloud,{enabled,setBusy,get=id=>document.getElementById(id)}){
 let busy=false,pending=null;const key=()=>`angus-gm-level:${cloud.player?.id}`;
 function restore(){try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}}
 function stash(v){pending=v;try{if(v)localStorage.setItem(key(),JSON.stringify(v));else localStorage.removeItem(key());}catch{}}
 function paint(){const locked=busy||!cloud.player?.isGm||!enabled();get('gmLevelValue').disabled=locked||!!pending;get('gmLevelSubmit').disabled=locked;get('gmLevelSubmit').textContent=pending?'重試確認這次等級設定':'設定玩家等級';}
 get('gmLevelForm').addEventListener('submit',async event=>{event.preventDefault();if(busy||!enabled()||!cloud.player?.isGm)return;
  if(!pending){const target=get('gmGiftTarget'),level=Number(get('gmLevelValue').value);if(!target.value||!Number.isSafeInteger(level)||level<1||level>70){get('gmLevelStatus').textContent='請先從上方選擇玩家，等級填 1～70 的整數。';return;}
   if(!confirm(`將「${target.selectedOptions?.[0]?.textContent||target.value}」的目前等級設定為 Lv.${level}？未轉職調人物等級，已轉職調職業等級。`))return;stash({id:eventId(),action:'set-level',targetId:target.value,targetName:target.selectedOptions?.[0]?.textContent||target.value,level});}
  busy=true;setBusy(true);paint();try{const result=await cloud.mutate('gm',pending);stash(null);get('gmLevelStatus').textContent=result.levelAdjustment.message;}catch(e){get('gmLevelStatus').textContent=e.message;if(e.status&&e.status<500)stash(null);}finally{busy=false;setBusy(false);paint();}
 });
 return {paint,open(){restore();if(pending){get('gmLevelValue').value=String(pending.level);get('gmLevelStatus').textContent=`待確認：${pending.targetName||pending.targetId} → Lv.${pending.level}，重試沿用這位玩家。`;}paint();}};
}

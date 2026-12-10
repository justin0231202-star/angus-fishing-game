import {AXES,AXE_REBUKE} from './axe-rules.mjs';
const KEY='angus-axe-answer-v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}};
const write=v=>{try{if(v)localStorage.setItem(KEY,JSON.stringify(v));else localStorage.removeItem(KEY);}catch{}};
export function initAxeStory(cloud,{enabled,open,cinematics,equipment,notice,onFinish,get=id=>document.getElementById(id)}){
 let encounter=null,pending=read(),busy=false,waiting=false,animating=false,loading=false,shownId=null,prelude=null;
 const ownPending=()=>pending?.playerId===cloud.player?.id&&pending?.id===encounter?.id;
 function paint(){
  const done=!!encounter?.applied;
  get('axeChoices').hidden=done;get('axeFinish').hidden=!done;get('axeRetry').hidden=!waiting;
  for(const [i,id]of ['axeGold','axeSilver'].entries())get(id).disabled=busy||waiting||!encounter||ownPending()&&pending.choice!==i;
  get('axeFinish').disabled=busy;get('axeRetry').disabled=busy;
  get('axeStoryTitle').textContent=done?encounter.honest?'斧頭歸你，財產歸大家':'女神：你說謊！':'海中女神的問題';
  get('axeSpeech').textContent=done?encounter.honest?AXE_REBUKE:'這根本不是你掉下去的那一把！':waiting?'斧頭沉回海底，水面泛起一道光……':'你掉到海底的是金斧頭，還是銀斧頭？';
  get('axeOutcome').textContent=!done?'':encounter.honest?`已獲得 ${AXES[encounter.axeIndex].name}。${encounter.recipientCount?`你的 ${encounter.total.toLocaleString()} Token 已平均分給 ${encounter.recipientCount} 位玩家。`:'目前沒有可分配的財產或收款玩家，Token 沒有變動。'}`:'被女神的斧頭砍中，扣除 10,000 Token。';
  get('axeFinish').textContent=done&&encounter.honest?'收起斧頭 · 繼續釣魚':'回到釣場';
 }
 function show(){if(!enabled()||animating||waiting||!encounter)return;paint();open('axeDialog');}
 function play(kind,data){
  animating=true;if(get('axeDialog').open)get('axeDialog').close();
  return cinematics.play(kind,data,undefined,()=>{animating=false;show();});
 }
 function receive(value){
  if(!value||value.presented)return;
  const first=shownId!==value.id,alreadyPlaying=!!prelude;encounter=value;waiting=false;prelude=null;
  if(!enabled())return;shownId=value.id;
  if(value.applied){pending=null;write(null);if(first)play('axe-judgment',value);else show();}
  else if(first&&!alreadyPlaying)play('axe-intro',{...value,equipment:equipment()});else show();
 }
 async function resume(){
  if(loading||busy||animating||!enabled()||!cloud.player)return;loading=true;
  try{const response=await cloud.request('axe');if(response.axe)receive(response.axe);else if(waiting){await cloud.flush();if(waiting)show();}}
  catch(error){if(encounter||waiting){get('axeStatus').textContent=error.message;show();}}
  finally{loading=false;}
 }
 async function answer(choice){
  if(busy||waiting||!encounter||encounter.applied||!enabled())return;
  if(ownPending()&&pending.choice!==choice)return;
  pending={playerId:cloud.player.id,id:encounter.id,choice};write(pending);busy=true;paint();
  const animation=play('axe-judgment',{...encounter,equipment:equipment(),pending:true});
  try{
   const response=await cloud.mutate('axe',{action:'answer',id:pending.id,choice:pending.choice});
   encounter=response.axe;pending=null;write(null);get('axeStatus').textContent='';animation.resolve(encounter);
  }catch(error){
   animation.skip();get('axeStatus').textContent=error.message+' 請重試同一個回答，不會重複扣款或分配。';
   if(error.status===409){pending=null;write(null);try{const latest=await cloud.request('axe');if(latest.axe)encounter=latest.axe;}catch{}}show();
  }finally{busy=false;paint();}
 }
 get('axeGold').addEventListener('click',()=>answer(0));get('axeSilver').addEventListener('click',()=>answer(1));
 get('axeRetry').addEventListener('click',()=>void resume());
 get('axeDialog').addEventListener('cancel',event=>{event.preventDefault();});
 get('axeFinish').addEventListener('click',async()=>{
  if(busy||!encounter?.applied)return;busy=true;paint();
  try{await cloud.mutate('axe',{action:'finish',id:encounter.id});encounter=null;waiting=false;get('axeDialog').close();onFinish();}
  catch(error){get('axeStatus').textContent=error.message+' 請再按一次繼續。';}
  finally{busy=false;paint();}
 });
 return {receive,resume,get active(){return waiting||!!encounter||busy;},get pending(){return pending?.playerId===cloud.player?.id?pending:null;},
  waiting(result){waiting=true;get('axeStatus').textContent='';if(enabled()&&!prelude)prelude=play('axe-intro',{axeIndex:result?.index??0,equipment:equipment()});},
  failed(message){if(!encounter){waiting=false;const animation=prelude;prelude=null;animation?.skip();get('axeDialog').close();notice(message);}},
 };
}

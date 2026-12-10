import {resourceLabel} from './gm.mjs';
import {SPECIES,habitatName} from './engine.mjs';
export function initQuests(cloud,{enabled,open,notice}){
 const $=id=>document.getElementById(id);let quest=null,busy=false,loading=false,last=0;
 let pending;try{pending=JSON.parse(localStorage.getItem('angus-quest-request')||'null');}catch{}
 function paint(data){quest=data.quest;$('questNpcBadge').textContent=quest?.state==='active'?(quest.progress>=quest.goal?'任務完成！領獎':'任務進行中'):'有新任務！';$('questNpc').classList.toggle('quest-complete',quest?.state==='active'&&quest.progress>=quest.goal);const q=quest,player=data.player;$('questSummary').textContent=q?.state==='active'?`${SPECIES[q.target].name} ${q.progress} / ${q.goal} · ${q.reward.toLocaleString()} Token`:'船長正在募集新鮮漁獲';$('questText').textContent=q?.state==='active'?`到${habitatName(SPECIES[q.target].habitat)}，幫我釣 ${q.goal} 尾${SPECIES[q.target].name}！接受任務後親自釣上船的才算，雷擊、炸彈與漁網不計入。`:q?.state==='claimed'?`任務完成！已領 ${q.reward.toLocaleString()} Token${q.bonus==='pistol'?'，還獲得一把手槍！':q.bonus==='map'?'，還獲得一張地圖！':q.bonus==='bomb'?'，還獲得一顆深水炸彈！':'。'}`:'我是海灣船長，幫我找指定的魚吧！每次完成委託，除了 Token，還可能獲得稀有道具。';$('questProgress').textContent=q?.state==='active'?`${q.progress} / ${q.goal} 尾 · 報酬 ${q.reward.toLocaleString()} Token`:'';$('questAction').textContent=pending?'確認上次操作':q?.state==='active'?'領取報酬':'接受新任務';$('questAction').disabled=busy||(!pending&&q?.state==='active'&&q.progress<q.goal);$('mapItem').textContent=`使用地圖 · ${resourceLabel(player,'maps')} 張`;$('mapItem').disabled=busy||!player.maps;$('questNpc').title=$('questNpcBadge').textContent+' · '+$('questSummary').textContent;}
 function paintMistRoute(player){
  const retry=pending?.playerId===player.id&&pending.destination==='mist-bay';
  $('mistBayTravel').textContent=retry?'確認上次航行':player.realm==='mist-bay'?'已抵達迷霧海灣':'前往迷霧海灣 · 使用 1 張地圖';
  $('mistBayTravel').disabled=busy||(!retry&&(!player.maps||player.realm==='mist-bay'));
  $('mistBayTravelHint').textContent=player.realm==='mist-bay'?'海灣船長也有當地漁獲委託，準備好就出海吧。':`持有 ${resourceLabel(player,'maps')} 張地圖；完成船長委託或開啟寶箱有機會取得。`;
 }
 async function refresh(){if(!enabled()||busy||loading||document.hidden)return;loading=true;const revision=cloud.revision;try{const data=await cloud.request('quests',{method:'POST',body:JSON.stringify({action:'status'})});if(!busy&&revision===cloud.revision){paint(data);paintMistRoute(data.player);}}catch{$('questSummary').textContent='任務連線中，請稍後再試';}finally{loading=false;last=Date.now();}}
 async function act(action,destination){if(busy||!enabled())return;busy=true;$('questAction').disabled=true;$('mapItem').disabled=true;$('mistBayTravel').disabled=true;
  if(!pending||pending.playerId!==cloud.player.id)pending={playerId:cloud.player.id,action,destination,id:action==='claim'?quest.id:crypto.randomUUID()};
  try{localStorage.setItem('angus-quest-request',JSON.stringify(pending));}catch{}
  try{const data=await cloud.mutate('quests',{action:pending.action,destination:pending.destination,id:pending.id});const done=pending.action;pending=null;try{localStorage.removeItem('angus-quest-request');}catch{}busy=false;paint(data);paintMistRoute(data.player);notice(done==='claim'?'任務報酬已入帳！':done==='use-map'?`地圖開啟，已抵達${habitatName(data.player.realm)}！`:'已接受任務，出發釣魚吧！');}
  catch(error){if(error.status===409||error.status===400){pending=null;try{localStorage.removeItem('angus-quest-request');}catch{}}notice(error.message);}
  finally{busy=false;void refresh();}
 }
 $('questNpc').addEventListener('click',()=>{open('questDialog');void refresh();});$('questAction').addEventListener('click',()=>act(quest?.state==='active'?'claim':'accept'));$('mapItem').addEventListener('click',()=>act('use-map'));
 $('mistBayTravel').addEventListener('click',()=>act('use-map','mist-bay'));
 setInterval(()=>{if(Date.now()-last>12000)void refresh();},3000);return {refresh,get current(){return quest;}};
}

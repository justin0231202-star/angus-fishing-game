import {resourceLabel} from './gm.mjs';
export function initDragonSocial(cloud,{enabled,open,notice,inventory,summon,broadcast}){
 const $=id=>document.getElementById(id);let busy=false,loading=false,offset=0,me=null,chosen=null,timer=null;
 let pending;try{pending=JSON.parse(localStorage.getItem('angus-pending-hand')||'null');}catch{}
 function save(){try{if(pending)localStorage.setItem('angus-pending-hand',JSON.stringify(pending));else localStorage.removeItem('angus-pending-hand');}catch{}}
 function selection(){const target=pending||chosen;$('handSelection').textContent=target?`對象：${target.name}。消耗 1 個第三隻手，隨機摸走一顆你還缺的龍珠。`: '選擇一位玩家，從他持有的龍珠中摸走一顆你還缺的星數。';$('handConfirm').hidden=!target;$('handConfirm').textContent=pending?'確認上次摸取結果':'使用第三隻手';$('handConfirm').disabled=busy;}
 function paint(data){me=data.me;$('handInventory').textContent=`第三隻手：${resourceLabel(me,'hands')} 個`;$('dragonPeople').replaceChildren();
  for(const p of data.entries){const card=document.createElement('article');card.className='dragon-player';const title=document.createElement('b');title.textContent=p.name+(p.id===me.id?'（你）':'');const balls=document.createElement('div');balls.className='public-balls';
   for(let star=0;star<7;star++){const ball=document.createElement('span'),held=!!(p.dragonMask&(1<<star));ball.className=held?'held':'';ball.textContent=String(star+1)+'★';ball.title=ball.getAttribute('aria-label')||`${star+1} 星龍珠：${held?'持有':'尚未持有'}`;ball.setAttribute('aria-label',ball.title);balls.append(ball);}
   const button=document.createElement('button'),eligible=p.dragonMask&~me.dragonMask;button.className='secondary';button.textContent=p.id===me.id?'自己的收藏':!eligible?'沒有可摸的星數':'選擇摸龍珠';button.disabled=busy||!!pending||p.id===me.id||!eligible||!me.hands;button.addEventListener('click',()=>{chosen={targetId:p.id,name:p.name};selection();$('handConfirm').focus();});card.append(title,balls,button);$('dragonPeople').append(card);
  }
  if(!data.entries.length)$('dragonPeople').textContent='沒有找到玩家。';$('dragonPrev').disabled=offset===0;$('dragonNext').disabled=!data.hasMore;$('dragonPage').textContent=`第 ${Math.floor(offset/30)+1} 頁`;selection();
 }
 async function refresh(){if(!enabled()||busy||loading||cloud.flushing||cloud.queue.length)return;loading=true;const revision=cloud.revision,search=$('dragonSearch').value.trim(),page=offset;
  try{const data=await cloud.request(`dragon-collections?search=${encodeURIComponent(search)}&offset=${page}`);if(revision!==cloud.revision||cloud.flushing||cloud.queue.length||search!==$('dragonSearch').value.trim()||page!==offset)return;if(pending&&pending.playerId!==data.me.id){pending=null;save();}inventory(data.me);if($('dragonSocialDialog').open)paint(data);}
  catch(error){if($('dragonSocialDialog').open)$('handSelection').textContent=error.message;}
  finally{loading=false;if(search!==$('dragonSearch').value.trim()||page!==offset)void refresh();}
 }
 $('dragonSocialButton').addEventListener('click',()=>{open('dragonSocialDialog');selection();void refresh();});
 $('dragonSearch').addEventListener('input',()=>{offset=0;clearTimeout(timer);timer=setTimeout(refresh,300);});$('dragonPrev').addEventListener('click',()=>{offset=Math.max(0,offset-30);void refresh();});$('dragonNext').addEventListener('click',()=>{offset+=30;void refresh();});
 $('handConfirm').addEventListener('click',async()=>{
  if(busy||(!pending&&!chosen))return;if(pending&&pending.playerId!==cloud.player?.id){pending=null;chosen=null;save();selection();void refresh();return;}busy=true;
  if(!pending){pending={playerId:cloud.player.id,id:crypto.randomUUID(),targetId:chosen.targetId,name:chosen.name};save();}selection();
  try{const result=await cloud.mutate('steal',{id:pending.id,targetId:pending.targetId}),theft=result.theft;pending=null;chosen=null;save();notice(`摸到 ${theft.targetName} 的 ${theft.star+1} 星龍珠！`);void broadcast();if(theft.summoned){$('dragonSocialDialog').close();summon(theft.star);}}
  catch(error){if(error.status===409||error.status===400){pending=null;chosen=null;save();}notice(error.message);$('handSelection').textContent=error.message;}
  finally{busy=false;selection();void refresh();}
 });
 setInterval(()=>{if(!document.hidden)void refresh();},10000);return {refresh};
}

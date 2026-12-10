export function initPetLoot(cloud,engine,room,{enabled,notice}){
 const $=id=>document.getElementById(id),dragon=$('petCollectDragon'),chest=$('petCollectChest'),status=$('petCollectStatus');
 let owner=null,loaded=false,busy=false,choices=3,next=0,pending=null;
 const key=()=>`angus-pet-loot:${owner}`;
 function stash(value){pending=value;try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{}}
 function paint(){dragon.checked=!!(choices&1);chest.checked=!!(choices&2);dragon.disabled=chest.disabled=!loaded||busy;}
 function identify(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;loaded=false;choices=3;next=0;pending=null;try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{}engine.petLootMask=0;paint();}
 async function load(){busy=true;const id=owner;try{const data=await cloud.request('pet-loot');if(id!==cloud.player?.id)return;choices=data.choices;loaded=true;}catch(e){status.textContent=e.message;}finally{busy=false;paint();}}
 async function send(payload){if(busy)return;busy=true;paint();const id=owner;try{const data=await cloud.mutate('pet-loot',payload);if(id!==cloud.player?.id)return;choices=data.choices;if(payload.action==='collect')stash(null);if(data.eligible===false)engine.petLootMask=0;
  if(data.loot){const messages=[],loot=data.loot;if(loot.dragon!==null)messages.push(`撿到 ${loot.dragon+1} 星龍珠`);if(loot.chest){const names={coins:'+5,000 Token',rick:'遇到瑞克，損失最多 500 Token 並回到晴日海灣',map:'找到地圖，前往新海域',hand:'獲得神之手 ×1',pistol:'獲得手槍 ×1'};messages.push(`開啟寶箱：${names[loot.chest]||loot.chest}`);}if(messages.length){status.textContent='寵物'+messages.join('；');notice(status.textContent);}}
  if(payload.action==='settings')status.textContent='代撿偏好已儲存。忠誠度 85 以上的存活出戰寵物會依設定代撿。';
 }catch(e){if(payload.action==='settings'||e.status)status.textContent=e.message;if(payload.action==='collect'&&e.status&&e.status<500)stash(null);}finally{busy=false;paint();}}
 const settings=()=>{const selected=Number(dragon.checked)+2*Number(chest.checked);void send({id:crypto.randomUUID(),action:'settings',choices:selected});};dragon.onchange=chest.onchange=settings;paint();
 return {tick(){identify();const available=!!owner&&enabled()&&!document.hidden&&room.realm===engine.realm&&Date.now()-room.lastSync<5000;
  const pet=engine.pets?.find(p=>p.ownerId===owner&&!p.dead&&p.hp>0&&p.loyalty>=85);
  engine.petLootMask=available&&loaded&&pet?choices:0;
  if(!available||busy||cloud.mutating||cloud.flushing||Date.now()<next)return;
  next=Date.now()+5000;
  if(!loaded){void load();return;}
  if(!pet||(!choices&&!pending))return;
  if(!pending)stash({id:crypto.randomUUID(),action:'collect',client:room.client});
  void send(pending);
 }};
}

import {initPetFusion} from './pet-fusion-ui.mjs';
import {receiveHostileHit} from './hostile-rules.mjs';
import {appearanceUnlocked} from './pet-appearance.mjs';
import {initPetEvolution} from './pet-evolution.mjs';
import {PET_CATALOG,PET_STAGES,petDefinition,petStats,evolutionRequirement,EVOLUTION_COSTS} from './pet-rules.mjs';
import {drawPet,receivePetEffect} from './pet-art.mjs';
export function initPets(cloud,engine,room,options){
 const $=id=>document.getElementById(id),dialog=$('petsDialog'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let unlocks={},pets=[],equipped=null,owner=null,busy=false,mode='mine',selected=null,nextAttack=0,loadAt=0,pending=null,loaded=false,evolutionDraft=null;
 const key=()=>`angus-pet-action:${owner}`;
 const fusion=initPetFusion(options);
 const evolution=initPetEvolution({...options,owner:()=>owner,retry:payload=>void send(payload.action,payload.petId)});
 function stash(value){pending=value;try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{}}
 function identify(){const id=cloud.player?.id;if(id===owner)return;owner=id;fusion.reset();unlocks={};pets=[];equipped=null;selected=null;evolutionDraft=null;loaded=false;loadAt=0;nextAttack=0;try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}const restored=evolution.restore(id);if(!pending&&restored&&!restored.confirmed&&!restored.error)stash(restored.payload);}
 function sync(data){unlocks=data.unlocks||{};pets=data.pets||[];equipped=data.equipped;nextAttack=data.nextAttack||0;loaded=true;const active=pets.find(p=>p.id===equipped);engine.pets=(engine.pets||[]).filter(p=>p.ownerId!==owner);if(active)engine.pets.push({...active,ownerId:owner,ownerName:cloud.player.name,boatX:engine.boat.x,realm:engine.realm});if(dialog.open)paint();}
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
 function art(target,stage,w=280,h=180,zombie=false){const c=node('canvas');c.width=w;c.height=h;c.setAttribute('aria-hidden','true');drawPet(c.getContext('2d'),options.assets(),target,w/2,h*.54,Math.min(w*.62,h*.86),stage,0,-1,reduced,zombie);return c;}
 function detail(def,pet){
  const catalog=!pet;
  pet??=pets.filter(p=>p.key===def.key).sort((a,b)=>b.stage-a.stage)[0];
  const box=$('petDetail');box.hidden=false;box.replaceChildren();const stats=petStats(pet?.target||def.target,pet?.xp||0,pet?.stage||0),title=node('div','pet-detail-heading');
  title.append(node('h3','',def.name),node('span','pet-skill-tag',def.skill));box.append(title);
  if(pet?.dead&&!catalog){
   const cards=cloud.player.isGm?'∞':cloud.player.rebirthCards||0,retrying=pending?.action==='revive'&&pending.petId===pet.id,panel=node('section','pet-feed-panel pet-revive-panel');
   panel.append(node('h4','','寵物復活'),node('p','',`「${pet.name}」已陣亡。使用 1 張死者甦醒即可恢復全部生命，再帶牠出海。`),node('p','',`死者甦醒持有 ${cards} 張`));
   const revive=node('button','primary',retrying?'重試確認復活（不重複扣卡）':'使用死者甦醒 · 復活寵物');
   revive.disabled=busy||!!pending&&!retrying||!cloud.player.isGm&&cards<1&&!retrying;revive.onclick=()=>{if(retrying){void send('revive',pet.id);return;}if(confirm(`消耗 1 張死者甦醒，復活「${pet.name}」並恢復全部生命？`))void send('revive',pet.id);};panel.append(revive);
   panel.append(node('p','pet-xp',cards?'復活後可按「帶牠出海」重新出戰。':'尚未持有死者甦醒，請至商城「道具」購買，每張 50,000 Token。'));box.append(panel);
  }
  const stages=node('div','pet-evolutions');for(let i=0;i<4;i++){
   const stage=PET_STAGES[i],unlocked=appearanceUnlocked(i,{isGm:cloud.player?.isGm,petStage:pet?.stage||0,historyStage:unlocks[def.key]||0,catalog}),card=node('div','pet-evolution'+(unlocked?'':' locked')+(pet&&pet.stage===i?' current':''));
   if(unlocked)card.append(art(def.target,i,280,180,!!pet?.zombie&&i===pet.stage));
   else{const lock=node('div','pet-evolution-lock','🔒');lock.setAttribute('aria-label','外觀尚未解鎖');card.append(lock);}
   card.append(node('strong','',`${stage.name} · Lv.${stage.level}`),node('small','',unlocked?stage.title:`Lv.${stage.level}＋同名 ${EVOLUTION_COSTS[i]} 隻後揭露`));stages.append(card);
  }box.append(stages);
  const n=pet?stats.level:1;
  box.append(node('p','pet-skill-copy',`專屬技能：${def.skill}。每 6 秒攻擊一次；${['chain','spike','net','wave','void'].includes(def.mode)?'技能連攻 2～3 個目標':'技能強化單體攻擊'}，進化後威力與範圍提高。`));
  box.append(node('p','pet-skill-copy',`Lv.${n} 技能觸發率 ${(stats.proc*100).toFixed(1)}% · 等級越高越容易觸發，最高 52.6%。攻擊獲得 12 EXP，每次擊敗目標再加 12 EXP。寵物取得漁獲 30% 的 Token（每隻上限 5,000），不消耗你的道具。`));
  if(pet){
   const loyalty=node('progress');loyalty.max=100;loyalty.value=pet.loyalty;loyalty.setAttribute('aria-label',`忠誠度 ${pet.loyalty} / 100`);box.append(loyalty,node('p','pet-xp',`忠誠度 ${pet.loyalty} / 100 · ${pet.loyalty>=85?'已解鎖代撿龍珠／寶箱（出戰存活時）':'85 點解鎖代撿'}。死亡 −5、每升 1 等 +2。`));
   box.append(node('p','pet-xp',`${pet.companyJob?'公司任職中 · ':''}${pet.zombie?'喪屍 · ':''}${pet.dead?'已陣亡':'生命'} · HP ${pet.hp} / ${pet.maxHp}`));
   const release=node('button','secondary','野放到目前地圖'),remove=node('button','secondary','永久移除');release.disabled=busy||!!pending||pet.dead||!!pet.companyJob;remove.disabled=busy||!!pending||!!pet.companyJob;
   release.onclick=()=>{if(confirm(`將「${pet.name}」野放到目前地圖？牠會離開你的水族箱，其他玩家可用捕捉球收服；24 小時無人收服就會消失，名稱會顯示「被野放的可憐寵物」。`))void send('release',pet.id);};remove.onclick=()=>{if(confirm(`永久移除「${pet.name}」？無法復原，也不會出現在地圖。`))void send('delete',pet.id);};box.append(release,remove);
   if(pet.dead){
    if(!pet.zombie){
     const zombie=node('button','secondary','喪屍進化 · 消耗金斧頭、銀斧頭各一把');
     zombie.disabled=busy||!cloud.player.goldAxes||!cloud.player.silverAxes;zombie.onclick=()=>{if(confirm('消耗金、銀斧頭各一把，永久轉為喪屍並以雙倍生命上限復活？'))void send('zombify',pet.id);};box.append(zombie);
    }
    return;
   }
   const candies=cloud.player.petCandy||0;
   const amount=node('input');amount.type='number';amount.min='1';amount.max=String(Math.max(1,Math.min(candies,100-pet.level)));amount.value='1';amount.setAttribute('aria-label','神奇軟糖使用數量');
   const feed=node('button','secondary','餵神奇軟糖');
   feed.disabled=busy||pet.level>=100||candies<1;
   feed.onclick=()=>{const quantity=Number(amount.value);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>Math.min(candies,100-pet.level))return;if(confirm(`消耗 ${quantity} 顆神奇軟糖，讓「${pet.name}」升到 Lv.${pet.level+quantity}？`))void send('feed-candy',pet.id,{quantity});};
   box.append(node('p','pet-xp',`神奇軟糖持有 ${candies} 顆 · 每顆升 1 等`),amount,feed,node('p','pet-xp','⚔ 晴日海灣是安全區；其他地圖出戰後固定參與近距離對戰。'));

  }
  if(pet){const bar=node('progress');bar.max=stats.next||1;bar.value=stats.next?stats.into:1;bar.setAttribute('aria-label',`Lv.${pet.level} 寵物經驗`);box.append(bar,node('p','pet-xp',pet.level===100?(pet.stage===3?'已達神話 Lv.100':'Lv.100 · 經驗已滿，可繼續完成進化'):`Lv.${pet.level} · ${stats.into} / ${stats.next} EXP`));const button=node('button','primary',equipped===pet.id?'出戰中':'帶牠出海');button.disabled=busy||equipped===pet.id||!!pet.companyJob;button.onclick=()=>void send('equip',pet.id);box.append(button);evolutionPanel(box,pet);}
  else box.append(node('p','pet-xp','捕獲這位住客後，即可從「我的寵物」選擇出戰。'));
 }
 function evolutionPanel(box,pet){
  const req=evolutionRequirement(pet);if(!req)return;
  const materials=pets.filter(p=>!p.companyJob&&!p.dead&&p.key===pet.key&&p.id!==pet.id&&p.id!==equipped).sort((a,b)=>a.stage-b.stage||a.xp-b.xp||a.id.localeCompare(b.id));
  const panel=node('section','pet-feed-panel');panel.append(node('h4','',`下一階：${PET_STAGES[req.stage].name}`),node('p','',`條件：Lv.${req.level} ＋ 同名養分 ${req.count} 隻（持有 ${materials.length} 隻可用）`));
  const prepare=node('button','secondary',pending?.action==='evolve'?'重試確認進化':'選擇養分並進化');prepare.disabled=busy||(!pending&&(pet.level<req.level||materials.length<req.count));
  prepare.onclick=()=>{if(pending){void send(pending.action,pending.petId);return;}evolutionDraft={petId:pet.id,stage:req.stage,materialIds:materials.slice(0,req.count).map(p=>p.id)};detail(petDefinition(pet.target),pet);};panel.append(prepare);
  if(evolutionDraft?.petId===pet.id&&evolutionDraft.stage===req.stage){
   const chooser=node('div','pet-feed-choices');chooser.append(node('p','pet-feed-warning',`確認後，選取的 ${req.count} 隻寵物將作為養分消耗，並從水族箱移除。請確認名字、等級與編號。`));
   const confirm=node('button','primary',`確認消耗 ${req.count} 隻並進化`);
   for(const material of materials){const label=node('label'),check=node('input');check.type='checkbox';check.checked=evolutionDraft.materialIds.includes(material.id);check.disabled=busy;check.onchange=()=>{const ids=new Set(evolutionDraft.materialIds);check.checked?ids.add(material.id):ids.delete(material.id);evolutionDraft.materialIds=[...ids];confirm.disabled=busy||ids.size!==req.count;};label.append(check,node('span','',`${material.name} · Lv.${material.level} · ${PET_STAGES[material.stage].name} · #${material.id.slice(-8)}`));chooser.append(label);}
   confirm.disabled=busy||evolutionDraft.materialIds.length!==req.count;confirm.onclick=()=>void send('evolve',pet.id,{stage:req.stage,materialIds:[...evolutionDraft.materialIds]});chooser.append(confirm);panel.append(chooser);
  }
  box.append(panel);
 }
 function paint(){
  $('petsFusion').setAttribute('aria-pressed',String(mode==='fusion'));
  $('petFusionWorkshop').hidden=mode!=='fusion';$('petsRoster').hidden=mode==='fusion';$('petsSearchLabel').hidden=mode==='fusion';
  if(mode==='fusion'){$('petDetail').hidden=true;fusion.paint($('petFusionWorkshop'),{pets,equipped,busy,pending,art,send});}
  $('petsRefresh').textContent=pending?'重試確認上次操作':'重新整理';
  $('petsMine').setAttribute('aria-pressed',String(mode==='mine'));$('petsAll').setAttribute('aria-pressed',String(mode==='all'));$('petsRecall').disabled=busy||!equipped;
  const active=pets.find(p=>p.id===equipped);$('petEquipped').textContent=active?`出戰中：${active.name} · Lv.${active.level} · ${cloud.player.name}的寵物`:'尚未出戰 · 從已捕獲的住客中挑選一位夥伴';
  const q=$('petsSearch').value.trim().toLowerCase(),items=mode==='all'?PET_CATALOG.map(def=>({def})):pets.map(pet=>({pet,def:petDefinition(pet.target)}));
  const roster=$('petsRoster');roster.replaceChildren();
  for(const {pet,def} of items.filter(({def})=>!q||(def.name+def.skill).toLowerCase().includes(q))){
   const card=node('button','pet-card'+(pet?.id===equipped?' active':''));card.type='button';card.setAttribute('aria-label',def.name+(pet?.dead?'，已陣亡，點選使用死者甦醒復活':'，查看四階進化與技能'));card.append(art(def.target,pet?.stage||0,200,128,pet?.zombie),node('strong','',(pet?.dead?'☠ 陣亡 · ':pet?.zombie?'喪屍 · ':'')+def.name),node('small','',pet?`Lv.${pet.level} · ${PET_STAGES[pet.stage].name} · 忠誠 ${pet.loyalty} · #${pet.id.slice(-5)}`:cloud.player?.isGm?'全階外觀可預覽':'進化後逐階揭露'),node('span','pet-card-skill',pet?.dead?'點選復活 · 死者甦醒':def.skill));card.onclick=()=>{selected=pet?{id:pet.id}: {key:def.key};detail(def,pet);$('petDetail').scrollIntoView({block:'nearest',behavior:reduced?'instant':'smooth'});};roster.append(card);
  }
  if(!roster.children.length)roster.append(node('p','pet-empty',mode==='mine'&&!pets.length?'先用捕捉球帶一位住客回家，再來挑選出戰夥伴。':'沒有符合的夥伴。'));
  if(selected&&mode!=='fusion'){const pet=pets.find(p=>p.id===selected.id),def=pet?petDefinition(pet.target):petDefinition(selected.key);if(def)detail(def,pet);else $('petDetail').hidden=true;}
 }
 async function load(){if(busy||!owner)return;busy=true;loadAt=Date.now();const id=owner,revision=cloud.revision;try{const data=await cloud.request('pets');if(owner!==id)return;if(data.player?.id===id&&cloud.revision===revision&&!cloud.mutating&&!cloud.flushing&&!cloud.queue?.length){cloud.player=data.player;cloud.revision++;cloud.onRecord(data.player);}sync(data);$('petsStatus').textContent=data.remaining?`舊收藏整理中，還有 ${data.remaining} 位；可重新整理接續。`: `${pets.length} 位夥伴 · ${PET_CATALOG.length} 種出戰圖鑑`;}catch(e){$('petsStatus').textContent=e.message;}finally{busy=false;if(dialog.open)paint();}}
 async function send(action,petId,extra={}){
  if(busy||!owner)return;busy=true;const id=owner;
  if(!pending)stash({id:crypto.randomUUID(),action,petId:petId||'',...extra,...(action==='attack'?{client:room.client}:{})});
  const requestAction=pending.action,previous=pets.find(p=>p.id===pending.petId)||evolution.before;if(requestAction==='evolve')evolution.begin(previous,pending);
  try{const data=await cloud.mutate('pets',pending);if(id!==owner)return;if(data.event?.evolved)evolution.confirm(data.pets.find(p=>p.id===data.event.petId||p.id===previous?.id));stash(null);if(data.event?.released)void room.poll();if(data.event?.evolved)evolutionDraft=null;sync(data);
   if(data.event?.fused){fusion.play(data.event);selected=data.event.petId?{id:data.event.petId}:null;void room.poll();}
   if(data.event?.hostile)receiveHostileHit(engine,data.event,Date.now()+room.offset);
   if(data.event?.targets)receivePetEffect(engine,{...data.event,ownerId:owner,ownerName:cloud.player.name},Date.now()+room.offset);
   const next=pets.find(p=>p.id===previous?.id);if(previous&&next?.stage>previous.stage)options.notice(`✦ ${next.name} 進化成「${PET_STAGES[next.stage].name}」！`);
   $('petsStatus').textContent=requestAction==='fuse'?(data.event.success?`合成成功：${data.event.name} Lv.${data.event.level}`:'合成失敗，兩隻材料已消失。'):requestAction==='revive'?`「${next?.name||previous?.name}」已復活並恢復全部生命！按「帶牠出海」就能再次出戰。`:requestAction==='release'?'寵物已野放，24 小時內可在目前地圖用捕捉球收服。':requestAction==='delete'?'寵物已永久移除。':requestAction==='feed-candy'?`已餵食神奇軟糖，${next?.name} 升到 Lv.${data.event.level}！`:action==='evolve'?'進化完成！對應階段的外觀已解鎖。':action==='equip'?'夥伴已出戰！關閉圖鑑，牠就會陪你釣魚。':action==='recall'?'夥伴回到水族箱休息。':data.event?.points?`寵物收穫 +${data.event.points} Token`:'';
  }catch(e){if(id!==owner)return;if(requestAction==='evolve'){if(e.status&&e.status<500)evolution.fail(e.message);else evolution.wait(e.message);}if(e.status&&e.status<500)stash(null);if(requestAction==='attack'&&e.message?.includes('陣亡'))engine.petBattleDirty=true;nextAttack=Date.now()+6000;$('petsStatus').textContent=e.message;if(action!=='attack')options.notice(e.message);}
  finally{busy=false;if(dialog.open)paint();}
 }
 function tick(){identify();fusion.tick();evolution.tick();if(evolution.active)return;if(!options.enabled()||!owner)return;if(engine.petBattleDirty&&!busy){engine.petBattleDirty=false;void load();return;}if(!loaded&&Date.now()-loadAt>15000){void load();return;}if(!busy&&!engine.paused&&!document.hidden&&room.realm===engine.realm&&Date.now()-room.lastSync<4000&&Date.now()+room.offset>=nextAttack&&(equipped||pending)){nextAttack=Date.now()+room.offset+6000;void send(pending?.action||'attack',equipped);}}
 function open(){if(!options.enabled())return;identify();options.open('petsDialog');paint();void load();}
 if(typeof window!=='undefined')window.addEventListener('pet-art-ready',()=>{if(dialog.open)paint();});
 $('petsFusion').onclick=()=>{mode='fusion';paint();};
 $('petsButton').onclick=open;$('petsMine').onclick=()=>{mode='mine';paint();};$('petsAll').onclick=()=>{mode='all';paint();};$('petsSearch').oninput=paint;$('petsRecall').onclick=()=>void send('recall');$('petsRefresh').onclick=()=>pending?void send(pending.action,pending.petId):void load();
 return {tick,open};
}

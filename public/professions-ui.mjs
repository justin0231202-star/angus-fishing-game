import {PROFESSIONS,PROFESSION_ITEMS,professionById,JOB_QUESTS,JOB_SKILLS,jobProgress,trialAction,professionLabel} from './professions.mjs';
import {pvpClosesAt,PVP_HOURS} from './pvp-hours.mjs';
import {fishingLevel} from './xp-equipment.mjs';
import {habitatName} from './engine.mjs';
import {drawJourneyPortrait} from './journey-costumes.mjs';
export function initProfessions(cloud,engine,room,{enabled,open,assets,notice,attack}){
 const $=id=>document.getElementById(id);let pvpTargetId='';let data=null,busy=false,owner=null,last=0,loadPromise=null,changing=false,pvpOpen=false,pvpAvailable=false;const key=()=>`angus-profession-pending:${cloud.player?.id}`;let pending=null;
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(cls)e.className=cls;return e;};
 function identity(){const id=cloud.player?.id;if(owner===id)return;owner=id;pvpTargetId='';data=null;last=0;changing=false;pvpOpen=false;try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}engine.professionQuest=null;}
 function stash(v){pending=v;try{if(v)localStorage.setItem(key(),JSON.stringify(v));else localStorage.removeItem(key());}catch{}}
 function update(value){data=value;engine.professionQuest=value.quest;engine.professionNowOffset=value.now-Date.now();engine.profession=cloud.player?.profession;engine.professionLevel=jobProgress(cloud.player?.jobXp).level;engine.professionBusy=busy;}
 function button(text,fn,disabled=false){const b=el('button',text,'secondary');b.type='button';b.disabled=busy||disabled;b.onclick=fn;return b;}
 function paint(){
  const player=cloud.player||{},job=professionById(player.profession),level=fishingLevel(player.fishingXp).level,q=data?.quest,holder=$('professionChoices');holder.replaceChildren();
  $('professionCurrent').textContent=job?`${professionLabel(player)} · 本級 ${jobProgress(player.jobXp).current.toLocaleString()}／${jobProgress(player.jobXp).needed.toLocaleString()} EXP`:`人物 Lv.${level} · 50 等才能接取轉職任務`;
  $('professionProgress').textContent='';$('professionStart').hidden=true;$('professionRefresh').disabled=busy;
  $('professionRetry').hidden=!pending;$('professionRetry').disabled=busy;
  $('professionTrialHelp').hidden=pvpOpen;
  $('professionTitle').textContent=pvpOpen?'玩家對戰 PvP':'50 等轉職試煉';
  $('professionCurrent').hidden=pvpOpen;
  if(pvpOpen){paintPvp(holder,player);$('professionInteractions').replaceChildren();return;}
  if(q&&!q.completed&&!job){
   const def=JOB_QUESTS[q.job];if(def){holder.append(el('h3',`${professionById(q.job).name}｜${def.title}`));
    for(const m of def.materials){const p=el('p',`${q.items?.includes(m.id)?'✓':'○'} ${m.icon} ${m.name} — ${habitatName(m.realm)}`);p.append(button('前往海域',()=>void send('travel',{realm:m.realm})));holder.append(p);}
    holder.append(el('p','關閉任務視窗後，點選海底發光物件釣起／領取。材料一定出現，僅自己可見；不會被其他玩家搶走。'));
    const ready=def.materials.every(m=>q.items?.includes(m.id));
    holder.append(button('前往晴日海灣',()=>void send('travel',{realm:'sunny'})),button(q.trial?'重新開始試煉':'啟動最終試煉',()=>void send('trial-start'),!ready||player.realm!=='sunny'),button('完成轉職',()=>{if(confirm(`確定轉職為${professionById(q.job).name}？職業等級從 1 開始，原等級保留紀錄；之後可使用職業轉換卡更換。`))void send('complete');},!ready||!q.trial||q.trial.step<def.steps));
    holder.append(el('p',`最終試煉：${def.trial} · ${Math.min(def.steps,q.trial?.step||0)}／${def.steps}。到晴日海灣啟動後，關閉視窗，在目標發光時點擊「${trialAction(q.job)}」；失敗保留全部材料。`));
    holder.append(button('放棄並重選職業',()=>{if(confirm('放棄目前任務並清除本次任務材料？'))void send('abandon');}));
   }
  }else if(!job){for(const p of PROFESSIONS){const card=el('article',null,'pet-feed-panel');card.append(el('h3',p.name+'｜'+JOB_QUESTS[p.id].title));const parts=el('div',null,'profession-parts');for(const item of PROFESSION_ITEMS.filter(i=>i.profession===p.id)){const c=el('canvas');c.width=220;c.height=155;if(assets())drawJourneyPortrait(c.getContext('2d'),item,220,155,assets());parts.append(c);}card.append(parts,el('p',JOB_QUESTS[p.id].materials.map(m=>m.name).join(' → ')+' → '+JOB_QUESTS[p.id].trial),button('接取此職業任務',()=>void send('start',{profession:p.id}),level<50));holder.append(card);}}
  if(job&&changing){
   holder.append(el('h3','使用職業轉換卡'),el('p','選擇新的職業，確認後消耗 1 張。等級與經驗會保留，原職業造型會卸下並留在收藏。'));
   for(const next of PROFESSIONS.filter(p=>p.id!==job.id)){
    holder.append(button(next.name,()=>{
     if(confirm(`消耗 1 張職業轉換卡，從${job.name}換成${next.name}？`))void send('change',{from:job.id,profession:next.id});
    },!!pending||!player.professionChangeCards));
   }
   holder.append(button('返回職業技能',()=>{changing=false;paint();}));
  }else if(job){holder.append(button(`使用職業轉換卡（${player.isGm?'∞':(player.professionChangeCards||0).toLocaleString()} 張）`,()=>{changing=true;paint();},!player.professionChangeCards),el('p','專屬服飾可在商城衣服、髮型、釣竿分類獨立購買。技能在「研習技能」配置至 Q／W／E／R，五招選四招。'));
   for(const s of JOB_SKILLS.filter(s=>s.profession===job.id))holder.append(el('p',`${jobProgress(player.jobXp).level>=s.levels[0]?'✓':'🔒'} Lv.${s.levels[0]} ${s.name}｜${s.summary} 冷卻 ${s.cooldown} 秒。`));
  }
  const interactions=$('professionInteractions');interactions.replaceChildren();interactions.append(el('h3','同場玩家互動'),el('p','先選擇目標；輔助技能需對方接受組隊。PvP 對戰請從遊戲畫面的 PvP 選單開啟。'));
  const select=el('select');select.setAttribute('aria-label','職業技能目標');const self=el('option','自己／目前鎖定的狂暴怪');self.value='';select.append(self);
  for(const t of (engine.remotePlayers||[]).filter(p=>!p.isBot&&!p.isGm&&p.id!==player.id)){const o=el('option',t.name);o.value=t.id;select.append(o);}select.value=engine.professionTargetId||'';select.onchange=()=>{engine.professionTargetId=select.value;paint();};interactions.append(select,button('邀請組隊',()=>void send('invite',{targetId:select.value}),!select.value),button('離隊',()=>void send('leave',{targetId:select.value}),!select.value));
  for(const l of data?.links||[]){const inviter=l.inviter===player.id;const p=el('p',`${l.accepted?'隊友':'邀請'}：${inviter?l.target_name:l.inviter_name}`);if(!l.accepted&&!inviter)p.append(button('接受組隊',()=>void send('accept',{targetId:l.inviter})));interactions.append(p);}
 }
 function paintPvp(holder,player){
  pvpAvailable=!!pvpClosesAt(Date.now()+(engine.professionNowOffset||0));
  const outsideHours=!pvpAvailable;
  holder.append(el('p',`PvP ${outsideHours?'目前暫停':'開放中'}。開放時間為${PVP_HOURS}。`));
  holder.append(el('p','雙方開啟 PvP 後，可在晴日海灣以外自由交戰。接受挑戰書後，同地圖最多可單挑 5 分鐘，晴日海灣也能單挑。'));
  holder.append(el('p','戰敗會回到晴日海灣，並掉落餘額的 5%（上限 50,000 Token）及一件對手尚未擁有、可轉讓的穿戴裝備。'));
  if(player.isGm){holder.append(el('p','GM 帳號無法參與玩家對戰。'));return;}
  const select=el('select');select.setAttribute('aria-label','選擇對戰玩家');const none=el('option','選擇同地圖玩家');none.value='';select.append(none);
  for(const remote of (engine.remotePlayers||[]).filter(p=>!p.isBot&&!p.isGm&&p.id!==player.id)){
   const option=el('option',remote.name);option.value=remote.id;select.append(option);
  }
  select.value=Array.from(select.options).some(o=>o.value===engine.professionTargetId)?engine.professionTargetId:'';
  select.onchange=()=>{engine.professionTargetId=select.value;paint();};
  holder.append(button(player.pvpEnabled?'關閉自由 PvP':'開啟自由 PvP',()=>{
   if(player.pvpEnabled||confirm('開啟自由 PvP 並同意戰敗掉落規則？'))void send('pvp-toggle',{enabled:!player.pvpEnabled});
  },!!pending));
  const lock=targetId=>{pvpTargetId=targetId;engine.professionTargetId=targetId;$('professionsDialog').close();};
  const strike=targetId=>{
   pvpTargetId=targetId;engine.professionTargetId=targetId;
   $('professionsDialog').close();
   attack(targetId);
  };
  holder.append(el('h3',`挑戰書 ${player.challengeLetters||0} 張`),select,
   button('送出挑戰書',()=>{if(confirm('消耗 1 張挑戰書？對方拒絕或逾時也會消耗。'))void send('pvp-invite',{targetId:select.value});},outsideHours||!select.value||!player.challengeLetters||!!pending),
   button('船槳擊',()=>strike(select.value),outsideHours||!select.value||!!pending),
   button('鎖定後返回釣場',()=>lock(select.value),!select.value));
  if(engine.professionTargetId)holder.append(button('清除玩家鎖定',()=>{pvpTargetId='';engine.professionTargetId='';paint();}));
  if(outsideHours)return;
  for(const duel of data?.duels||[]){
   const outgoing=duel.challenger===player.id,opponent=outgoing?duel.target:duel.challenger,name=outgoing?duel.targetName:duel.challengerName;
   const clock=new Date(duel.expires).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',second:'2-digit'});
   const row=el('p',`${name} · ${duel.status==='active'?'單挑中':outgoing?'等待接受':'邀請你單挑'} · 截止 ${clock}`);
   if(duel.status==='active')row.append(button('船槳擊',()=>strike(opponent)),button('鎖定後返回釣場',()=>lock(opponent)));
   else{
    if(!outgoing)row.append(button('接受單挑',()=>{if(confirm('接受單挑並同意戰敗掉落規則？'))void send('pvp-accept',{duelId:duel.id});},!!pending));
    row.append(button(outgoing?'取消':'拒絕',()=>void send('pvp-decline',{duelId:duel.id}),!!pending));
   }
   holder.append(row);
  }
 }
 function openPvp(){if(!enabled())return;identity();pvpOpen=true;changing=false;open('professionsDialog');paint();void load();}
 $('pvpButton').onclick=openPvp;
 $('pvpStrikeButton').onclick=()=>{if(pvpTargetId)attack(pvpTargetId);};
 async function load(){if(busy||loadPromise||!cloud.player)return;const id=cloud.player.id,revision=cloud.revision;last=Date.now();loadPromise=(async()=>{try{const v=await cloud.request('professions');if(cloud.player?.id!==id)return;if(cloud.revision===revision&&!cloud.mutating&&!cloud.flushing&&!cloud.queue?.length){cloud.player=v.player;cloud.revision++;cloud.onRecord(v.player);}update(v);if($('professionsDialog').open)paint();}catch(e){if($('professionsDialog').open)$('professionStatus').textContent=e.message;}finally{loadPromise=null;}})();return loadPromise;}
 async function send(action,extra={}){if(busy||!cloud.player)return;busy=true;engine.professionBusy=true;const id=cloud.player.id;if(!pending)stash({id:crypto.randomUUID(),action,...extra});const attempt={...pending};paint();try{const v=await cloud.mutate('professions',attempt);if(cloud.player?.id!==id)return;stash(null);update(v);const text=v.outcome?.message||'進度已同步。';$('professionStatus').textContent=text;notice(text);void room.poll();if(['travel','trial-start','complete','change'].includes(attempt.action)&&$('professionsDialog').open){$('professionsDialog').close();}if(['complete','change'].includes(attempt.action)){changing=false;engine.professionScene={at:Date.now(),name:professionById(v.player.profession).name,level:jobProgress(v.player.jobXp).level};}}catch(e){if(e.status&&e.status<500)stash(null);$('professionStatus').textContent=e.message;notice(e.message);}finally{busy=false;engine.professionBusy=false;paint();}}
 function hit(p){const q=engine.professionQuest,def=JOB_QUESTS[q?.job];if(!enabled()||busy||cloud.player?.profession||!def)return false;const m=def.materials.find(m=>m.realm===engine.realm&&!q.items?.includes(m.id)&&Math.hypot(m.x-p.x,m.y-p.y)<.08);if(m){engine.professionLine={x:m.x,y:m.y,at:Date.now()};void send('collect',{materialId:m.id});return true;}if(engine.realm==='sunny'&&q.trial&&q.trial.step<def.steps){const x=.22+(q.trial.step%5)*.13;if(Math.hypot(x-p.x,.65-p.y)<.12){void send('trial-step',{trialId:q.trial.id,step:q.trial.step});return true;}}return false;}
 function tick(){identity();
  const inRange=pvpTargetId===engine.professionTargetId&&engine.remotePlayers?.some(p=>p.id===pvpTargetId&&!p.isBot);
  const strike=$('pvpStrikeButton'),now=Date.now()+(engine.professionNowOffset||0);
  const active=!!inRange;
  if(strike.hidden===active)strike.hidden=!active;
  const available=!!pvpClosesAt(now);
  if(pvpOpen&&$('professionsDialog').open&&pvpAvailable!==available)paint();
  const disabled=!available||!enabled()||engine.paused||(cloud.player?.jobCooldowns?.['pvp-strike']||0)>now;
  if(strike.disabled!==disabled)strike.disabled=disabled;
  if(!enabled())return;engine.profession=cloud.player?.profession;engine.professionLevel=jobProgress(cloud.player?.jobXp).level;if(Date.now()-last>10000)void load();}
 $('professionsButton').onclick=()=>{if(!enabled())return;identity();pvpOpen=false;changing=false;if($('questDialog').open)$('questDialog').close();open('professionsDialog');paint();void load();};$('professionStart').hidden=true;$('professionRefresh').onclick=()=>void load();$('professionRetry').onclick=()=>{if(pending)void send(pending.action);};
 function openChange(){
  if(!enabled())return;
  identity();
  if(!cloud.player?.profession){notice('先完成第一次轉職，才能使用職業轉換卡。');return;}
  pvpOpen=false;changing=true;open('professionsDialog');paint();void load();
 }
 return {tick,hit,load,openChange,openPvp};
}

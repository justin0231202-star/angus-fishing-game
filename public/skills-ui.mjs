import {jobSkill,jobProgress,professionLabel} from './professions.mjs';
import {receiveProfessionEffect} from './profession-art.mjs';
import {SLOT_KEYS,normalizeLoadout,assignSkill,skillKeySlot,clickAttackSkill} from './skill-loadout.mjs';
import {SPECIES} from './engine.mjs';
import {hostileState,receiveHostileHit} from './hostile-rules.mjs';
import {drawAvatar} from './wardrobe.mjs';
import {SKILLS,SKILL_PRICES,skillRank,skillStats,skillDescription} from './skills.mjs';
import {fishingLevel} from './xp-equipment.mjs';
import {setChanged} from './performance.mjs';
export function initSkills(cloud,engine,{enabled,upgradeEnabled=enabled,open,notice,sound,poll,assets=()=>null}){
 const $=id=>document.getElementById(id),bar=$('skillBar'),cards=$('skillCards');let busy=false,offset=0,lastPulse=0,signature='',lastLevel=0,lastPlayer=null,targetSignature='',pickerRealm=null,hostileSignature='';
 let pending;try{pending=JSON.parse(localStorage.getItem('angus-skills-v1')||'null');}catch{}
 const savePending=()=>{try{if(pending)localStorage.setItem('angus-skills-v1',JSON.stringify(pending));else localStorage.removeItem('angus-skills-v1');}catch{}};
 let loadout=normalizeLoadout(),loadoutKey=null;
 function readLoadout(){
  const {id,profession}=cloud.player||{};
  if(!id)return;
  const legacyKey='angus-skill-slots:'+id,key=profession?legacyKey+':'+profession:legacyKey;
  if(loadoutKey===key)return;
  loadoutKey=key;
  let saved=null,stored=null;
  try{stored=localStorage.getItem(key);saved=JSON.parse((stored??localStorage.getItem(legacyKey))||'null');}catch{}
  loadout=normalizeLoadout(saved).map(id=>id&&((jobSkill(id)?.profession||'')===(profession||''))?id:null);
  if(profession&&!loadout.some(Boolean)&&!stored)loadout=[`job-${profession}-0`,null,null,null];
  closePicker();renderSlots();
 }
 function castSelected(id){if(id==='helper'&&!pending){const picker=$('helperPicker');picker.hidden=!picker.hidden;bar.querySelector('[data-skill="helper"]')?.setAttribute('aria-expanded',String(!picker.hidden));pickerRealm=engine.realm;targetSignature='';paintTargets();if(!picker.hidden)picker.scrollIntoView({block:'nearest',behavior:'smooth'});}else void act('cast',id);}
 function renderSlots(){bar.replaceChildren();for(let slot=0;slot<4;slot++){const s=SKILLS.find(s=>s.id===loadout[slot]),button=document.createElement('button');button.type='button';button.className='skill-shortcut';button.style.setProperty('--skill-color',s?.color||'#97b9b5');button.innerHTML=`<kbd>${SLOT_KEYS[slot].slice(-1)}</kbd><i aria-hidden="true">${s?.glyph||'＋'}</i><span>${s?.name||'空技能格'}<small></small></span>`;button.dataset.slot=String(slot);button.dataset.skill=s?.id||'';button.setAttribute('aria-label',`${SLOT_KEYS[slot].slice(-1)}：${s?.name||'空技能格'}`);button.onclick=()=>{if(s)castSelected(s.id);};if(s?.id==='helper'){button.setAttribute('aria-controls','helperPicker');button.setAttribute('aria-expanded','false');}bar.append(button);}}
 function paintLoadout(){const holder=$('skillLoadout');holder.replaceChildren();for(let slot=0;slot<4;slot++){const label=document.createElement('label');label.textContent=SLOT_KEYS[slot].slice(-1)+' 技能';const select=document.createElement('select');select.setAttribute('aria-label',label.textContent);const empty=document.createElement('option');empty.value='';empty.textContent='空技能格';select.append(empty);for(const s of SKILLS.filter(s=>!s.passive&&(cloud.player?.profession?s.profession===cloud.player.profession:!s.profession))){const option=document.createElement('option');option.value=s.id;option.textContent=s.name+(skillRank(cloud.player,s.id)?'':`（Lv.${s.levels[0]} 解鎖）`);option.disabled=!skillRank(cloud.player,s.id);select.append(option);}select.value=loadout[slot]||'';select.disabled=busy||!!pending;select.onchange=()=>{loadout=assignSkill(loadout,slot,select.value||null);try{localStorage.setItem(loadoutKey,JSON.stringify(loadout));}catch{}closePicker();renderSlots();paintLoadout();paint();};label.append(select);holder.append(label);}}
 renderSlots();
 function sync(){
  const p=cloud.player;if(!p)return;readLoadout();engine.steadyRank=skillRank(p,'steady');engine.playerId=p.id;engine.skillHelper=p.skillHelper;engine.skillClockOffset=offset;
  if(pending&&pending.playerId!==p.id){pending=null;savePending();}
  const level=fishingLevel(p.fishingXp).level;
  if(lastPlayer===p.id&&lastLevel&&level>lastLevel){const unlocked=SKILLS.filter(s=>s.levels[0]>lastLevel&&s.levels[0]<=level);notice(`升到 Lv.${level}！${unlocked.length?'學會 '+unlocked.map(s=>s.name).join('、'):'繼續磨練釣魚技巧。'}`);}
  lastLevel=level;lastPlayer=p.id;
  const key=JSON.stringify([p.id,p.profession,p.jobXp,p.fishingXp,p.skillRanks,p.score,p.isGm,busy,pending]);if(signature===key)return;signature=key;
  $('skillLevel').textContent=p.profession?professionLabel(p):`Lv.${level}`;$('skillXp').textContent=p.profession?`${jobProgress(p.jobXp).current.toLocaleString()} / ${jobProgress(p.jobXp).needed.toLocaleString()} 職業 EXP`:`${p.fishingXp.toLocaleString()} XP`;$('skillBalance').textContent=p.isGm?'∞':p.score.toLocaleString();
  paintLoadout();cards.replaceChildren();
  for(const s of SKILLS.filter(s=>p.profession?(s.passive||s.profession===p.profession):!s.profession)){
   const rank=skillRank(p,s.id),next=rank+1,required=s.levels[rank],price=SKILL_PRICES[rank],card=document.createElement('article');card.className='skill-card'+(!rank?' locked':'');card.style.setProperty('--skill-color',s.color);
   card.innerHTML=`<div class="skill-card-top"><span class="skill-emblem" aria-hidden="true">${s.glyph}</span><div><small>${s.passive?'被動技能':'主動技能'} · Lv.${s.levels[0]} 解鎖</small><h3>${s.name}</h3></div><b>${rank?'Lv.'+rank:'未解鎖'}</b></div><p>${s.summary}</p><div class="skill-ranks">${Array.from({length:5},(_,i)=>`<span class="${i<rank?'earned':''}">${i+1}</span>`).join('')}</div><p class="skill-effect">${skillDescription(s.id,rank||1)}</p><p class="skill-next">${!rank?`角色到 Lv.${s.levels[0]} 免費學會` :rank===5?'已達最高等級':`下一級：${skillDescription(s.id,next)}`}</p>`;
   const button=document.createElement('button');button.className='skill-upgrade';button.type='button';button.disabled=busy||!!pending||!rank||(s.profession||rank===5)||level<required||p.score<price;button.textContent=s.profession?(rank?'已學會 · 在四格技能配置使用':`職業 Lv.${s.levels[0]} 解鎖`):!rank?`Lv.${s.levels[0]} 自動解鎖`:rank===5?'已滿級':`強化 Lv.${next} · ${price.toLocaleString()} Token${level<required?' · 需 Lv.'+required:''}`;button.onclick=()=>void act('upgrade',s.id,next);card.append(button);cards.append(card);
  }
  const retry=$('skillRetry');retry.hidden=!pending;retry.disabled=busy;
 }
 function selectHostile(uid){const f=engine.fish.find(f=>f.uid===uid&&f.hostile);if(!f)return;engine.hostileTargetUid=uid;if(['casting','sinking','bite','fight'].includes(engine.state))engine.escape('已收回釣線，準備對付狂暴生物。');hostileSignature='';paintHostiles();notice('已瞄準狂暴'+SPECIES[f.index].name+'，可使用人物攻擊技能。');}
 function clickHostile(uid){if(busy||!enabled()||engine.paused)return;engine.professionTargetId='';selectHostile(uid);if(engine.hostileTargetUid!==uid)return;if(pending){notice('上次技能結果待確認，請先重試該技能。');return;}if(!['idle','escape'].includes(engine.state))return;readLoadout();const skill=clickAttackSkill(loadout,cloud.player,Date.now()+offset,skillRank);if(skill)void act('cast',skill);else notice('已鎖定目標；已配置的攻擊技能尚未解鎖或仍在冷卻。');}
 function paintHostiles(){
  const panel=$('hostilePanel');if(!panel)return;
  const foes=(engine.fish||[]).filter(f=>f.hostile&&hostileState(f).hp>0&&!engine.skillVictims?.has(f.uid));
  if(!foes.some(f=>f.uid===engine.hostileTargetUid))engine.hostileTargetUid=null;
  panel.hidden=!foes.length;
  const key=JSON.stringify([foes.map(f=>[f.uid,f.hp,f.maxHp]),engine.hostileTargetUid,busy,engine.paused]);if(key===hostileSignature)return;hostileSignature=key;
  $('hostileTargets').replaceChildren();
  for(const raw of foes){const f=hostileState(raw),b=document.createElement('button');b.type='button';b.className='hostile-target';b.setAttribute('aria-pressed',String(f.uid===engine.hostileTargetUid));b.disabled=busy||engine.paused;b.textContent=`${f.uid===engine.hostileTargetUid?'◎ ':''}狂暴${SPECIES[f.index].name} · ${f.hp} / ${f.maxHp}`;b.onclick=()=>selectHostile(f.uid);$('hostileTargets').append(b);}
 }
 function closePicker(){ $('helperPicker').hidden=true;bar.querySelector('[data-skill="helper"]')?.setAttribute('aria-expanded','false'); }
 function paintTargets(){
  if($('helperPicker').hidden)return;
  if(pickerRealm!==engine.realm){closePicker();return;}
  const p=cloud.player,now=Date.now()+offset,rank=skillRank(p,'helper'),cool=(p?.skillCooldowns?.helper||0)>now;
  if(!p||!rank)return closePicker();
  const targets=(engine.remotePlayers||[]).filter(t=>t.id!==p.id&&t.playerId!==p.id&&!t.isGm&&t.realm===engine.realm);
  const bindings=(engine.skillBindings||[]).filter(b=>b.until>now&&b.realm===engine.realm),blocked=busy||!!pending||!enabled()||engine.paused||cool||!['idle','escape'].includes(engine.state);
  const key=JSON.stringify([targets.map(t=>[t.id,t.name,t.equipment]),bindings.map(b=>[b.targetId,b.id]),blocked]);if(key===targetSignature)return;targetSignature=key;
  $('helperPickerRules').textContent=`奴役 ${skillStats('helper',rank).duration} 秒 · 立即代釣，之後每 5 秒 1 尾 · 冷卻 ${skillStats('helper',rank).cooldown} 秒`;
  const list=$('helperTargets');list.replaceChildren();
  if(!targets.length){const empty=document.createElement('p');empty.className='helper-empty';empty.textContent='目前沒有同場目標，等其他玩家或機器人出現後再試。';list.append(empty);return;}
  for(const t of targets){
   const bound=bindings.some(b=>b.targetId===t.id),button=document.createElement('button');button.type='button';button.className='helper-target';button.disabled=blocked||bound;button.setAttribute('aria-label',`奴役 ${t.name}（${t.isBot?'機器人':'線上玩家'}）${bound?'，已被奴役':''}`);
   const portrait=document.createElement('canvas');portrait.width=120;portrait.height=120;portrait.setAttribute('aria-hidden','true');const a=assets();if(a)drawAvatar(portrait.getContext('2d'),a,t.equipment,60,116,112);
   const body=document.createElement('span'),name=document.createElement('strong'),kind=document.createElement('small'),action=document.createElement('b');name.textContent=t.name;kind.textContent=t.isBot?'機器人 · 離線代釣':'線上玩家 · 同場';action.textContent=bound?'已被奴役':'選擇奴役';body.append(name,kind,action);button.append(portrait,body);button.onclick=()=>{closePicker();void act('cast','helper',undefined,t.id);};list.append(button);
  }
 }
 async function act(action,skill,rank,targetId){
  if(busy||!cloud.player||!(action==='upgrade'?upgradeEnabled():enabled())||(action==='cast'&&engine.paused))return;
  if(pending&&pending.playerId!==cloud.player.id){pending=null;savePending();}
  if(action==='cast'&&!pending&&skill==='harpoon'&&!engine.hostileTargetUid){notice('先點畫面上的狂暴生物，或從狂暴目標列選擇。');return;}
  if(action==='cast'&&!pending&&engine.hostileTargetUid&&skill==='helper'){notice('狂暴生物無法被奴役；請使用人物攻擊技能。');return;}
  if(!pending)pending={playerId:cloud.player.id,realm:engine.realm,id:crypto.randomUUID(),action,skill,rank,...(action==='cast'&&engine.hostileTargetUid&&['harpoon','blast','chain','ultimate'].includes(skill)?{targetUid:engine.hostileTargetUid}:{}),...(targetId?{targetId}:{}),...(action==='pulse'?{runId:cloud.player.skillHelper?.id}:{})};
  const attempt={...pending};if(jobSkill(attempt.skill)&&attempt.action==='cast'&&!attempt.jobPrepared){attempt.jobPrepared=true;if(jobSkill(attempt.skill).mode!=='beg'){attempt.targetId??=engine.professionTargetId||undefined;attempt.targetUid??=engine.hostileTargetUid||undefined;}if(jobSkill(attempt.skill).mode==='dash')attempt.x??=Math.max(.08,Math.min(.92,engine.boat.x+.16));pending={...attempt};savePending();}const realm=pending.realm||engine.realm;busy=true;savePending();sync();
  if(action==='cast'){engine.skillCharge={id:skill,x:engine.boat.x,started:engine.time};sound('cast');}
  try{
   const data=await cloud.mutate('skills',attempt);offset=data.now-Date.now();pending=null;savePending();if(data.context?.profession){receiveProfessionEffect(engine,data.context);notice(data.context.message);sound('land');void poll();return;}
   if(attempt.action==='upgrade'){notice(`${SKILLS.find(s=>s.id===attempt.skill).name} 已強化至 Lv.${data.rank}`);sound('land');}
   else if(realm===engine.realm){
    if(data.context?.hostile){receiveHostileHit(engine,data.context,Date.now()+offset);notice(`${SKILLS.find(s=>s.id===attempt.skill).name}命中 · ${data.context.hits.map(h=>'−'+h.damage).join(' / ')}${data.points?' · +'+data.points+' Token':''}`);sound('land');void poll();$('skillStatus').textContent='狂暴戰鬥紀錄已儲存。';return;}
    const results=data.results||[],uids=new Set(results.map(r=>r.uid));
    engine.fish=engine.fish.filter(f=>!uids.has(f.uid));engine.skillVictims??=new Map();for(const uid of uids)engine.skillVictims.set(uid,engine.time+10);
    engine.skillEffects??=[];engine.skillEffects.push({ownerId:cloud.player.id,id:attempt.skill,targets:results,points:data.points,x:engine.boat.x,start:engine.time,pulse:attempt.action==='pulse'});engine.skillEffects=engine.skillEffects.slice(-4);
    engine.swimmers=engine.swimmers.filter(f=>!uids.has(f.uid));for(const key of ['morris','hamilton'])if(uids.has(engine[key]?.uid))engine[key]=null;
    if(data.context?.ended)notice('奴役已解除，目標已離開釣場。');
    if(attempt.action==='cast'){sound(attempt.skill==='helper'?'land':'thunder');lastPulse=Date.now();notice(attempt.skill==='helper'?`已奴役 ${data.context?.targetName||'目標'}！代釣所得 Token 歸你。`:`${SKILLS.find(s=>s.id===attempt.skill).name} · ${results.length} 尾 · ${data.points>=0?'+':''}${data.points.toLocaleString()} Token`);}
    void poll();
   }
   $('skillStatus').textContent='技能紀錄已儲存。';
  }catch(error){
   if([400,401,403,409].includes(error.status)){pending=null;savePending();}
   $('skillStatus').textContent=error.message;notice(error.message);
  }finally{engine.skillCharge=null;busy=false;sync();paint();}
 }
 function paint(){
  const p=cloud.player;if(!p)return;const now=Date.now()+offset;
  for(const b of bar.children){if(!b.dataset.skill){setChanged(b,'disabled',true);setChanged(b.querySelector('small'),'textContent','研習中配置');continue;}const id=b.dataset.skill,rank=skillRank(p,id),cool=Math.max(0,Math.ceil(((p.jobCooldowns?.[id]||p.skillCooldowns?.[id]||0)-now)/1000)),s=SKILLS.find(s=>s.id===id),isRetry=pending?.skill===id,activeHelper=id==='helper'&&(p.skillHelper?.until||0)>now;
   setChanged(b,'disabled',busy||!enabled()||engine.paused||(!isRetry&&(!rank||cool>0||activeHelper||!!pending))||!['idle','escape'].includes(engine.state));
   setChanged(b.querySelector('small'),'textContent',isRetry?'重試上次操作':!rank?`Lv.${s.levels[0]} 解鎖`:cool?`${cool} 秒`:activeHelper?'奴役中':`Lv.${rank} · 就緒`);
  }
  const helper=p.skillHelper,remaining=helper?.targetId&&helper?.realm===engine.realm?Math.max(0,Math.ceil(((helper?.until||0)-now)/1000)):0;
  const bindings=(engine.skillBindings||[]).filter(b=>b.realm===engine.realm&&b.until>now),own=bindings.find(b=>b.casterId===p.id),incoming=bindings.find(b=>b.targetId===p.id);
  setChanged($('helperStatus'),'textContent',own?`◈ 奴役 ${own.targetName} · 剩餘 ${Math.max(0,Math.ceil((own.until-now)/1000))} 秒 · 已代釣 +${own.totalPoints.toLocaleString()} Token`:'釣竿漁獲獲得 XP · 技能捕獲獲得 Token');
  setChanged($('enslavedStatus'),'hidden',!incoming);if(incoming)setChanged($('enslavedStatus'),'textContent',`◈ 你被 ${incoming.casterName} 奴役了 · 剩餘 ${Math.ceil((incoming.until-now)/1000)} 秒 · 正在替對方代釣，你仍可操作。`);
  paintTargets();paintHostiles();
  if(remaining&&!busy&&!pending&&enabled()&&!engine.paused&&!document.hidden&&Date.now()-lastPulse>=5000){lastPulse=Date.now();if(now>=helper.started+5000)void act('pulse','helper');}
 }
 $('helperPickerClose').onclick=closePicker;
 $('skillsButton').onclick=()=>{sync();open('skillsDialog');};$('skillRetry').onclick=()=>{if(pending)void act(pending.action,pending.skill,pending.rank);};
 function handleKey(event){const slot=skillKeySlot(event);if(slot<0||document.hidden||document.querySelector('dialog[open]')||event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return false;paint();const button=bar.children[slot];event.preventDefault();if(button&&!button.disabled)button.click();return true;}
 return {sync,paint,selectHostile,clickHostile,handleKey,castPvp:targetId=>{
  if(pending&&pending.skill!=='pvp-strike'){notice('請先確認上一筆技能結果。');return;}
  void act('cast','pvp-strike',undefined,targetId);
 },get busy(){return busy;}};
}

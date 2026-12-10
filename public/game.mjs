import {paintSupplyPortrait} from './supply-portrait.mjs';
import {initSuggestions} from './suggestions-ui.mjs';
import {initCompanies} from './companies-ui.mjs';
import {initPlayerTrading} from './player-trading-ui.mjs';
import {shouldShowCatchResult} from './catch-result-policy.mjs';
import {initPetLoot} from './pet-loot-ui.mjs';
import {initRobbery} from './robbery-ui.mjs';
import {initBackpack} from './backpack-ui.mjs';
import {initProfessions} from './professions-ui.mjs';
import {professionAllowed,professionById,professionLabel,jobProgress} from './professions.mjs';
import {initStocks} from './stocks-ui.mjs';
import {initAuctions} from './auctions-ui.mjs';
import {graphicsMode} from './graphics-quality.mjs';
import {drawTrollFace} from './face-art.mjs';
import {drawJourneyPortrait} from './journey-costumes.mjs';
import {initStickyHand} from './sticky-hand.mjs';
import {initPets} from './pets-ui.mjs';
import {initCapture} from './capture-ui.mjs';
import {initAccountEntry} from './account-entry.mjs';
import {initAxeStory} from './axe-story.mjs';
import {playWaterPlop} from './axe-audio.mjs';
import {AXES,isAxe} from './axe-rules.mjs';
import {quantityPicker} from './quantity-picker.mjs';
import {initNukeWeapon} from './nuke-weapon.mjs';
import {initAutoFishing} from './auto-fishing.mjs';
import {initSkills} from './skills-ui.mjs';
import {premiumShopMarkup,premiumArt} from './premium-shop.mjs';
import {equipmentBonus,fishingLevel} from './xp-equipment.mjs';
import './browser-compat.mjs';
import {initGm,resourceLabel,canCachePlayer} from './gm.mjs';
import {StormCast} from './storm-cast.mjs';
import {BombCast} from './bomb-cast.mjs';
import {EntryProgress,initEntry} from './entry.mjs';
import {loadGameAssets} from './game-assets.mjs';
import {FrameClock,setChanged,setAttributeChanged,setStyleChanged} from './performance.mjs';
import {bindPageLifecycle} from './page-lifecycle.mjs';
import {initArcade,BOSSES} from './arcade-entry.mjs';
import {createCinematics} from './cinematics.mjs';
import {initDragonSocial} from './dragon-social.mjs';
import {initQuests} from './quests.mjs';
import {Multiplayer} from './multiplayer.mjs';
import {drawAvatar} from './wardrobe.mjs';
import {SHOP_ITEMS,shopItem,stormCharges,MAX_PURCHASE_QUANTITY} from './catalog.mjs';
import {FishingEngine,tensionZone,MAP_SCENES,TRAVEL_SCENES,habitatName,isMap,validRealm,SPECIES,AKATSUKI,isDragonBall,isMonster,isUltra,SWIMMERS,JUNK_TYPES,JUNK_PENALTY,TREASURE,SUPER_SWIMMER_PENALTY,BLUE_SWIMMER_REWARD,clamp,isSwimmer,isJunk,isPenalty,isTreasure,isBlue,swimmerForm,targetInfo,applyCatchToRecord} from './engine.mjs';
import {GameCloud} from './cloud.mjs';
import {GameRenderer} from './render.mjs';
import {initMusic} from './music.mjs';
initMusic();
const $=id=>document.getElementById(id);
const text=(id,value)=>setChanged($(id),'textContent',String(value));
let graphicsId='standard';try{const saved=localStorage.getItem('angus-graphics-v1');if(['power','standard','high'].includes(saved))graphicsId=saved;}catch{}
const gameClock=new FrameClock(graphicsMode(graphicsId).fps);gameClock.maxDt=.1;let wasPaused=true;
const STORE_KEY='little-fishing-bay-v1';
const emptySave=()=>({fishingXp:0,goldAxes:0,silverAxes:0,nukes:0,bombs:0,hands:0,renameCards:0,pistols:0,score:0,total:0,fish:{},sound:false,treasures:0,realm:'sunny',earned:0,stormUses:0,inventory:[],equipment:{},caught:{},dragonMask:0,summons:0});
let save=emptySave(),storageAvailable=true;
try{const raw=JSON.parse(localStorage.getItem(STORE_KEY)||'null');if(raw&&typeof raw==='object'){save.sound=raw.sound===true;save.realm=validRealm(raw.realm)?raw.realm:'sunny';save.treasures=Number.isSafeInteger(raw.treasures)?Math.max(0,raw.treasures):0;save.score=Number.isFinite(raw.score)?clamp(Math.floor(raw.score),0,1e12):0;save.total=Number.isFinite(raw.total)?clamp(Math.floor(raw.total),0,1e9):0;for(const s of SPECIES){const f=raw.fish?.[s.id];if(f&&Number.isFinite(f.count)&&f.count>0&&Number.isFinite(f.best)&&f.best>0)save.fish[s.id]={count:clamp(Math.floor(f.count),1,1e9),best:clamp(f.best,s.weight[0],s.weight[1])};}}}catch{storageAvailable=false;}
let persistedSave='';
function persist(){if(!canCachePlayer(save))return;try{const serialized=JSON.stringify(save);if(serialized!==persistedSave){localStorage.setItem(STORE_KEY,serialized);persistedSave=serialized;}}catch{storageAvailable=false;}}
const readPending=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch{return null;}};
const writePending=(k,v)=>{try{if(v)localStorage.setItem(k,JSON.stringify(v));else localStorage.removeItem(k);}catch{}};
let pendingBomb=readPending('angus-bomb-v1');
let pendingPurchase=readPending('angus-purchase-v1'),pendingRename=readPending('angus-rename-v1'),broadcastKey='',broadcastBusy=false;
let chestAnimation=null,chestResult=null,pendingTravel=null,presentedRealm=null;
let pendingChest=false,deferredTreasure=null,lastRanking=null,selectedTarget=null,pendingShot=null,shotBusy=false,noticeItems=[];
try{pendingShot=JSON.parse(localStorage.getItem('angus-shot-v1')||'null');}catch{}
let professions,backpack;
let ready=false,renderer=null,manualPause=false,assets=null,audioContext=null,toastTimer=null,spaceHeld=false,entryRequired=true,profileReady,lastBurstNotice=-10,actionBusy=false,shopCategory="premium",premiumCategory="boat";
let skills=null,nuclear=null,axeStory=null,capture=null,pets=null;
const engine=new FishingEngine({onEvent:handleEvent});
let confirmedSummons=null,deferredDragon=false;
const cinematics=createCinematics(()=>assets,syncPause,sound);
const cloud=new GameCloud({
  onRecord(record){if(renderer&&JSON.stringify(save.equipment)!==JSON.stringify(record.equipment||{}))renderer.needsRedraw=true;const n=cloud.player?.summons??record.summons??0;if(confirmedSummons!==null&&n>confirmedSummons){if(pendingBomb||engine.bombCharge||engine.bombEffect)deferredDragon=true;else cinematics.play('dragon');}confirmedSummons=n;Object.assign(save,{fakeNews:record.fakeNews||0,stockBottles:record.stockBottles||0,robberyCards:record.robberyCards||0,profession:record.profession||'',jobXp:record.jobXp||0,challengeLetters:record.challengeLetters||0,professionChangeCards:record.professionChangeCards||0,redPotions:record.redPotions||0,petRedPotions:record.petRedPotions||0,petCandy:record.petCandy||0,rebirthCards:record.rebirthCards||0,ballBasic:record.ballBasic||0,ballGreat:record.ballGreat||0,ballUltra:record.ballUltra||0,ballMaster:record.ballMaster||0,deadBranches:record.deadBranches||0,petSaleCards:record.petSaleCards||0,fishingXp:record.fishingXp||0,skillRanks:record.skillRanks||{},skillCooldowns:record.skillCooldowns||{},skillHelper:record.skillHelper||{},isGm:record.isGm===true,maps:record.maps||0,offlineTotal:record.offlineTotal||0,goldAxes:record.goldAxes||0,silverAxes:record.silverAxes||0,nukes:record.nukes||0,bombs:record.bombs||0,hands:record.hands||0,stickyHands:record.stickyHands||0,renameCards:record.renameCards||0,pistols:record.pistols||0,score:Math.max(0,record.score),total:record.total,fish:record.fish,treasures:record.treasures||0,realm:record.realm||'sunny',earned:record.earned||0,stormUses:record.stormUses||0,inventory:record.inventory||[],equipment:record.equipment||{},caught:record.caught||{},dragonMask:record.dragonMask||0,summons:record.summons||0});engine.equipment={...save.equipment};engine.profession=record.profession;engine.professionLevel=jobProgress(record.jobXp).level;engine.professionName=professionLabel(record);$('playerName').textContent=professionLabel(record);persist();updateStats();syncRealm();gm.paint();skills?.sync();if($('shopDialog').open)buildShop();},
  onStatus(message){$('saveNote').textContent=message;},
  onRanking:renderRanking,
  onAxe(encounter){room.claim=null;engine.reset();axeStory?.receive(encounter);},
  onShared(result,error){room.claim=null;void quests.refresh();if(result){if(entryRequired||!assets){deferredTreasure=result;return;}engine.result=result;engine.setState('result');handleEvent({type:'caught',result});}else{axeStory?.failed(error);engine.reset();toast(error);}},
  onTreasure(treasure){const result={kind:'treasure',index:0,version:2,resolved:true,...treasure,stolen:treasure.outcome==='rick'};pendingChest=false;if(entryRequired||!assets){deferredTreasure=result;return;}engine.result=result;engine.setState('result');handleEvent({type:'caught',result});syncPause();},
  onIdentity(player){gm.paint();if(confirmedSummons===null)confirmedSummons=player.summons||0;$('playerName').textContent=professionLabel(player);$('nameInput').value=player.name;$('nameInput').readOnly=true;$('nameHint').textContent='已保存的玩家名稱；改名請使用商城的改名卡。';}
});
const stormCast=new StormCast(engine,payload=>cloud.mutate('storm',payload));
const bombCast=new BombCast(engine,payload=>cloud.mutate('bomb',payload),{pending:pendingBomb,persist(value){pendingBomb=value;writePending('angus-bomb-v1',value);}});
const room=new Multiplayer(engine,cloud,{enabled:()=>ready&&!entryRequired,notice:toast});
skills=initSkills(cloud,engine,{upgradeEnabled:()=>ready&&!entryRequired&&!actionBusy&&!shotBusy&&!pendingChest&&!stormCast.pending&&!pendingBomb,enabled:()=>ready&&!entryRequired&&!skills?.busy&&!actionBusy&&!shotBusy&&!pendingChest&&!stormCast.pending&&!pendingBomb&&!engine.stormTime&&!engine.bombCharge&&!engine.bombEffect&&!engine.special&&!document.getElementById('arcadeDialog')?.open,open:openDialog,notice:toast,sound,poll:()=>room.poll(),assets:()=>assets});
const dungeon=initArcade(cloud,{enabled:()=>ready&&!entryRequired&&!skills?.busy&&!actionBusy&&!stormCast.pending&&!pendingBomb&&!engine.bombCharge&&!engine.bombEffect&&!pendingChest,pause:syncPause,assets:()=>assets,equipment:()=>save.equipment,notice:toast,sound,onEnter(){room.release();engine.reset();syncPause();}});
const quests=initQuests(cloud,{enabled:()=>ready&&!entryRequired&&!stormCast.pending&&!pendingBomb&&!engine.bombCharge&&!engine.bombEffect,open:openDialog,notice:toast});
const autoFishing=initAutoFishing(engine,{
 notice:toast,
 send:(action,mode)=>cloud.mutate('auto',{id:crypto.randomUUID(),client:room.client,action,mode}),
 background:mode=>{if(!cloud.player)return;const body={id:crypto.randomUUID(),client:room.client,action:'background',mode};try{navigator.sendBeacon('/api/auto',new Blob([JSON.stringify(body)],{type:'application/json'}));}catch{void cloud.request('auto',{method:'POST',body:JSON.stringify(body),keepalive:true}).catch(()=>{});}},
 canStart:()=>ready&&!entryRequired&&!!cloud.player&&!document.getElementById('arcadeDialog')?.open,
 context:()=>({available:ready&&!entryRequired&&!document.hidden&&!manualPause&&!skills?.busy&&!actionBusy&&!shotBusy&&!pendingChest&&!chestAnimation&&!cloud.flushing&&!document.querySelector('dialog[open]:not(#catchDialog)')&&!document.querySelector('.cinematic-overlay'),connected:room.realm===engine.realm&&Date.now()-room.lastSync<5000,resultReady:$('catchDialog').open&&engine.state==='result'&&!pendingChest,questIndex:quests.current?.state==='active'?quests.current.target:undefined,finishResult(){ $('catchDialog').close();engine.reset();syncPause(); }})
});
const petLoot=initPetLoot(cloud,engine,room,{notice:toast,enabled:()=>ready&&!entryRequired&&!engine.paused&&!actionBusy&&!pendingChest&&!chestAnimation&&!document.querySelector('dialog[open]')&&!document.querySelector('.cinematic-overlay')});
const gm=initGm(cloud,{open:openDialog,enabled:()=>ready&&!entryRequired&&!skills?.busy&&!actionBusy&&!shotBusy&&!stormCast.pending&&!pendingBomb&&!engine.bombCharge&&!engine.bombEffect&&!pendingChest&&!document.getElementById('dungeonDialog')?.open&&!document.getElementById('arcadeDialog')?.open,
 setBusy(value){actionBusy=value;syncPause();},
 beforeSwitch(){if(capture?.busy)throw new Error('請等這次捕捉確認完成。');if(axeStory?.active)throw new Error('請先完成海中女神的劇情，再切換帳號或地圖。');if([pendingPurchase,pendingRename,pendingShot,nuclear?.pending].some(item=>item?.playerId===cloud.player?.id))throw new Error('請先重試確認待處理的購買、改名、開槍或核彈，再切換帳號／地圖。');autoFishing.stop();room.release();engine.reset();room.rows=[];room.lastSync=0;},
 onRealm(){void room.poll();},notice:toast});
nuclear=initNukeWeapon(cloud,{enabled:()=>ready&&!entryRequired&&!skills?.busy&&!actionBusy&&!shotBusy&&!stormCast.pending&&!pendingBomb&&!engine.bombCharge&&!engine.bombEffect&&!pendingChest,
 open:openDialog,cinematics,equipment:()=>save.equipment,notice:toast,broadcast:refreshBroadcasts});
axeStory=initAxeStory(cloud,{enabled:()=>ready&&!entryRequired,open:openDialog,cinematics,equipment:()=>save.equipment,notice:toast,onFinish(){engine.reset();syncPause();void room.poll();}});
const stickyHand=initStickyHand(cloud,{aim:()=>openTargeting('sticky'),enabled:()=>ready&&!entryRequired,open:openDialog,notice:toast,refresh:()=>room.poll()});
const robbery=initRobbery(cloud,{enabled:()=>ready&&!entryRequired&&!actionBusy,open:openDialog,notice:toast});
initStocks(cloud,{enabled:()=>ready&&!entryRequired&&!actionBusy,open:openDialog,notice:toast});
initAuctions(cloud,{enabled:()=>ready&&!entryRequired&&!actionBusy,open:openDialog,notice:toast,assets:()=>assets,onListed:()=>void refreshBroadcasts()});
professions=initProfessions(cloud,engine,room,{enabled:()=>ready&&!entryRequired&&!actionBusy,open:openDialog,assets:()=>assets,notice:toast,attack:targetId=>{syncPause();skills.castPvp(targetId);}});
backpack=initBackpack(cloud,{enabled:()=>ready&&!entryRequired&&!actionBusy&&!skills?.busy,open:openDialog,activate(itemId){syncPause();updatePowerUI();
 const weapon={'pistol':'pistolButton','sticky-hand':'stickyButton','depth-bomb':'bombButton','dead-branch':'branchButton','nuke':'nukeButton'}[itemId];if(weapon){if($(weapon).disabled){toast('目前狀態無法使用此道具，請先結束動作或解除暫停。');return;}$(weapon).click();return;}
 if(itemId.startsWith('capture-')){$('captureButton').click();return;}
 if(['rebirth-card','pet-candy','gold-axe','silver-axe'].includes(itemId)){pets.open();return;}
 if(itemId==='robbery-card'){robbery.open(true);return;}
 if(itemId==='challenge-letter'){professions.openPvp();return;}
 if(itemId==='profession-change-card'){professions.openChange();return;}
 if(itemId==='pet-sale-card'){$('auctionsButton').click();return;}
 if(itemId==='map'){openDialog('questDialog');void quests.refresh();return;}
 if(itemId==='rename-card'){openRename();return;}
 if(itemId==='third-hand'){$('dragonSocialButton').click();return;}
 toast('請從對應的寵物或道具頁面使用。');
},used(value){engine.playerHealth={...engine.playerHealth,...value.health};engine.petBattleDirty=true;renderer&&(renderer.needsRedraw=true);toast(value.outcome.message);void room.poll();}});
pets=initPets(cloud,engine,room,{enabled:()=>ready&&!entryRequired,assets:()=>assets,open:openDialog,notice:toast,sound});
capture=initCapture(cloud,engine,room,{enabled:()=>ready&&!entryRequired&&!skills?.busy&&!actionBusy&&!shotBusy&&!pendingChest&&!pendingBomb&&!stormCast.pending&&!axeStory?.active&&!document.getElementById('arcadeDialog')?.open,assets:()=>assets,open:openDialog,stopFishing:()=>autoFishing.stop(),sound,shop(){shopCategory='capture';for(const tab of document.querySelectorAll('[data-category]'))tab.setAttribute('aria-pressed',String(tab.dataset.category===shopCategory));buildShop();openDialog('shopDialog');}});
const dragonSocial=initDragonSocial(cloud,{enabled:()=>ready&&!entryRequired,open:openDialog,notice:toast,broadcast:refreshBroadcasts,inventory(me){save.dragonMask=me.dragonMask;save.hands=me.hands;if(cloud.player){cloud.player.dragonMask=me.dragonMask;cloud.player.hands=me.hands;}persist();updateStats();},summon(index){const result={kind:'dragonball',index,resolved:true,summoned:true,points:100000,big:true};engine.result=result;engine.setState('result');handleEvent({type:'caught',result});}});
function playTravel(data,onFinish){
  if($('questDialog').open)$('questDialog').close();
  sound('land');cinematics.play('travel',data,undefined,onFinish);syncPause();
}
function finishChest(){
  chestAnimation=null;const result=chestResult;chestResult=null;
  const show=()=>{if(result)handleEvent({type:'caught',result:{...result,animated:true}});else if(pendingChest)openDialog('catchDialog');};
  if(pendingTravel){const travel=pendingTravel;pendingTravel=null;playTravel(travel,show);}else show();
}
function syncRealm(){
  if(presentedRealm!==null&&presentedRealm!==save.realm&&!entryRequired&&assets){
    const scene=TRAVEL_SCENES.find(s=>s.id===save.realm),travel={from:presentedRealm,to:save.realm,fromName:habitatName(presentedRealm),name:scene?.name||habitatName(save.realm),motto:scene?.motto||''};
    if(pendingChest||chestAnimation)pendingTravel=travel;else playTravel(travel);
  }
  presentedRealm=save.realm;
  if(renderer&&engine.realm!==save.realm)renderer.needsRedraw=true;
  engine.setRealm(save.realm);const hell=engine.realm==='hell';document.body.dataset.realm=engine.realm;
  const scene=MAP_SCENES.find(s=>s.id===engine.realm);
  $('realmName').textContent=scene?.name||(hell?'地獄釣場':'晴日海灣');$('realmEnglish').textContent=scene?.english||(hell?'Inferno Bay':'Sunny Bay');
  $('habitatSummary').textContent=engine.realm==='sunny'?'18 種經典生物 · 晴日海灣限定':'3 種專屬生物 ＋ 1 位當地魚王';
  $('realmMotto').textContent=scene?.motto||(hell?'小心熔岩，也小心大魚':'慢慢來，魚會上鉤的');
}
let paintedRanking='',targetTool='pistol';
function renderRanking(data){
  if(data){
    lastRanking=data;
    const signature=JSON.stringify([data,cloud.player?.id,!!save.pistols,shotBusy,targetTool,save.stickyHands,save.realm]);
    if(signature===paintedRanking)return;
    paintedRanking=signature;
  }else paintedRanking='';
  const board=data?.levels||data;
  for(const rule of document.querySelectorAll('.ranking-rule'))rule.textContent='依累積 XP 排名 · 轉職不歸零';
  for(const [listId,stateId,meId] of [['rankingList','rankingState','myRank'],['mobileRankingList','mobileRankingState','mobileMyRank']]){
    const list=$(listId),state=$(stateId),me=$(meId);
    if(!data){state.textContent='暫時無法更新，請重新整理排行榜。';continue;}
    if(!board){list.replaceChildren();me.hidden=true;state.textContent='等級排行正在準備，請按更新排行榜。';continue;}
    list.replaceChildren();
    for(const entry of board.entries){
      const row=document.createElement('li');row.classList.toggle('is-me',entry.id===cloud.player?.id);
      const rank=document.createElement('span'),name=document.createElement('span'),points=document.createElement('strong');
      rank.className='rank-number';rank.textContent=String(entry.rank).padStart(2,'0');name.className='rank-name';name.textContent=entry.name;name.title=entry.name;
      points.className='rank-points';points.textContent=`Lv.${entry.level}`;row.append(rank,name,points);
      {const xp=document.createElement('small');xp.className='rank-xp';xp.textContent=`${entry.profession?professionById(entry.profession)?.name+' Lv.'+entry.jobLevel+' · ':''}${entry.fishingXp.toLocaleString()} 累積 XP`;row.append(xp);}
      const dragons=document.createElement('div'),summary=document.createElement('span'),balls=document.createElement('div'),mask=Number(entry.dragonMask)||0,stars=Array.from({length:7},(_,i)=>i+1).filter(star=>mask&(1<<(star-1)));
      dragons.className='rank-dragons';summary.className='rank-dragon-summary';summary.textContent=`龍珠 ${stars.length} / 7`;balls.className='rank-dragon-balls';balls.setAttribute('aria-label',`${entry.name} 持有${stars.length?stars.join('、')+' 星龍珠':'零顆龍珠'}`);
      for(let star=1;star<=7;star++){const ball=document.createElement('span'),held=!!(mask&(1<<(star-1)));ball.className=held?'held':'';ball.textContent=star+'★';ball.title=`${star} 星：${held?'持有':'未持有'}`;ball.setAttribute('aria-label',ball.title);balls.append(ball);}
      dragons.append(summary,balls);row.append(dragons);if(targetTool==='sticky'){const map=document.createElement('small');map.className='rank-xp';map.textContent=habitatName(entry.realm||'sunny');row.append(map);}if(entry.id!==cloud.player?.id){const shoot=document.createElement('button');shoot.className='rank-shoot';shoot.textContent=targetTool==='sticky'?(entry.realm===save.realm?'已在同圖':'黏黏手瞄準'):'瞄準';shoot.setAttribute('aria-label',`使用${targetTool==='sticky'?'黏黏手':'手槍'}瞄準 ${entry.name}`);shoot.disabled=targetTool==='sticky'?(!save.isGm&&!save.stickyHands)||entry.realm===save.realm:!save.pistols||shotBusy;shoot.addEventListener('click',()=>{if(targetTool==='sticky'){if($('rankingDialog').open)$('rankingDialog').close();stickyHand.select(entry);}else selectShot(entry);});row.append(shoot);}list.append(row);
    }
    state.textContent=board.entries.length?'每 15 秒更新 · 前 20 名':'還沒有人上榜，來釣第一尾吧！';
    me.hidden=!board.me;me.textContent=board.me?`你目前第 ${board.me.rank} 名 · Lv.${board.me.level} · ${board.me.fishingXp.toLocaleString()} XP`:'';
  }
}
function sound(kind){if(!save.sound)return;try{audioContext??=new(window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume();if(kind==='water-plop'){playWaterPlop(audioContext);return;}if(kind==='thunder'){const buffer=audioContext.createBuffer(1,audioContext.sampleRate*2,audioContext.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2);const noise=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),gain=audioContext.createGain();noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=420;gain.gain.value=.24;noise.connect(filter);filter.connect(gain);gain.connect(audioContext.destination);noise.onended=()=>{noise.disconnect();filter.disconnect();gain.disconnect();};noise.start();return;}const notes={'capture-drop':[110,72],'capture-shake':[180,240],thunder:[60,42,30,35,25],cast:[330,240],bite:[660,880,990],land:[440,554,659,880],escape:[300,220],tap:[480]}[kind]||[440];notes.forEach((frequency,i)=>{const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();oscillator.type=kind==='cast'?'sine':'triangle';oscillator.frequency.setValueAtTime(frequency,audioContext.currentTime+i*.11);gain.gain.setValueAtTime(0,audioContext.currentTime+i*.11);gain.gain.linearRampToValueAtTime(.06,audioContext.currentTime+i*.11+.015);gain.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+i*.11+.2);oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};oscillator.start(audioContext.currentTime+i*.11);oscillator.stop(audioContext.currentTime+i*.11+.22);});}catch{/* Audio is optional on browsers without Web Audio. */}}
function refreshSound(){const button=$('soundButton');button.setAttribute('aria-pressed',String(save.sound));button.setAttribute('aria-label',save.sound?'關閉音效':'開啟音效');button.title=save.sound?'關閉音效':'開啟音效';button.querySelector('use').setAttribute('href',save.sound?'#i-sound':'#i-mute');}
function collectionKeys(){return [
 ...SPECIES.filter(s=>!s.retired||save.caught?.[`fish:${s.id}`]).map(s=>`fish:${s.id}`),
 ...['normal','gold','blue','ultra'].flatMap(f=>SWIMMERS.map((_,i)=>`swimmer:${i}:${f}`)),
 'akatsuki:jiarong','akatsuki:morris','angus','visitor:0','visitor:1','rick',
 ...BOSSES.map((_,i)=>`boss:${i}`),...JUNK_TYPES.map((_,i)=>`junk:${i}`),'map','treasure',
 ...['axe:0','axe:1','sea-goddess'].filter(key=>save.caught?.[key]),
 ...Array.from({length:7},(_,i)=>`dragonball:${i}`)
 ];}
function updateStats(){
  const baseLevel=fishingLevel(save.fishingXp),jp=jobProgress(save.jobXp),level=save.profession?{...jp,progress:jp.needed?jp.current/jp.needed:1}:baseLevel;text('fishingLevel',`${save.profession?professionById(save.profession).name+' ':''}Lv.${level.level}`);text('fishingXp',level.needed===0?'經驗已滿':`${level.current.toLocaleString()} / ${level.needed.toLocaleString()} XP`);text('fishingBonus',`裝備 +${equipmentBonus(save)}%`);$('fishingProgress').value=level.progress*100;

  text('goldAxeCount',save.goldAxes||0);text('silverAxeCount',save.silverAxes||0);$('axeInventory').hidden=!(save.goldAxes>0||save.silverAxes>0);
  text('offlineTotal',(save.offlineTotal||0).toLocaleString());text('offlineFish',Math.floor((save.offlineTotal||0)/50));
  text('branchCount',resourceLabel(save,'deadBranches'));text('stickyCount',resourceLabel(save,'stickyHands'));text('bombCount',resourceLabel(save,'bombs'));text('handCount',resourceLabel(save,'hands'));text('pistolCount',resourceLabel(save,'pistols'));
  if(lastRanking)renderRanking(lastRanking);
  text('score',resourceLabel(save,'score'));$('score').classList.toggle('negative-score',save.score<0);text('catchCount',save.total.toLocaleString());
  const keys=collectionKeys(),unlocked=keys.filter(k=>save.caught?.[k]).length;
  text('bookCount',`${unlocked} / ${keys.length}`);text('collectionTotal',`${unlocked} / ${keys.length}`);updateDragonInventory();
}
function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2800);}
function syncPause(){const modal=!!document.querySelector('dialog[open]');engine.paused=entryRequired||manualPause||modal||document.hidden||((actionBusy||!!stormCast.pending||!!pendingBomb)&&!engine.stormCharge&&!engine.bombCharge);engine.setHolding(false);spaceHeld=false;engine.clearInputs();clearBoatButtons();$('actionButton').classList.remove('holding');$('pauseScreen').hidden=!manualPause;document.body.classList.toggle('has-dialog',modal);if(renderer)renderer.needsRedraw=true;}
function openDialog(id){if(!$(id).open)$(id).showModal();syncPause();}
function closeDialog(dialog){if(dialog.id==='catchDialog'&&pendingChest)return;dialog.close();}
for(const dialog of document.querySelectorAll('dialog')){dialog.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>closeDialog(dialog)));dialog.addEventListener('close',()=>{if(dialog.id==='catchDialog'&&engine.state==='result')engine.reset();syncPause();});dialog.addEventListener('click',event=>{if(event.target!==dialog||['entryDialog','arcadeDialog','dungeonDialog','axeDialog','petEvolutionDialog'].includes(dialog.id))return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeDialog(dialog);});}
function handleEvent(event){
  if(event.type==='bomb-drop')sound('cast');
  if(event.type==='bomb-blast'){sound('thunder');renderer?.burst(event.x,.3,'#c6fbff',24);}
  if(event.type==='bomb-end'&&deferredDragon){deferredDragon=false;cinematics.play('dragon');}
  if(!engine.sharedWorld&&(event.type==='visitor-net'||event.type==='special-cast')&&event.uids)room.clear(event.uids);
  if(event.type==='state'&&event.state==='escape')room?.release();
  if(event.type==='state'){
    setInterface(event.reason);
    if(event.state==='casting'){sound('cast');renderer?.burst(engine.hook.x,.31,'#ecfffa',14);}
    if(event.state==='escape'){sound('escape');renderer?.burst(engine.hook.x,engine.hook.y,'#c3f4ef',9);}
    if(event.state==='fight')renderer?.burst(engine.hook.x,engine.hook.y,'#fff1b1',13);
  }
  if(event.type==='bite'){sound(isBlue(engine.target)?'bite':event.swimmer||event.junk?'escape':'bite');if(navigator.vibrate)navigator.vibrate(70);}
  if(event.type==='land'){const penalty=isPenalty(event.result);sound(penalty||event.result.stolen?'escape':'land');renderer?.burst(engine.hook.x,.33,event.result.stolen?'#c7d9ff':penalty?'#ffd1a3':'#fff2bb',24);}
  if(event.type==='caught'){
    const result=event.result,guest=isSwimmer(result),junk=isJunk(result),treasure=isTreasure(result),penalty=isPenalty(result),blue=isBlue(result),form=swimmerForm(result);
    if(isAxe(result)){if(!result.resolved){axeStory.waiting(result);cloud.enqueue(result);}return;}
    if(result.shared&&!result.resolved){cloud.enqueue(result);toast('漁獲確認中，Token 由伺服器結算…');return;}
    if(result.kind==='bottle'){engine.reset();toast('釣到瓶中信！已存入背包，點選可發布股市消息。');syncPause();return;}
    if(treasure&&result.version===2&&result.resolved&&!result.animated){
      if($('catchDialog').open)$('catchDialog').close();chestResult=result;
      if(chestAnimation&&!chestAnimation.closed)chestAnimation.resolve(result);
      else chestAnimation=cinematics.play('chest',result,undefined,finishChest);
      syncPause();return;
    }
    if(treasure&&result.version===2&&!result.resolved){
      pendingChest=true;$('catchDialog').classList.remove('summon-result','penalty-result','stolen-result','blue-result');$('catchDialog').classList.add('treasure-result');$('newBadge').hidden=true;$('resultEyebrow').textContent='OPENING YOUR CHEST';$('resultName').textContent='寶箱正在開啟…';$('resultRarity').textContent='神祕寶箱';$('catchCaption').textContent='寶箱裡藏著未知的驚喜，開啟後才會揭曉。連線不穩時可重試，結果不會重抽。';$('resultWeightLabel').textContent='狀態';$('resultWeight').textContent='等待開箱';$('resultPoints').textContent='—';$('againButton').textContent='重試開箱';paintSprite($('resultFish'),assets.chests[0]);chestAnimation=cinematics.play('chest',{pending:true},undefined,finishChest);cloud.enqueue(result);return;
    }
    const flags=result.resolved?{isNew:result.isNewFish===true,isRecord:false}:applyCatchToRecord(save,result);
    $('againButton').textContent='再釣一竿';
    $('catchDialog').classList.toggle('summon-result',isDragonBall(result)&&result.summoned);
    persist();updateStats();syncRealm();if(!result.resolved)cloud.enqueue(result);
    if(isMap(result)){engine.reset();toast(`抵達：${habitatName(save.realm)}`);return;}
    if(!shouldShowCatchResult(result,flags)){engine.reset();syncPause();void cloud.flush().then(()=>cloud.refreshRanking());return;}
    $('catchDialog').classList.toggle('penalty-result',penalty);
    $('catchDialog').classList.toggle('treasure-result',treasure);
    $('catchDialog').classList.toggle('stolen-result',treasure&&result.stolen);
    $('catchDialog').classList.toggle('blue-result',blue);
    $('newBadge').hidden=penalty||treasure||!flags.isNew;
    $('resultWeightLabel').textContent=guest||junk?'這次釣到':treasure?'發現地點':'這尾重量';
    $('resultPointsLabel').textContent=penalty?'Token變化':'獲得Token';
    if(isMap(result)){
      const scene=TRAVEL_SCENES[result.index];
      $('resultEyebrow').textContent='ANOTHER WORLD AWAITS';$('resultName').textContent='地圖打開了傳送門！';
      $('resultRarity').textContent='異世界地圖';$('resultRarity').className='rarity legendary';
      $('resultWeightLabel').textContent='抵達場景';$('resultWeight').textContent=scene.name;
      $('resultPoints').textContent='+0';$('catchCaption').textContent=scene.motto+'。地圖不加減 Token，繼續釣魚吧！';
      paintSprite($('resultFish'),assets.map);$('resultFish').setAttribute('aria-label','異世界地圖');toast(`抵達：${scene.name}`);
    }else if(isDragonBall(result)){
      $('resultEyebrow').textContent=result.summoned?'SHENRON AWAKENS':'DRAGON BALL FOUND';
      $('resultName').textContent=result.summoned?'出來吧，神龍！':`${result.index+1} 星龍珠入手！`;
      $('resultRarity').textContent=result.summoned?'七星集齊・神龍降臨':'稀有龍珠';$('resultRarity').className='rarity legendary';
      $('resultWeightLabel').textContent='收集進度';$('resultWeight').textContent=result.summoned?'七顆集齊！':`${dragonCount(save.dragonMask)} / 7`;
      $('resultPoints').textContent=result.summoned?'+100,000':'+0';
      $('catchCaption').textContent=result.summoned?'神龍實現了你的願望！獲得 100,000 Token，七顆龍珠再次散落海灣。':result.duplicate?'這顆星數已經擁有，繼續尋找缺少的龍珠！':'龍珠已放入收藏欄，集齊一至七星就能召喚神龍。';
      paintSprite($('resultFish'),result.summoned?assets.shenron:assets.dragonBalls[result.index]);$('resultFish').setAttribute('aria-label',result.summoned?'神龍':`${result.index+1} 星龍珠`);
      if(result.summoned){sound('land');toast('七顆龍珠集齊！神龍降臨 +100,000 Token！');}
    }else if(guest){
      $('resultEyebrow').textContent=blue?'SUPER BLUE CATCH!':'OOPS! THAT IS A FRIEND!';
      $('resultName').textContent=blue?'超藍挑戰成功！':form==='gold'?'欸！釣到超賽了！':'欸！我不是魚啦！';
      $('resultRarity').textContent=(blue?'超藍・':form==='gold'?'超級賽亞人・':'')+SWIMMERS[result.index].name;$('resultRarity').className=blue?'rarity blue-rarity':'rarity swimmer-rarity';
      $('resultWeight').textContent=SWIMMERS[result.index].name;$('resultPoints').textContent=blue?`+${BLUE_SWIMMER_REWARD.toLocaleString()}`:`−${Math.abs(result.points).toLocaleString()}`;
      $('catchCaption').textContent=blue?'穩住搖晃的小船，把超藍釣上來了！獲得 1,000 Token。':form==='gold'?'金色爆氣太強啦！釣到超賽扣 1,000 Token，下次可以放開泳圈。':'朋友只是來游泳的啦，下次記得放開泳圈！';
      paintSprite($('resultFish'),(blue?assets.blueSwimmers:form==='gold'?assets.superSwimmers:assets.swimmers)[result.index+2]);
      $('resultFish').setAttribute('aria-label',SWIMMERS[result.index].name);
      toast(blue?'釣到超藍！+1,000 Token！':form==='gold'?'釣到超賽，扣 1,000 Token！':'哎呀，釣到朋友了！');
    }else if(junk){
      const item=JUNK_TYPES[result.index];
      $('resultEyebrow').textContent='OOPS! THAT IS AN IC!';
      $('resultName').textContent=item.name;$('resultRarity').textContent='海中垃圾';$('resultRarity').className='rarity swimmer-rarity';
      $('resultWeight').textContent='IC 垃圾';$('resultPoints').textContent=`−${Math.abs(result.points)}`;
      $('catchCaption').textContent=`這片 IC 不是魚！釣上船扣 ${JUNK_PENALTY} Token，下次小心金色的方塊。`;
      paintSprite($('resultFish'),assets.junk[result.index]);$('resultFish').setAttribute('aria-label',item.name);
      toast(`釣到${item.name}，扣 ${JUNK_PENALTY} Token！`);
    }else if(treasure&&result.version===2&&result.outcome!=='rick'){
      const scene=TRAVEL_SCENES.find(s=>s.id===result.destination),map=result.outcome==='map',pistol=result.outcome==='pistol',hand=result.outcome==='hand';
      $('resultEyebrow').textContent='CHEST SURPRISE';$('resultName').textContent=map?'寶箱裡有異世界地圖！':pistol?'獲得一把手槍！':hand?'獲得第三隻手！':`開出 ${result.points.toLocaleString()} Token！`;
      $('resultRarity').textContent=map?'地圖':pistol?'手槍':hand?'第三隻手':'Token';$('resultRarity').className='rarity legendary';
      $('resultWeightLabel').textContent=map?'抵達場景':pistol||hand?'背包數量':'寶箱獎勵';$('resultWeight').textContent=map?scene.name:pistol?`${resourceLabel(save,'pistols')} 把`:hand?`${resourceLabel(save,'hands')} 個`:'Token入帳';
      $('resultPoints').textContent=map||pistol||hand?'+0':`+${result.points.toLocaleString()}`;$('catchCaption').textContent=map?`${scene.motto}。場景沒有倒數限制。`:pistol?'手槍已存入背包。從排行榜選擇另一位玩家，每把可開槍一次，讓對方扣 5,000 Token。':hand?'第三隻手已存入背包。點「玩家龍珠」選擇對象，摸走一顆尚未持有的龍珠。':`獲得 ${result.points.toLocaleString()} Token，繼續尋找下一個寶箱！`;
      paintSprite($('resultFish'),map?assets.map:assets.chests[1]);$('resultFish').setAttribute('aria-label',map?'異世界地圖':pistol?'裝有手槍的寶箱':hand?'裝有第三隻手的寶箱':'Token寶箱');
    }else if(treasure&&result.stolen){
      $('resultEyebrow').textContent='RICK GOT THE TREASURE';
      $('resultName').textContent='你的分紅跟Token 被Rick藏起來了';
      $('resultRarity').textContent='寶箱被搶走了';$('resultRarity').className='rarity rick-rarity';
      $('resultWeightLabel').textContent='返回場地';$('resultWeight').textContent='晴日海灣';
      $('resultPointsLabel').textContent='Token變化';$('resultPoints').textContent=`−${Math.abs(result.points).toLocaleString()}`;
      $('catchCaption').textContent='Rick 抱著寶箱溜走了！扣 500 Token，回到晴日海灣，繼續釣魚吧。';
      paintSprite($('resultFish'),assets.rick);$('resultFish').setAttribute('aria-label','Rick 抱走寶箱');
      toast('你的分紅跟Token 被Rick藏起來了');
    }else if(treasure){
      $('resultEyebrow').textContent='A GATE TO INFERNO BAY';$('resultName').textContent='神祕寶箱開啟！';
      $('resultRarity').textContent='稀有寶物';$('resultRarity').className='rarity legendary';
      $('resultWeight').textContent='海底遺跡';$('resultPoints').textContent=`+${TREASURE.points}`;
      $('catchCaption').textContent='金光打開了另一個世界。歡迎來到地獄釣場！';
      paintSprite($('resultFish'),assets.chests[1]);$('resultFish').setAttribute('aria-label','裝滿金幣的寶箱');
    }else{
      const species=SPECIES[result.index];
      $('resultEyebrow').textContent=flags.isRecord&&!flags.isNew?'A NEW PERSONAL BEST!':'NICE CATCH!';
      $('resultName').textContent=species.name;$('resultRarity').textContent=species.rarity;$('resultRarity').className=`rarity ${species.tier}`;
      $('resultWeight').textContent=`${result.weight.toFixed(2)} kg`;$('resultPoints').textContent=`+${result.points}`;
      $('catchCaption').textContent=result.big?'大魚上船！釣魚人也一起倒下了…':species.quote;
      paintFish($('resultFish'),result.index);$('resultFish').setAttribute('aria-label',species.name);
    }
    openDialog('catchDialog');
    void cloud.flush().then(()=>cloud.refreshRanking());
  }
  if(event.type==='special-arrive')toast(`${event.name}：${event.quote}`);
  if(event.type==='special-cast'){sound(event.actor==='jiarong'?'thunder':'escape');toast(event.actor==='jiarong'?'神羅天征！在場生物與人物全被彈飛！':'天照！黑炎吞沒了在場生物與人物！');}
  if(event.type==='special-leave')toast('洨組織離開了，魚群正陸續游回來。');
  if(event.type==='king-arrive'){toast(`${SPECIES[event.index].name}現身！當地魚王留場 30 秒！`);sound('bite');}
  if(event.type==='map-spawn')toast('海底出現異世界地圖！釣起來就能換場景。');
  if(event.type==='dragonball-spawn')toast('海底出現一顆閃亮龍珠！');
  if(event.type==='monster-arrive'){toast('雷淵海怪出現！大家嚇跑了，20 秒後回來！');sound('thunder');}
  if(event.type==='monster-leave')toast('海怪時間結束，海灣的生物與朋友回來了！');
  if(event.type==='thunder'){sound('thunder');renderer?.burst(event.failed?engine.boat.x:engine.stormCenter,.3,'#dcf8ff',35);}
  if(event.type==='storm-end')toast('雷雲散去了，海灣恢復平靜。');
  if(event.type==='treasure-spawn')toast('海底閃過一道金光…');
  if(event.type==='transform')toast(`${SWIMMERS[event.index].name}變身${event.form==='ultra'?'自在極意功':event.form==='blue'?'超藍':'超賽'}！水花濺起來了！`);
  if(event.type==='super-burst'){
    const blue=event.form==='blue';renderer?.burst(event.x,.30,blue?'#b6f7ff':'#e8ffff',24);sound('bite');
    if(engine.time-lastBurstNotice>8){toast(blue?`超藍${SWIMMERS[event.index].name}爆氣！海中生物全飛上天了！`:`${SWIMMERS[event.index].name}爆氣！魚兒彈出水面了！`);lastBurstNotice=engine.time;}
  }
  if(event.type==='ultra-dodge'&&engine.time-lastBurstNotice>5){toast(`${SWIMMERS[event.index].name}自在極意功！輕鬆閃過魚鉤。`);lastBurstNotice=engine.time;}
  if(event.type==='fish-splash')renderer?.burst(event.x,.30,'#fff4d7',6);
  if(event.type==='visitor-arrive')toast(event.name==='morris'?'Morris 開船來了！小心他要撒網囉！':'Hamilton 開快艇來了！小心撞船！');
  if(event.type==='visitor-net'&&event.count)toast(`Morris 撒網捕走了 ${event.count} 隻！魚群會在他離開後回來。`);
  if(event.type==='visitor-collision'){toast('Hamilton 撞過來了！魚線斷了，小船被推到岸邊！');renderer?.burst(engine.boat.x,.30,'#e4ffff',30);sound('escape');}
  if(event.type==='visitor-leave')toast(event.name==='morris'?'Morris 收網離開了，魚群準備回來囉！':'Hamilton 開船離開了！');
}
function setInterface(reason){
  const state=engine.state,target=engine.target||engine.result,guest=isSwimmer(target),junk=isJunk(target),treasure=isTreasure(target),penalty=isPenalty(target),blue=isBlue(target),gold=guest&&swimmerForm(target)==='gold';
  const targetName=target?targetInfo(target).name:'魚兒';
  const states={
    idle:['01 / 開船・拋竿','坐上小船，出發釣魚！','A／D 或左右按鈕開船，點水面選落點。','拋出魚鉤'],
    casting:['01 / 拋竿','魚鉤飛出去囉！','留意高速牛港鰺，試著預判牠的路線。','收回魚鉤'],
    sinking:['02 / 等待咬鉤','魚兒就在附近…','靠近魚群，避開金色 IC 和閃電泳客。','收回魚鉤'],
    bite:blue?['超藍挑戰！',`勾到超藍${targetName}！`,`釣上船 +${BLUE_SWIMMER_REWARD.toLocaleString()} Token，快提竿！`,'挑戰超藍！']:
      guest?['勾到泳圈！',`欸，是${gold?'超賽':''}${targetName}！`,gold?`釣上船扣 ${SUPER_SWIMMER_PENALTY.toLocaleString()} Token；可以放開泳圈。`:'按「放開泳圈」讓朋友繼續游泳。','提竿']:
      junk?['勾到 IC！',`${targetName}卡住魚鉤了！`, `釣上船扣 ${JUNK_PENALTY} Token，可以先放開垃圾。`,'提竿']:
      treasure?['發現寶箱！','金光就在魚鉤上！','快提竿，把海底的祕密拉上船。','提起寶箱！']:
      ['02 / 快提竿！','咬鉤了！就是現在！','快點一下提竿，別讓牠溜走。','提竿！'],
    fight:blue?['03 / 超藍挑戰',`穩住小船，拉起超藍${targetName}！`,'爆氣會搖晃船身，注意張力，釣上船 +1,000 Token。','按住收線']:
      guest?['是朋友啦！',`${gold?'超賽':''}${targetName}連泳圈一起被拉住了`,gold?'金髮超賽釣上船扣 1,000 Token，按「放開泳圈」可以脫鉤。':'按「放開泳圈」讓朋友繼續游泳。','按住收線']:
      junk?['這是垃圾！',`你正在拉起${targetName}`,`釣上船扣 ${JUNK_PENALTY} Token；放開垃圾可以脫鉤。`,'按住收線']:
      treasure?['03 / 打撈寶箱','寶箱好沉！再拉一下','穩住魚竿，把海底的祕密拉上船！','按住收線']:
      ['03 / 收線',`${targetName}正在奮力掙扎`,'按住收線，太緊就鬆開。','按住收線'],
    landing:blue?['超藍上船了！','這一竿，太厲害了！','挑戰成功，準備獲得 1,000 Token。','超藍入手']:
      guest?['意外的乘客','欸，這不是魚啦！','朋友被你拉上船了…','上船囉']:
      junk?['釣到垃圾','金色方塊上船了…','這片 IC 可不能當作漁獲！','準備扣 Token']:
      treasure?(engine.result?.stolen?['Rick 出現了！','欸！寶箱被抱走了！','扣 500 Token，回到晴日海灣…','返回海灣']:['神祕金光','寶箱要打開了…','裡面藏著什麼？馬上揭曉！','開啟寶箱']):
      ['太棒了！','魚兒要上船啦！','這一尾，值得好好收藏。','漂亮的一竿'],
    result:['再來一竿','開船換個地方，再試一次！','海灣裡還有更多驚喜。','再釣一竿'],
    escape:['再試一次','換個方向，再來一竿！',reason||'換個地方，再拋一竿吧。','再拋一竿']
  };
  let content=states[state];if(!content)return;
  if(isAxe(target)&&['bite','fight','landing'].includes(state))content=state==='bite'?['海底奇遇！',`${targetName}上鉤了！`,'快提竿，海底似乎藏著一個故事。','提起斧頭！']:state==='landing'?['斧頭入手',`${targetName}被拉上來了`,'等等，握把怎麼這麼滑……','抓緊！']:['打撈斧頭',`正在拉起${targetName}`,'守住綠色區域，慢慢收線。','按住收線'];
  if(isMap(target)&&['bite','fight','landing'].includes(state))content=state==='bite'?['地圖上鉤！','異世界的入口在魚鉤上！','快提竿，把地圖帶上船。','提起地圖！']:['異世界旅行','正在打撈地圖','守住張力，釣起後隨機切換至另一個新場景。','按住收線'];
  if(isDragonBall(target)&&['bite','fight'].includes(state))content=state==='bite'?['龍珠上鉤！',`${target.index+1} 星龍珠在魚鉤上！`,'快提竿！集齊一至七星，召喚神龍 +100,000 Token。','提起龍珠！']:['收集龍珠',`正在拉起 ${target.index+1} 星龍珠`,'守住張力，把龍珠帶上船。','按住收線'];
  if(isMonster(target)&&['bite','fight'].includes(state))content=state==='bite'?['海怪咬鉤！','雷淵海怪上鉤了！','快提竿！收線成功後抽 5% 捕獲機率，成功 +9,999 Token。','挑戰海怪！']:['海怪挑戰','魚線快撐不住了！','高難度！守住張力，完成收線後有 5% 機率捕獲。','按住收線'];
  ['stepLabel','statusTitle','statusHint','actionLabel'].forEach((id,i)=>$(id).textContent=content[i]);
  $('actionButton').disabled=!ready||state==='landing'||state==='result';$('actionButton').classList.remove('holding');
  $('releaseCatchButton').hidden=!((guest||junk)&&['bite','fight'].includes(state));
  $('releaseCatchButton').textContent=guest?'放開泳圈':'放開垃圾';
  $('boatLeft').disabled=$('boatRight').disabled=!ready||['landing','result'].includes(state);
  $('fightControls').hidden=state!=='fight';document.querySelector('.game-frame').classList.toggle('fight-active',state==='fight');
  $('biteAlert').hidden=state!=='bite';$('biteAlert').classList.toggle('swimmer-alert',penalty);
  $('biteAlert').classList.toggle('blue-alert',blue);
  $('biteAlert').querySelector('strong').textContent=blue?`超藍${targetName}上鉤！`:guest?`勾到${gold?'超賽':''}${targetName}！`:junk?'勾到 IC！':isAxe(target)?`${AXES[target.index].name}上鉤！`:isMap(target)?'地圖上鉤！':isDragonBall(target)?'龍珠上鉤！':treasure?'發現寶箱！':'咬鉤了！';
  $('biteAlert').querySelector('span').textContent=blue?'釣上船 +1,000 Token':gold?'金髮超賽釣起來扣 1,000 Token':guest?'是朋友，不是魚啦':junk?`這是垃圾，釣起來扣 ${JUNK_PENALTY} Token`:treasure?'快提竿，金光別溜走！':'快按下方按鈕提竿';
  $('sceneMessage').classList.toggle('is-hidden',!['idle','escape'].includes(state));
  $('sceneMessage').lastElementChild.textContent=state==='escape'?'開船換個方向，繼續找魚兒。':save.total?'今天，往哪個方向出發？':'坐上小船，去找第一尾魚吧！';
  $('actionKey').textContent=state==='fight'?'HOLD':'SPACE';
}
function paintSprite(canvas,sprite){
  if(!sprite)return;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
  const scale=Math.min(canvas.width*.85/sprite.width,canvas.height*.85/sprite.height),w=sprite.width*scale,h=sprite.height*scale;
  ctx.drawImage(sprite,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
}
function paintFish(canvas,index){if(assets)paintSprite(canvas,assets.fish[index]);}
function buildCollection(){
  const grid=$('collectionGrid');grid.replaceChildren();
  const add=(name,badge,description,sprite,tier='common',key='',unlockHint='釣起後解鎖')=>{
    const unlocked=!!save.caught?.[key];
    const card=document.createElement('article');card.className='fish-card'+(unlocked?'':' locked-card');
    const canvas=document.createElement('canvas');canvas.width=320;canvas.height=188;canvas.setAttribute('aria-label',unlocked?name:'尚未解鎖');paintSprite(canvas,sprite);
    const title=document.createElement('h3');title.textContent=unlocked?name:'？？？';
    const tag=document.createElement('span');tag.className=`rarity ${tier}`;tag.textContent=unlocked?badge:'尚未解鎖';
    const text=document.createElement('p');text.textContent=unlocked?description:unlockHint;card.append(canvas,title,tag,text);grid.append(card);
  };
  const heading=(title,note='')=>{const h=document.createElement('h3');h.className='collection-section';h.textContent=title;const small=document.createElement('small');small.textContent=note;h.append(small);grid.append(h);};
  for(const realm of ['sunny','hell',...MAP_SCENES.map(s=>s.id)]){
    const inhabitants=SPECIES.map((s,index)=>({s,index})).filter(({s})=>s.habitat===realm&&!s.retired);
    heading(habitatName(realm),`${inhabitants.filter(({s})=>save.caught?.['fish:'+s.id]).length} / ${inhabitants.length} 已解鎖`);
    for(const {s,index} of inhabitants){
      const caught=save.fish[s.id],reward=s.fixedPoints?`釣獲 +${s.points.toLocaleString()} Token。`:`基礎 ${s.points} Token，依重量計算。`;
      add(s.name,s.rarity,reward+(s.king?'每 30 秒以 2% 機率登場，留場 30 秒；勾住後可繼續收線。':'')+(caught?` 已釣 ${caught.count} 次 · 最大 ${caught.best.toFixed(2)} kg`:''),assets.fish[index],s.tier,`fish:${s.id}`);
    }
  }
  const legacy=SPECIES.findIndex(s=>s.retired);if(save.caught?.['fish:leviathan']){heading('歷史收藏');add('雷淵海怪','已退場','已從一般釣場移除，歷史漁獲紀錄保留。',assets.fish[legacy],'legendary','fish:leviathan');}
  heading('人物與來客','各地圖共通');
  for(const form of ['normal','gold','blue','ultra'])for(const [index,guest] of SWIMMERS.entries()){
    const prefix={normal:'',gold:'超賽・',blue:'超藍・',ultra:'自在極意功・'}[form];
    const sheet={normal:assets.swimmers,gold:assets.superSwimmers,blue:assets.blueSwimmers,ultra:assets.ultraSwimmers}[form];
    const description={normal:'閃電游法，勾到泳圈可放開。',gold:'5% 登場，瞬移爆氣，釣到 −1,000 Token。',blue:'3% 登場，爆氣把生物震上天空，釣到 +1,000 Token。',ultra:'10% 登場，若隱若現，靠近魚鉤自動閃避，無法釣獲。雷擊 0 Token。'}[form];
    add(prefix+guest.name,'海灣人物',description,sheet[index],form==='normal'?'uncommon':'legendary',`swimmer:${index}:${form}`,form==='ultra'?'雷擊命中後解鎖':'釣獲或雷擊命中後解鎖');
  }
  for(const [index,type] of ['jiarong','morris'].entries())add(AKATSUKI[type].name,'洨組織',`5% 登場，只施放一次${AKATSUKI[type].skill}後離開。`,assets.akatsuki[index],'legendary',`akatsuki:${type}`,'雷擊命中或捕捉成功後解鎖');
  add('Angus','釣魚主角','駕駛小船、探索海灣與挑戰深淵的釣魚主角。',assets.boat[0]);
  add('Morris','撒網來客','每 20 秒有 20% 機率登場，撒網捕走魚群；留場 20 秒。雷擊 +300 Token。',assets.npcBoats[0],'rare','visitor:0','雷擊命中後解鎖');
  add('Hamilton','撞船來客','每 20 秒有 10% 機率登場，撞斷魚線並把船推到邊緣；撞後 20 秒離開。雷擊 +300 Token。',assets.npcBoats[1],'rare','visitor:1','雷擊命中後解鎖');
  heading('五大海怪副本','獨立挑戰，不加入一般魚群');
  for(const [index,boss] of BOSSES.entries())if(dungeon.images[index])add(boss.name,'深淵海怪','海怪秘境專屬，贏得淨 Token 或龍珠獎勵後解鎖。',dungeon.images[index],'legendary',`boss:${index}`);
  add('Rick','神祕訪客','神出鬼沒的海灣訪客，總帶著神祕的笑容。',assets.rick,'epic');
  if(save.caught?.['sea-goddess'])add('海中女神','海中奇遇','釣起金斧頭或銀斧頭後浮出水面，詢問你掉落的是哪一把斧頭。',assets.goddess,'legendary','sea-goddess');
  heading('道具與龍珠');
  for(const [index,axe] of AXES.entries())if(save.caught?.[`axe:${index}`])add(axe.name,'傳說奇遇',`海底偶然打撈起的神祕斧頭。持有 ${index?save.silverAxes||0:save.goldAxes||0} 把。`,assets.axes[index],'legendary',`axe:${index}`);
  for(const [index,item] of JUNK_TYPES.entries())add(item.name,'海中垃圾','釣起 −100 Token；可以放開垃圾，雷擊不影響 IC。',assets.junk[index],'common',`junk:${index}`);
  add('異世界地圖','稀有道具','晴日海灣拋竿時可能出現；成功釣起可前往其他釣場，包含地獄釣場。任務背包的地圖也可使用。',assets.map,'legendary','map');
  add('神祕寶箱','海底寶物','海底閃著金光的神祕寶箱，內容只有開啟後才會揭曉。',assets.chests[1],'legendary','treasure');
  for(let index=0;index<7;index++)add(`${index+1} 星龍珠`,'稀有龍珠','每 20 秒有 5% 機率出現龍珠。集齊七種星數召喚神龍 +100,000 Token。',assets.dragonBalls[index],'legendary',`dragonball:${index}`);
}
const dragonCount=mask=>Array.from({length:7},(_,i)=>!!(mask&(1<<i))).filter(Boolean).length;
let paintedDragonMask=-1,paintedDragonAssets=null;
function updateDragonInventory(force=false){
  text('dragonProgress',`${dragonCount(save.dragonMask)} / 7`);text('dragonSummons',`已召喚 ${save.summons} 次`);
  if(!force&&paintedDragonMask===save.dragonMask&&paintedDragonAssets===assets)return;
  paintedDragonMask=save.dragonMask;paintedDragonAssets=assets;
  const holder=$('dragonSlots');holder.replaceChildren();
  for(let i=0;i<7;i++){
    const owned=!!(save.dragonMask&(1<<i)),slot=document.createElement('div');slot.className='dragon-slot'+(owned?' owned':'');slot.title=`${i+1} 星龍珠・${owned?'已擁有':'尚未收集'}`;
    const canvas=document.createElement('canvas');canvas.width=100;canvas.height=100;canvas.setAttribute('aria-label',slot.title);if(assets)paintSprite(canvas,assets.dragonBalls[i]);
    const label=document.createElement('span');label.textContent=`${i+1} 星`;slot.append(canvas,label);holder.append(slot);
  }
}
function updatePowerUI(){
  setChanged($('branchButton'),'disabled',!ready||entryRequired||actionBusy||skills?.busy||engine.paused||engine.realm==='sunny'||(!save.isGm&&!save.deadBranches));
  nuclear?.paint();
  setChanged($('bombButton'),'disabled',!ready||entryRequired||skills?.busy||actionBusy||!!stormCast.pending||engine.stormTime>0||!!engine.special||!!engine.bombEffect||(!pendingBomb&&(!!engine.bombCharge||!save.bombs||engine.paused||['landing','result'].includes(engine.state))));text('bombLabel',bombCast.busy?'炸彈投放中':pendingBomb?'重試炸彈':engine.bombCharge?'引爆準備':engine.bombEffect?'爆破中！':'深水炸彈');
  const charges=stormCharges(save),active=engine.stormTime>0,monster=engine.monsterTime>0;
  const special=engine.special,banner=$('specialBanner');setChanged(banner,'hidden',!special);
  if(special){const info=AKATSUKI[special.type];text('specialQuote',`${info.name}：${info.quote}`);text('specialSkill',info.skill+(special.cast?'・發動！':'・準備施放'));setChanged(banner.dataset,'actor',special.type);}
  text('stormLabel',stormCast.busy?'雷雲蓄力中':stormCast.pending?'重試雷擊':active?(engine.stormFailed?'雷雲失控！':'雷雲施放中'):'召喚雷雲');
  text('stormCharge',stormCast.busy?(engine.stormCharge?.elapsed>4?'等待回應…':'聚集雷能…'):active?`${Math.ceil(engine.stormTime)} 秒`:`${save.isGm?'∞':charges} 次可用`);text('stormProgress',save.isGm?'GM · 無限充能':`${save.earned%1000} / 1,000`);
  setChanged($('stormButton'),'disabled',!ready||entryRequired||skills?.busy||actionBusy||active||!!pendingBomb||!!engine.bombCharge||!!engine.bombEffect||!!engine.special||(!stormCast.pending&&(charges<1||engine.paused||['landing','result'].includes(engine.state))));
  const disabled=!ready||engine.isStunned()||['landing','result'].includes(engine.state);
  for(const id of ['actionButton','boatLeft','boatRight'])setChanged($(id),'disabled',disabled||(id==='actionButton'&&(!!engine.stormCharge||!!engine.bombCharge||skills?.busy||pendingChest)));
  setChanged($('weatherStatus'),'hidden',!!special||(!active&&!monster&&!engine.stormCharge));
  text('weatherStatus',engine.stormCharge?(engine.stormCharge.status==='retry'?'連線暫時中斷 · 點「重試雷擊」確認結果':engine.stormCharge.elapsed>4?'雷雲持續蓄力 · 正在等待伺服器回應':'雷雲聚集 · 蓄力中'):active&&engine.stormFailed?`雷雲失控・自己觸電 −5,000 Token・${Math.ceil(engine.stormTime)} 秒`:active?`雷雲籠罩 · ${Math.ceil(engine.stormTime)} 秒${monster?' · 海怪撤離倒數 '+Math.ceil(engine.monsterTime)+' 秒':''}`:monster?`雷淵海怪 · ${Math.ceil(engine.monsterTime)} 秒 · 其他角色暫時躲起來`:'');
}
$('bombButton').addEventListener('click',async()=>{
 if(skills?.busy||actionBusy||bombCast.busy||stormCast.pending||engine.stormTime||engine.special||engine.bombEffect||(!pendingBomb&&(!save.bombs||engine.paused||engine.bombCharge)))return;
 actionBusy=true;const casting=bombCast.cast(cloud.player.id);room.release();syncPause();updatePowerUI();
 try{const result=await casting;if(!result)return;void room.poll();toast(`深水炸彈！取得 ${result.results.length} 個目標，Token ${result.points>=0?'+':''}${result.points.toLocaleString()}。地圖道具可在任務背包使用。`);void quests.refresh();}
 catch(error){toast(error.message+(pendingBomb?' 點「重試炸彈」確認結果，不會重複消耗。':''));}
 finally{actionBusy=false;syncPause();updatePowerUI();}
});
$('stormButton').addEventListener('click',async()=>{
  if(skills?.busy||actionBusy||pendingBomb||engine.bombCharge||engine.stormTime||engine.bombEffect||engine.special||(!stormCast.pending&&(stormCharges(save)<1||engine.paused)))return;
  actionBusy=true;
  const casting=stormCast.cast();room.release();syncPause();updatePowerUI();
  try{
    const result=await casting;if(!result)return;setInterface();void room.poll();
    toast(result.failed?'雷雲失控！自己被電成骷髏了，扣 5,000 Token！':`雷擊命中 ${result.results.length} 個目標，Token ${result.points>=0?'+':''}${result.points.toLocaleString()}！`+(result.results.some(t=>t.kind==='swimmer'||t.kind==='visitor')?' 命中 NPC 已收錄圖鑑。':''));
  }catch(error){toast(error.message+(stormCast.pending?' 點「重試雷擊」確認結果，不會重複消耗。':''));}
  finally{actionBusy=false;syncPause();updatePowerUI();}
});
let paintedShop='',paintedShopAssets=null;const shopQuantities=new Map();
function buildShop(){
  const signature=JSON.stringify([shopCategory,premiumCategory,save.profession,save.fishingXp,save.score,save.inventory,save.equipment,save.bombs,save.hands,save.pistols,save.renameCards,save.nukes,save.ballBasic,save.ballGreat,save.ballUltra,save.ballMaster,save.deadBranches,save.petSaleCards,save.professionChangeCards,save.challengeLetters,save.redPotions,save.petRedPotions,save.rebirthCards,save.petCandy,pendingPurchase,cloud.player?.id,actionBusy]);
  if(signature===paintedShop&&paintedShopAssets===assets)return;
  paintedShop=signature;paintedShopAssets=assets;
  $('shopBalance').textContent=resourceLabel(save,'score');
  $('premiumShop').hidden=shopCategory!=='premium';$('shopGrid').hidden=shopCategory==='premium';$('shopHint').hidden=shopCategory==='premium';$('avatarPreview').parentElement.hidden=['premium','capture'].includes(shopCategory);
  if(shopCategory==='premium')$('premiumShop').innerHTML=premiumShopMarkup(save,premiumCategory,actionBusy);
  if(assets){const c=$('avatarPreview'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);drawAvatar(ctx,assets,save.equipment,c.width/2,c.height+12,245);}
  $('shopHint').textContent=shopCategory==='capture'?'精靈球 5% · 高級球 8% · 超高級球 20%。每次消耗 1 顆，成功收藏至水族箱。可用 ＋／− 一次購買多顆。':shopCategory==='supplies'?`背包：枯樹枝 ${save.isGm?'∞':save.deadBranches||0} 個 · 神奇軟糖 ${save.petCandy||0} 顆 · 死者甦醒 ${save.rebirthCards||0} 張 · 黏黏手 ${resourceLabel(save,'stickyHands')} 個 · 核彈 ${resourceLabel(save,'nukes')} 枚 · 炸彈 ${resourceLabel(save,'bombs')} 顆 · 第三隻手 ${resourceLabel(save,'hands')} 個 · 手槍 ${resourceLabel(save,'pistols')} 把 · 改名卡 ${resourceLabel(save,'renameCards')} 張。使用 ＋／− 選擇數量，一次購買；每筆最多 999 個。`:shopCategory==='hook'?'小鉤 500 · 中鉤 1,000 · 大鉤 5,000 Token。大小增加普通魚接觸範圍，海怪捕獲率維持 5%。':'純造型裝備，不改變速度、獲得 Token或捕獲機率。';
  const grid=$('shopGrid');grid.replaceChildren();
  for(const item of SHOP_ITEMS.filter(x=>!x.premium&&x.id!=='capture-master'&&x.category===shopCategory)){
    const owned=!item.consumable&&save.inventory.includes(item.id),equipped=!item.consumable&&save.equipment[shopCategory]===item.id;
    const card=document.createElement('article');card.className='shop-card'+(equipped?' equipped':'');
    const canvas=document.createElement('canvas');canvas.width=320;canvas.height=210;canvas.setAttribute('aria-label',item.name);
    if(item.faceStyle){drawTrollFace(canvas.getContext('2d'),item.faceStyle,160,100,145);}else if(item.journey){drawJourneyPortrait(canvas.getContext('2d'),item,canvas.width,canvas.height,assets);}else if(item.consumable){paintSupplyPortrait(canvas,item);}else if(assets)paintSprite(canvas,['outfit','hair','face'].includes(item.category)?assets.wardrobe[item.art]:item.category==='boat'?assets.shopBoats[item.art]:assets.shopGear[item.art]);
    const h=document.createElement('h3');h.textContent=item.name;
    const price=document.createElement('p');price.textContent=(item.size?item.size+'尺寸 · ':'')+item.price.toLocaleString()+' Token';
    const button=document.createElement('button');button.type='button';
    const retry=pendingPurchase?.itemId===item.id&&pendingPurchase?.playerId===cloud.player?.id;
    const otherPending=pendingPurchase?.playerId===cloud.player?.id&&!retry;
    let quantity=retry?(pendingPurchase.quantity??1):(shopQuantities.get(item.id)||1);
    function updateBuy(){
      const restricted=!professionAllowed(save,item);
      const total=item.price*quantity,insufficient=!save.isGm&&save.score<total;
      price.textContent=(item.size?item.size+'尺寸 · ':'')+(item.consumable?`${item.price.toLocaleString()} × ${quantity} = ${total.toLocaleString()} Token`:item.price.toLocaleString()+' Token');
      button.textContent=restricted?`限${professionById(item.profession).name}轉職後購買`:item.purchaseLocked?'僅限 GM 贈送':item.locked?'尚未開放':retry?`重試購買 ${quantity} 個`:item.consumable?(insufficient?'Token 不足':`購買 ${quantity} 個`):equipped?'已裝備':owned?'換上造型':insufficient?'Token 不足':'購買並裝備';
      button.disabled=restricted||item.locked||item.purchaseLocked||actionBusy||otherPending||equipped||(!owned&&insufficient&&!retry);button.className=owned?'owned':'';
    }
    card.append(canvas,h,price);
    if(item.description){const description=document.createElement('p');description.className='shop-item-description';description.textContent=item.description;card.append(description);}
    if(item.consumable&&!item.locked&&!item.purchaseLocked)card.append(quantityPicker({name:item.name,value:quantity,max:MAX_PURCHASE_QUANTITY,disabled:actionBusy||pendingPurchase?.playerId===cloud.player?.id,onChange(n){quantity=n;shopQuantities.set(item.id,n);updateBuy();}}));
    updateBuy();button.addEventListener('click',()=>shopAction({action:owned?'equip':'buy',itemId:item.id,...(item.consumable?{quantity}:{})},item.name));
    card.append(button);grid.append(card);
  }
  $('useBranch').hidden=shopCategory!=='supplies';$('useBranch').textContent=`使用枯樹枝（${save.isGm?'∞':save.deadBranches||0} 個）`;$('useBranch').disabled=actionBusy||engine.realm==='sunny'||(!save.isGm&&!save.deadBranches);
  $('useRenameCard').hidden=shopCategory!=='supplies';$('useRenameCard').textContent=`使用改名卡（${resourceLabel(save,'renameCards')} 張）`;$('useRenameCard').disabled=actionBusy||!save.renameCards;
  $('starterButton').hidden=['supplies','premium','capture'].includes(shopCategory);
  $('starterButton').disabled=actionBusy||!save.equipment[shopCategory];
}
async function shopAction(payload,name){
  if(actionBusy)return;
  if(pendingPurchase&&pendingPurchase.playerId!==cloud.player?.id)pendingPurchase=null;
  if(pendingPurchase&&payload.itemId!==pendingPurchase.itemId){$('shopStatus').textContent='請先重試確認上一次購買：'+shopItem(pendingPurchase.itemId)?.name;return;}
  const item=shopItem(payload.itemId);
  if(item?.consumable){pendingPurchase??={...payload,id:crypto.randomUUID(),playerId:cloud.player.id};writePending('angus-purchase-v1',pendingPurchase);payload={action:pendingPurchase.action,itemId:pendingPurchase.itemId,id:pendingPurchase.id,quantity:pendingPurchase.quantity??1};}
  actionBusy=true;buildShop();$('shopStatus').textContent='正在儲存購買紀錄…';syncPause();
  try{await cloud.mutate('shop',payload);if(item?.consumable){pendingPurchase=null;writePending('angus-purchase-v1',null);}$('shopStatus').textContent=item?.consumable?`已購買 ${name} × ${payload.quantity??1}，存入背包。`:`已換上${name}，紀錄已保存。`;sound('tap');}
  catch(error){if(error.status===400||error.status===409){pendingPurchase=null;writePending('angus-purchase-v1',null);}$('shopStatus').textContent=error.message;}
  finally{actionBusy=false;buildShop();syncPause();}
}
function openRename(){
 const retry=pendingRename?.playerId===cloud.player?.id;
 $('renameInput').value=retry?pendingRename.name:cloud.player?.name||'';$('renameInput').readOnly=!!retry;
 $('renameInfo').textContent=`改名卡：${resourceLabel(save,'renameCards')} 張。改名一次消耗一張，Token 與收藏都會保留。`;
 $('renameError').textContent=retry?'上次結果尚未確認；重試不會重複消耗。':'';openDialog('renameDialog');
}
let pendingBranch=null;try{pendingBranch=JSON.parse(localStorage.getItem('angus-branch-v1')||'null');}catch{}
async function useBranch(){if(actionBusy||!cloud.player)return;if(pendingBranch?.playerId!==cloud.player.id)pendingBranch=null;pendingBranch??={id:crypto.randomUUID(),playerId:cloud.player.id};try{localStorage.setItem('angus-branch-v1',JSON.stringify(pendingBranch));}catch{}actionBusy=true;buildShop();try{const data=await cloud.mutate('branch',{id:pendingBranch.id,client:room.client});pendingBranch=null;try{localStorage.removeItem('angus-branch-v1');}catch{}$('shopDialog').close();syncPause();toast(`${data.summon.name}已被枯樹枝召喚！`);void room.poll();}catch(error){$('shopStatus').textContent=error.message;toast(error.message);if(error.status===409||error.status===400){pendingBranch=null;try{localStorage.removeItem('angus-branch-v1');}catch{}}}finally{actionBusy=false;syncPause();buildShop();updatePowerUI();}}
$('useBranch').addEventListener('click',useBranch);$('branchButton').addEventListener('click',useBranch);
$('useRenameCard').addEventListener('click',openRename);
$('renameForm').addEventListener('submit',async event=>{
 event.preventDefault();if(actionBusy)return;const name=$('renameInput').value.trim();if(!name||Array.from(name).length>12){$('renameError').textContent='請輸入 1～12 個字。';return;}
 if(!pendingRename||pendingRename.playerId!==cloud.player?.id)pendingRename={id:crypto.randomUUID(),name,playerId:cloud.player?.id};writePending('angus-rename-v1',pendingRename);
 actionBusy=true;$('renameSubmit').disabled=true;syncPause();
 try{const result=await cloud.mutate('rename',{id:pendingRename.id,name:pendingRename.name});pendingRename=null;writePending('angus-rename-v1',null);if(!result.player.isGm){cloud.preference.name=result.player.name;writePending('angus-player-v1',cloud.preference);}cloud.onIdentity(result.player);$('renameDialog').close();toast('已改名為 '+result.player.name);}
 catch(error){if(error.status===400||error.status===409){pendingRename=null;writePending('angus-rename-v1',null);}$('renameError').textContent=error.message;$('renameInput').readOnly=!!pendingRename;}
 finally{actionBusy=false;$('renameSubmit').disabled=false;syncPause();if($('shopDialog').open)buildShop();}
});
async function refreshBroadcasts(){
 if(broadcastBusy)return;broadcastBusy=true;
 try{const result=await cloud.request('broadcasts'),key=JSON.stringify(result.events);if(key===broadcastKey)return;broadcastKey=key;const text=result.events.map(e=>e.type==='stock-event'?e.shooter:e.type==='auction'?`${e.shooter} 將 ${e.target} 的寵物「${e.petName}」上架販賣，歡迎大家前往寵物競標區競標！`:e.type==='nuke'?`${e.shooter} 使用核彈攻擊全體玩家，每人 −50,000 Token！`:e.type==='steal'?`${e.shooter} 使用第三隻手，摸走 ${e.target} 的 ${e.star+1} 星龍珠！`:`${e.shooter} 對 ${e.target} 開槍 −5,000 Token`).join('　　✦　　');$('broadcastText').textContent=text||'海灣目前風平浪靜，還沒有道具使用紀錄。';$('broadcastText').style.setProperty('--ticker-duration',Math.max(18,text.length*.18)+'s');$('broadcastText').classList.toggle('moving',!!result.events.length);}
 catch{if(!broadcastKey)$('broadcastText').textContent='全服戰報暫時無法連線，稍後自動重試。';}
 finally{broadcastBusy=false;}
}
void refreshBroadcasts();setInterval(()=>{if(!document.hidden)void refreshBroadcasts();},10000);
$('premiumShop').addEventListener('click',event=>{
 const category=event.target.closest('[data-premium-category]');if(category){premiumCategory=category.dataset.premiumCategory;buildShop();return;}
 const preview=event.target.closest('[data-premium-preview]');if(preview){const item=shopItem(preview.dataset.premiumPreview);$('equipmentDetailTitle').textContent=item.name;$('equipmentDetailArt').innerHTML=premiumArt(item);$('equipmentDetailInfo').textContent=`手釣經驗 +${item.xpBonus}% · ${item.price.toLocaleString()} Token`;openDialog('equipmentDetail');return;}
 const buy=event.target.closest('[data-premium-buy]');if(buy){const item=shopItem(buy.dataset.premiumBuy);void shopAction({action:save.inventory.includes(item.id)?'equip':'buy',itemId:item.id},item.name);}
});
$('shopButton').addEventListener('click',()=>{buildShop();$('shopStatus').textContent='';openDialog('shopDialog');});
for(const tab of document.querySelectorAll('[data-category]'))tab.addEventListener('click',()=>{
  shopCategory=tab.dataset.category;for(const other of document.querySelectorAll('[data-category]'))other.setAttribute('aria-pressed',String(other===tab));buildShop();$('shopStatus').textContent='';
});
$('starterButton').addEventListener('click',()=>shopAction({action:'equip',itemId:'starter',category:shopCategory},'原始裝備'));
$('entryDialog').addEventListener('cancel',event=>{if(entryRequired)event.preventDefault();});
const entry=initEntry({
 managed:true,
 async join(name){await profileReady;const player=await cloud.join(cloud.player?.name||name,save);bombCast.restore(player.id);return player;},
 onStart(){entryRequired=false;$('entryDialog').close();gm.paint();syncPause();showDeferredTreasure();void room.poll();void axeStory.resume();void loadNotices();}
});
const accountEntry=initAccountEntry({
 request:(...args)=>cloud.request(...args),accept:async player=>{const confirmed=await cloud.acceptAccount(player);bombCast.restore(confirmed.id);return confirmed;},enter:player=>entry.login(player),gmPlayer:()=>cloud.player,
 beforeLogout:async()=>{if(capture?.busy)throw new Error('請等這次捕捉確認完成。');await cloud.flush();if(cloud.queue.some(e=>e.playerId===cloud.player?.id))throw new Error('還有漁獲等待同步，請連線恢復後再登出。');},open:openDialog
});
$('playerButton').addEventListener('click',()=>{if(cloud.player)openRename();else openDialog('entryDialog');});
$('rankingButton').addEventListener('click',()=>{openDialog('rankingDialog');void cloud.refreshRanking();});
for(const button of document.querySelectorAll('.rank-refresh'))button.addEventListener('click',()=>void cloud.refreshRanking());
setInterval(()=>{if(!document.hidden){void cloud.flush();void cloud.refreshRanking();}},15000);
$('helpButton').addEventListener('click',()=>openDialog('helpDialog'));
$('bookButton').addEventListener('click',()=>{buildCollection();openDialog('bookDialog');});
$('graphicsQuality').value=graphicsId;
$('graphicsQuality').addEventListener('change',()=>{graphicsId=$('graphicsQuality').value;try{localStorage.setItem('angus-graphics-v1',graphicsId);}catch{}gameClock.interval=1000/graphicsMode(graphicsId).fps;gameClock.reset();renderer?.setQuality(graphicsId);toast(`畫質：${graphicsMode(graphicsId).name}`);});
$('soundButton').addEventListener('click',()=>{save.sound=!save.sound;refreshSound();persist();sound('tap');});
$('pauseButton').addEventListener('click',()=>{manualPause=!manualPause;syncPause();});
$('resumeButton').addEventListener('click',()=>{manualPause=false;syncPause();});
function clearBoatButtons(){for(const id of ['boatLeft','boatRight'])$(id).classList.remove('holding');}
for(const [id,direction] of [['boatLeft','left'],['boatRight','right']]){
  const button=$(id);
  button.addEventListener('pointerdown',event=>{
    if(event.button!==0||!ready||engine.paused)return;
    event.preventDefault();button.setPointerCapture?.(event.pointerId);
    engine.setBoatInput(direction,true);button.classList.add('holding');
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>{
    engine.setBoatInput(direction,false);button.classList.remove('holding');
  });
  button.addEventListener('click',event=>{
    if(event.detail!==0||!ready||engine.paused)return;
    engine.setBoatInput(direction,true);engine.updateBoat(.25);engine.setBoatInput(direction,false);
  });
}
$('releaseCatchButton').addEventListener('click',()=>{
  if((isSwimmer(engine.target)||isJunk(engine.target))&&['bite','fight'].includes(engine.state))engine.escape(isSwimmer(engine.target)?'泳圈鬆開，朋友游走了。':'放開 IC，這次沒有扣 Token。');
});
$('catchDialog').addEventListener('cancel',event=>{if(pendingChest)event.preventDefault();});
$('againButton').addEventListener('click',()=>{if(pendingChest){void cloud.flush();return;}$('catchDialog').close();engine.reset();syncPause();engine.cast();});
function beginAction(){if(axeStory?.active||!ready||skills?.busy||pendingChest||chestAnimation||engine.paused||engine.stormCharge||engine.bombCharge)return;if(engine.state==='fight'){engine.setHolding(true);$('actionButton').classList.add('holding');}else engine.action();}
function endAction(){engine.setHolding(false);$('actionButton').classList.remove('holding');}
$('actionButton').addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();$('actionButton').setPointerCapture?.(event.pointerId);$('actionButton').focus({preventScroll:true});beginAction();});
$('actionButton').addEventListener('pointerup',endAction);$('actionButton').addEventListener('pointercancel',endAction);$('actionButton').addEventListener('lostpointercapture',endAction);
$('actionButton').addEventListener('click',event=>{if(event.detail===0){if(engine.state==='fight')toast('按住空白鍵或螢幕按鈕收線');else beginAction();}});
let dragging=false;
function pointerAim(event){const r=$('game').getBoundingClientRect();return{x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height};}
$('game').addEventListener('pointerdown',event=>{if(axeStory?.active||!ready||skills?.busy||pendingChest||chestAnimation||engine.paused)return;const p=pointerAim(event);if(professions?.hit(p)){room.release();return;}const foe=engine.fish.filter(f=>f.hostile&&f.hp!==0).find(f=>Math.hypot((f.x-p.x),(f.y-p.y))<.11);if(foe){room.release();skills?.clickHostile(foe.uid);$('game').focus({preventScroll:true});return;}if(['idle','escape'].includes(engine.state)){engine.cast(p.x);$('game').focus({preventScroll:true});}else if(engine.state==='bite')engine.action();else if(engine.state==='sinking'){dragging=true;engine.moveAim(p.x,p.y);$('game').setPointerCapture?.(event.pointerId);}});
$('game').addEventListener('pointermove',event=>{if(engine.state==='sinking'&&(event.pointerType==='mouse'||dragging)){const p=pointerAim(event);engine.moveAim(p.x,p.y);}});
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('game').addEventListener(type,()=>dragging=false);
window.addEventListener('keydown',event=>{if(!ready)return;if(skills?.handleKey(event))return;if(document.querySelector('dialog[open]')||['INPUT','TEXTAREA'].includes(event.target.tagName))return;if(event.code==='Escape'){manualPause=!manualPause;syncPause();return;}if(engine.paused)return;if(event.code==='Space'){// Preserve native keyboard activation on menu controls.
  if(event.target.closest('button')&&event.target.id!=='actionButton')return;event.preventDefault();if(!event.repeat&&!spaceHeld){spaceHeld=true;beginAction();}}
  if(event.code.startsWith('Arrow')||event.code==='KeyA'||event.code==='KeyD'){event.preventDefault();engine.keys.add(event.code);}
});
window.addEventListener('keyup',event=>{if(event.code==='Space'){spaceHeld=false;endAction();}engine.keys.delete(event.code);});
bindPageLifecycle({
 clearInputs(){endAction();spaceHeld=false;dragging=false;engine.clearInputs();clearBoatButtons();},
 refresh(){gameClock.reset();syncPause();},
 onSuspend(){cancelAnimationFrame(renderFrame);renderFrame=0;autoFishing.background();room.suspend();},
 onLeave(){autoFishing.background();room.leave();},
 onResume(){queueFrame();void autoFishing.resume().then(()=>room.resume()).then(()=>{void axeStory.resume();void loadNotices(true);});}
});
$('shareButton').addEventListener('click',async()=>{const url=location.origin+location.pathname;if(navigator.share){try{await navigator.share({title:'Angus 釣魚日',text:'一起到晴日海灣釣魚！',url});return;}catch(error){if(error.name==='AbortError')return;}}$('shareUrl').value=url;$('shareStatus').textContent='';openDialog('shareDialog');});
$('copyButton').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('shareUrl').value);$('shareStatus').textContent='網址已複製，傳給朋友吧！';}catch{$('shareUrl').focus();$('shareUrl').select();$('shareStatus').textContent='請長按或按 Ctrl+C 複製選取的網址。';}});
function updateMeters(){
  if(engine.state!=='fight')return;
  const zone=tensionZone(engine.target,engine.steadyRank),percentage=Math.round(engine.tension*100),low=zone.low*100,high=zone.high*100,danger=Math.min(94,high+12);
  const meter=$('tensionMeter');setStyleChanged(meter,'background',`linear-gradient(to right,#d6e5df 0% ${low}%,#65b39b ${low}% ${high}%,#f4c764 ${high}% ${danger}%,#e16f5b ${danger}% 100%)`);
  setStyleChanged($('tensionNeedle'),'left',`${percentage}%`);setAttributeChanged(meter,'aria-valuenow',String(percentage));setAttributeChanged(meter,'aria-valuetext',`張力 ${percentage}%，安全區 ${Math.round(low)} 至 ${Math.round(high)}%`);
  const warning=engine.tension>zone.high,loose=engine.tension<zone.low;
  text('tensionLabel',`魚線張力 · 安全區 ${Math.round(low)}–${Math.round(high)}%`);
  text('tensionText',warning?'太緊了，快鬆開！':loose?'有點鬆，快收線！':engine.holding?'安全區內收線':'放鬆中，再按住收線');
  setStyleChanged($('tensionText'),'color',warning||loose?'#c45942':'#327e70');setChanged($('reelProgress'),'value',engine.progress);text('reelPercent',`${Math.round(engine.progress*100)}%`);text('actionLabel',warning?'鬆開，降低張力':engine.holding?'正在收線…':'按住收線');
}
function showDeferredTreasure(){if(entryRequired||!assets||!deferredTreasure)return;const result=deferredTreasure;deferredTreasure=null;engine.result=result;engine.setState('result');handleEvent({type:'caught',result});}
function selectShot(entry){
  if(pendingShot&&pendingShot.playerId===cloud.player?.id)selectedTarget={id:pendingShot.targetId,name:pendingShot.name};else selectedTarget={id:entry.id,name:entry.name};
  $('shotTarget').textContent=selectedTarget.name;$('shotStatus').textContent=pendingShot?'上次結果尚待確認，重試不會重複扣 Token。':'使用 1 把手槍，讓這位玩家扣 5,000 Token。';
  $('shootConfirm').disabled=shotBusy;$('shootConfirm').textContent=pendingShot?'確認上次開槍結果':'開槍 · 對方 −5,000';openDialog('shootDialog');
}
function openTargeting(tool){targetTool=tool;renderRanking(lastRanking);$('stickyAllPlayers').hidden=tool!=='sticky';openDialog('rankingDialog');void cloud.refreshRanking();toast(tool==='sticky'?'點排行榜玩家旁的「黏黏手瞄準」，再確認使用。':save.pistols?'點排行榜玩家旁的「瞄準」使用手槍。':'目前沒有手槍，可前往商城購買。');}
$('stickyAllPlayers').onclick=()=>{if($('rankingDialog').open)$('rankingDialog').close();stickyHand.browse();};
$('pistolButton').addEventListener('click',()=>{if(pendingShot&&pendingShot.playerId===cloud.player?.id)selectShot({id:pendingShot.targetId,name:pendingShot.name});else openTargeting('pistol');});
$('shootConfirm').addEventListener('click',async()=>{
 if(shotBusy||!selectedTarget)return;shotBusy=true;$('shootConfirm').disabled=true;
 if(!pendingShot||pendingShot.playerId!==cloud.player?.id){pendingShot={playerId:cloud.player?.id,id:crypto.randomUUID(),targetId:selectedTarget.id,name:selectedTarget.name};try{localStorage.setItem('angus-shot-v1',JSON.stringify(pendingShot));}catch{}}
 try{const result=await cloud.mutate('shoot',{id:pendingShot.id,targetId:pendingShot.targetId});const name=pendingShot.name;pendingShot=null;try{localStorage.removeItem('angus-shot-v1');}catch{}$('shootDialog').close();cinematics.play('shot',{equipment:save.equipment,name:cloud.player.name,targetName:name,targetEquipment:result.targetEquipment||{}});toast(`已對 ${name} 開槍，對方扣 5,000 Token！`);void refreshBroadcasts();sound('escape');}
 catch(error){if(error.status===409||error.status===400){pendingShot=null;try{localStorage.removeItem('angus-shot-v1');}catch{}}$('shotStatus').textContent=error.message+' 請重試確認結果。';$('shootConfirm').textContent='重試確認結果';}
 finally{shotBusy=false;$('shootConfirm').disabled=false;if(lastRanking)renderRanking(lastRanking);syncPause();}
});
function showNotices(items){
 noticeItems=items;$('noticeList').replaceChildren();
 for(const n of items){const item=document.createElement('li'),who=document.createElement('strong'),when=document.createElement('small');who.textContent=n.type==='profession-beg'?`${n.name} 施放了「大爺賞點吧」，你被扣除 ${n.damage.toLocaleString()} Token。`:['pet-battle','pet-auction','pvp','robbery','suggestion'].includes(n.type)?n.name:n.type==='axe-gift'?`因為 ${n.name} 貪心的結果，女神將他的財產平均分給其他人；你獲得 ${Math.max(0,-n.damage).toLocaleString()} Token。`:n.type==='nuke'?`${n.name} 使用核彈攻擊全體玩家，你被扣除 50,000 Token`:`${n.name} 對你開槍，扣除 5,000 Token`;when.textContent=new Date(n.createdAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'});item.append(who,when);$('noticeList').append(item);}
 if(!items.length)toast('目前沒有未讀玩家通知。');
 if(items.length){$('noticeStatus').textContent=items.every(n=>n.type==='suggestion')?'請至「商城」旁的「遊戲建議」查看完整回覆。':'Token 變動已計入目前餘額；查看通知不會重複扣款或發放。';openDialog('noticeDialog');}
}
let noticeBusy=false;
const queuedHitAnimations=new Set();
const hitKey=n=>`${n.type||'shot'}:${n.shooterId}:${n.id}`;
function playedHits(){try{return new Set(JSON.parse(localStorage.getItem('angus-hit-animations:'+cloud.player.id)||'[]'));}catch{return new Set();}}
function ackAnimations(notes){if(!notes.length)return;void cloud.request('notices',{method:'POST',body:JSON.stringify({events:[],animations:notes.map(n=>({id:n.id,shooterId:n.shooterId,type:n.type||'shot'}))})}).catch(()=>{});}
async function loadNotices(silent=false){
 if(noticeBusy||!ready||entryRequired||document.hidden||!cloud.player)return;
 if(axeStory?.active||silent&&(cloud.flushing||cloud.queue.length||actionBusy||shotBusy))return;
 noticeBusy=true;
 try{
  if(!silent)await cloud.flush();
  const revision=cloud.revision,result=await cloud.request('notices');
  if(revision!==cloud.revision||cloud.flushing||cloud.queue.length)return;
  cloud.player=result.player;cloud.revision++;cloud.onRecord(result.player);
  const played=playedHits();for(const n of result.notices)if(n.type==='shot'&&played.has(`${n.shooterId}:${n.id}`))played.add(hitKey(n));const fresh=result.notices.filter(n=>!n.animated&&!played.has(hitKey(n))&&!queuedHitAnimations.has(hitKey(n)));
  ackAnimations(result.notices.filter(n=>!n.animated&&played.has(hitKey(n))));
  if(silent&&fresh.some(n=>n.type==='pet-battle')&&engine.petEffects?.some(hit=>hit.killed&&Date.now()+(room.offset||0)-hit.visualAt<2800))return;
  if(!silent||fresh.length)showNotices(result.notices);
  for(const n of fresh){
   const key=hitKey(n);queuedHitAnimations.add(key);
   if(['pet-battle','pet-auction','profession-beg','pvp','robbery','suggestion'].includes(n.type)){
    const seen=playedHits();seen.add(key);try{localStorage.setItem('angus-hit-animations:'+cloud.player.id,JSON.stringify([...seen].slice(-1000)));}catch{}
    ackAnimations([n]);continue;
   }
   cinematics.play(n.type==='axe-gift'?'axe-gift':n.type==='nuke'?'nuke':'shot',{amount:Math.max(0,-n.damage),incoming:true,name:n.name,equipment:n.shooterEquipment,targetName:cloud.player.name,targetEquipment:save.equipment},()=>{
    const seen=playedHits();seen.add(key);try{localStorage.setItem('angus-hit-animations:'+cloud.player.id,JSON.stringify([...seen].slice(-1000)));}catch{}
    ackAnimations([n]);
   });
  }
 }catch{if(!silent)toast('通知暫時無法載入，可點「玩家通知」重試。');}
 finally{noticeBusy=false;}
}
setInterval(()=>void loadNotices(true),5000);
$('noticeButton').addEventListener('click',()=>void loadNotices());
$('noticeRead').addEventListener('click',async()=>{const button=$('noticeRead');button.disabled=true;try{const result=await cloud.mutate('notices',{events:noticeItems.map(n=>({id:n.id,shooterId:n.shooterId,type:n.type||'shot'}))});$('noticeDialog').close();showNotices(result.notices);}catch(error){$('noticeStatus').textContent=error.message;}finally{button.disabled=false;syncPause();}});
let renderFrame=0;
function queueFrame(){if(!document.hidden&&!renderFrame)renderFrame=requestAnimationFrame(frame);}
function frame(time){
  renderFrame=0;queueFrame();
  const step=gameClock.step(time,document.hidden);if(!step||!ready)return;
  petLoot.tick();autoFishing.tick(step.dt);
  const pauseChanged=wasPaused!==engine.paused;
  if(!engine.paused){for(let remaining=step.dt;remaining>0;){const dt=Math.min(.05,remaining);room.tick(dt);engine.update(dt);remaining-=dt;}renderer.draw(engine.paused?0:step.dt);updateMeters();}
  else if(pauseChanged||renderer.needsRedraw){room.tick(0);renderer.draw(0);}
  if(step.ui||pauseChanged){dungeon.tick();gm.paint();updatePowerUI();skills?.paint();autoFishing.paint();capture?.paint();pets?.tick();professions?.tick();backpack?.paint();}
  wasPaused=engine.paused;
}
function registerTools(){const context=document.modelContext;if(!context?.registerTool)return;const lifecycle=new AbortController();window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});const tools=[{name:'read_fishing_collection',title:'查看釣魚收藏',description:'Read caught fish, largest weights, total score, and the current game state on this device.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute(input){if(input&&Object.keys(input).length)throw new Error('No input properties accepted.');return{state:engine.state,total:save.total,score:save.score,boatPosition:engine.boat.x,swimmersPresent:engine.swimmers.length,collected:SPECIES.filter(s=>save.fish[s.id]).map(s=>({name:s.name,...save.fish[s.id]}))};}},{name:'start_fishing_cast',title:'拋出魚鉤',description:'Start one cast only when the game is ready and idle. Does not automatically catch a fish.',inputSchema:{type:'object',properties:{position:{type:'number',minimum:.08,maximum:.95}},additionalProperties:false},annotations:{readOnlyHint:false},execute(input={}){if(!input||Object.keys(input).some(k=>k!=='position')||(input.position!==undefined&&(!Number.isFinite(input.position)||input.position<.08||input.position>.95)))throw new Error('Position must be between 0.08 and 0.95.');if(!ready||engine.paused||!['idle','escape'].includes(engine.state))throw new Error('The game is not ready for a cast.');engine.cast(input.position);return{state:engine.state,position:engine.hook.x};}}];for(const tool of tools){try{Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch{}}
}
async function init(){
  refreshSound();updateStats();syncRealm();
  $('nameInput').value=cloud.preference.name||'';openDialog('entryDialog');
  profileReady=cloud.load().catch(()=>null);void profileReady.then(()=>accountEntry.load());void cloud.refreshRanking();
  const progress=new EntryProgress(state=>entry.progress(state));
  try{
    assets=await loadGameAssets(progress);updateDragonInventory(true);
    renderer=new GameRenderer($('game'),engine,assets);renderer.setQuality(graphicsId);new ResizeObserver(()=>renderer.resize()).observe($('scene'));
    ready=true;progress.finish();$('loading').hidden=true;setInterface();showDeferredTreasure();registerTools();queueFrame();
  }catch(error){
    progress.fail();$('loading').replaceChildren();const title=document.createElement('strong');title.textContent='海灣暫時載入不成功';
    const hint=document.createElement('span');hint.textContent='確認網路連線後，再試一次。';
    const retry=document.createElement('button');retry.className='primary';retry.textContent='重新載入';
    retry.addEventListener('click',()=>location.reload());$('loading').append(title,hint,retry);
    console.error('Fishing assets could not load:',error);
  }
}
init();

window.addEventListener('player-health-change',()=>{if(renderer)renderer.needsRedraw=true;});

initPlayerTrading(cloud,{assets:()=>assets,enabled:()=>ready&&!entryRequired,open:openDialog,notice:toast});
initSuggestions(cloud, {enabled: () => ready && !entryRequired, open: openDialog});
initCompanies(cloud,{enabled:()=>ready&&!entryRequired,open:openDialog,notice:toast,assets:()=>assets});

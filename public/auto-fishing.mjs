import {SPECIES,tensionZone,catchPoints} from './engine.mjs';
import {setChanged} from './performance.mjs';
export class AutoFishing {
 constructor(engine){this.engine=engine;this.active=false;this.mode='near';this.closeResults=true;this.targetId=null;this.elapsed=0;this.resultTime=0;this.catches=0;this.status='尚未啟動';}
 start(){this.active=true;this.targetId=null;this.elapsed=0;this.resultTime=0;this.catches=0;}
 stop(){this.active=false;this.engine.setHolding(false);this.status='已停止 · 可自由操作';}
 choose(questIndex){const e=this.engine;return e.fish.filter(f=>!f.hostile&&!f.owner&&!f.cooldown&&!f.flight&&f.kind==='fish'&&f.x>=.08&&f.x<=.94).sort((a,b)=>{
  if(this.mode==='quest'&&questIndex!==undefined){const match=Number(b.index===questIndex)-Number(a.index===questIndex);if(match)return match;}
  if(this.mode==='value'){const value=catchPoints(b)-catchPoints(a);if(value)return value;}
  return Math.hypot(a.x-e.hook.x,a.y-e.hook.y)-Math.hypot(b.x-e.hook.x,b.y-e.hook.y);
 })[0];}
 tick(dt,{available=true,connected=true,resultReady=false,finishResult=()=>{},questIndex}={}){
  if(!this.active)return;const e=this.engine;
  if(!available||!connected){e.setHolding(false);this.status=connected?'等待選單或操作結束':'等待釣場恢復同步';return;}
  if(resultReady){this.status=this.closeResults?'漁獲入帳，準備下一竿':'等待收起漁獲結果';if(this.closeResults){this.resultTime+=dt;if(this.resultTime>=1.8){this.resultTime=0;this.catches++;finishResult();}}return;}
  this.resultTime=0;
  if(e.paused||e.stormCharge||e.bombCharge||e.stormTime||e.bombEffect||e.special){e.setHolding(false);this.status='等待釣場恢復';return;}
  this.elapsed+=dt;
  if(['idle','escape'].includes(e.state)){
   if(this.elapsed<.7)return;const target=this.choose(questIndex);if(!target){this.status='等待魚群游回來';return;}
   this.targetId=target.uid;this.elapsed=0;e.cast(target.x);this.status=`拋竿 · ${SPECIES[target.index].name}`;
  }else if(e.state==='sinking'){
   let target=e.fish.find(f=>f.uid===this.targetId&&!f.hostile&&!f.owner&&!f.cooldown&&!f.flight);
   if(!target){target=this.choose(questIndex);this.targetId=target?.uid;}
   if(target){e.moveAim(target.x,target.y);this.status=`追蹤 · ${SPECIES[target.index].name}`;}else this.status='等待可爭搶的魚';
  }else if(e.state==='bite'){
   if(e.target?.kind!=='fish'){e.escape('自動釣魚放開人物或物品，繼續找魚。');return;}
   if(e.stateTime>.28){e.action();this.status='自動收線';}
  }else if(e.state==='fight'){
   const zone=tensionZone(e.target,e.steadyRank),mid=(zone.low+zone.high)/2,margin=Math.min(.022,zone.width*.15);
   if(e.tension>mid+margin)e.setHolding(false);else if(e.tension<mid-margin)e.setHolding(true);
   this.status=`穩定收線 · ${Math.round(e.progress*100)}%`;
  }else if(e.state==='landing'||e.state==='result')this.status='漁獲入帳中';
 }
}
export function initAutoFishing(engine,options){
 const $=id=>document.getElementById(id),pilot=new AutoFishing(engine);let backgroundCatches=0,backgroundPoints=0;
 try{const s=JSON.parse(localStorage.getItem('angus-auto-settings')||'{}');if(['near','value','quest'].includes(s.mode))pilot.mode=s.mode;if(typeof s.closeResults==='boolean')pilot.closeResults=s.closeResults;}catch{}
 $('autoMode').value=pilot.mode;$('autoClose').checked=pilot.closeResults;
 const save=()=>{pilot.mode=$('autoMode').value;pilot.closeResults=$('autoClose').checked;try{localStorage.setItem('angus-auto-settings',JSON.stringify({mode:pilot.mode,closeResults:pilot.closeResults}));}catch{}};
 $('autoMode').onchange=save;$('autoClose').onchange=save;
 $('autoToggle').onclick=()=>{if(pilot.active){pilot.stop();engine.autoFishingActive=false;void control('stop');}else if(options.canStart()){save();pilot.start();engine.autoFishingActive=true;void control('start');}paint();};
 $('autoSettingsButton').onclick=()=>{const panel=$('autoSettings');panel.hidden=!panel.hidden;$('autoSettingsButton').setAttribute('aria-expanded',String(!panel.hidden));};
 function paint(){setChanged($('autoToggle'),'textContent',pilot.active?'■ 停止自動釣魚':'▶ 開始自動釣魚');$('autoToggle').setAttribute('aria-pressed',String(pilot.active));setChanged($('autoToggle'),'disabled',!pilot.active&&!options.canStart());setChanged($('autoStatus'),'textContent',pilot.status);setChanged($('autoCatchCount'),'textContent',`本次 ${pilot.catches} 尾`);$('autoDock').classList.toggle('running',pilot.active);}
 async function control(action){if(!options.send)return;try{const result=await options.send(action,pilot.mode);if(action==='start'){backgroundCatches=0;backgroundPoints=0;}const delta=Math.max(0,(result?.session?.catches||0)-backgroundCatches),points=Math.max(0,(result?.session?.points||0)-backgroundPoints);if(delta){pilot.catches+=delta;backgroundCatches+=delta;backgroundPoints+=points;pilot.status=`背景釣獲 ${delta} 尾 · +${points.toLocaleString()} Token`;options.notice?.(pilot.status);}if(action==='foreground'&&result?.session&&!result.session.enabled){pilot.stop();engine.autoFishingActive=false;options.notice?.('背景自動釣魚已結束，可重新啟動。');}}catch(error){if(action==='start'){pilot.stop();engine.autoFishingActive=false;}options.notice?.(error.message);}paint();}
 const manual=()=>{if(pilot.active){pilot.stop();engine.autoFishingActive=false;void control('stop');paint();}};
 const background=()=>{if(pilot.active){engine.autoFishingActive=true;pilot.status='伺服器正在接續背景釣魚';options.background?.(pilot.mode);}};
 const resume=async()=>{if(pilot.active)await control('foreground');};
 for(const id of ['game','actionButton','boatLeft','boatRight','releaseCatchButton'])$(id).addEventListener('pointerdown',manual,{capture:true});
 window.addEventListener('keydown',event=>{if(['KeyA','KeyD','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.code)&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes(event.target.tagName))manual();});
 return {pilot,tick(dt){pilot.tick(dt,options.context());},paint,stop:manual,background,resume};
}

import {drawPet} from './pet-art.mjs';
import {CAPTURE_BALLS,captureBall,captureRate,captureName,visibleCaptureTargets} from './capture-rules.mjs';
import {drawCaptureBall} from './capture-art.mjs';
import {paintCaptured,paintTank,paintCapture} from './aquarium-art.mjs';
import {sharedPosition} from './multiplayer.mjs';
import {worldPosition} from './world-state.mjs';
import {habitatName} from './engine.mjs';
import {FrameClock} from './performance.mjs';

const pageSize=12;
export function aquariumPage(entries,page=0,filter='all'){
 const filtered=entries.filter(e=>filter==='all'||(filter==='fish'?e.target.kind==='fish':e.target.kind!=='fish'));
 const total=filtered.reduce((n,e)=>n+e.count,0),pages=Math.max(1,Math.ceil(total/pageSize)),current=Math.min(Math.max(0,page),pages-1),occupants=[];
 let skip=current*pageSize;
 for(const entry of filtered){if(skip>=entry.count){skip-=entry.count;continue;}const n=Math.min(pageSize-occupants.length,entry.count-skip);for(let i=0;i<n;i++)occupants.push(entry);skip=0;if(occupants.length===pageSize)break;}
 return {filtered,total,pages,current,occupants};
}
const position=(t,now)=>t.kind==='fish'?sharedPosition(t,now):worldPosition(t,now);

export function initCapture(cloud,engine,room,options){
 const $=id=>document.getElementById(id),dialog=$('captureDialog'),tankDialog=$('aquariumDialog');
 let selectedBall='capture-basic',selectedUid=null,busy=false,animation=null,pending=null,entries=[],page=0,filter='all',view=aquariumPage([]),frame=0,visualTime=0,lastRefresh=0,targetSignature='',owner=null,loading=false,loadGeneration=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,visualClock=new FrameClock(reduced?20:30);
 const pendingKey=()=>`angus-capture-v1:${cloud.player?.id||''}`;
 function savePending(value){pending=value;try{if(value)localStorage.setItem(pendingKey(),JSON.stringify(value));else localStorage.removeItem(pendingKey());}catch{}}
 function identify(){
  const id=cloud.player?.id;if(owner===id)return;owner=id;entries=[];page=0;animation=null;selectedUid=null;targetSignature='';loadGeneration++;loading=false;
  try{pending=JSON.parse(localStorage.getItem(pendingKey())||'null');}catch{pending=null;}
  if(pending?.playerId!==id)pending=null;
 }
 function count(ball){return cloud.player?.isGm?'∞':cloud.player?.[ball.field]||0;}
 function drawThumb(canvas,target){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(target.kind==='released-pet'){drawPet(ctx,options.assets(),target.pet.target,canvas.width/2,canvas.height/2,75,target.pet.stage,0,-1,true,target.pet.zombie);return;}paintCaptured(ctx,options.assets(),target,canvas.width/2,canvas.height/2,canvas.width*.9,canvas.height*.88);}
 function paintBalls(){
  const holder=$('captureBalls');holder.replaceChildren();
  for(const ball of CAPTURE_BALLS){
   const button=document.createElement('button');button.type='button';button.className='capture-ball-option';button.disabled=ball.locked||busy||!!pending;button.setAttribute('aria-pressed',String(selectedBall===ball.id));
   const art=document.createElement('canvas');art.width=160;art.height=132;art.setAttribute('aria-hidden','true');drawCaptureBall(art.getContext('2d'),80,65,49,ball.style,0,.5);
   const name=document.createElement('strong');name.textContent=ball.name;const detail=document.createElement('small');detail.textContent=ball.locked?'尚未開放':`${ball.rate*100}% 捕獲率`;const stock=document.createElement('span');stock.textContent=ball.locked?'敬請期待':`持有 ${count(ball)} 顆`;
   button.append(art,name,detail,stock);button.onclick=()=>{selectedBall=ball.id;paintBalls();paintAction();};holder.append(button);
  }
 }
 function targets(){return room.realm===engine.realm&&Date.now()-room.lastSync<10000?visibleCaptureTargets(room.rows,Date.now()+room.offset,position):[];}
 function paintTargets(force=false){
  if(busy||animation)return;
  const list=targets(),signature=list.map(t=>t.uid).join('|');
  if(!list.some(t=>t.uid===selectedUid))selectedUid=null;
  if(!force&&targetSignature===signature){paintAction();return;}targetSignature=signature;
  const grid=$('captureTargets');grid.replaceChildren();
  for(const target of list){
   const button=document.createElement('button');button.type='button';button.className='capture-target';button.setAttribute('aria-pressed',String(target.uid===selectedUid));button.dataset.uid=target.uid;
   const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;canvas.setAttribute('aria-hidden','true');drawThumb(canvas,target);
   const name=document.createElement('span');name.textContent=captureName(target);button.append(canvas,name);
   button.onclick=()=>{if(busy||pending)return;selectedUid=target.uid;for(const other of grid.children)other.setAttribute('aria-pressed',String(other===button));paintAction();};grid.append(button);
  }
  $('captureEmpty').hidden=list.length>0;$('captureLocation').textContent=`${habitatName(engine.realm)} · ${list.length} 個可捕捉目標`;
  paintAction();
 }
 function paintAction(){
  const ball=captureBall(selectedBall),target=targets().find(t=>t.uid===selectedUid),button=$('captureThrow');
  $('captureShop').disabled=busy;button.disabled=busy||!!animation||(!pending&&(!target||ball.locked||!count(ball)));
  button.textContent=busy?'投球中…':pending?'重試確認這次捕捉':target?`投出${ball.name} · ${Math.round(captureRate(ball,target)*100)}%`:'先選擇一個目標';
  $('captureSelection').textContent=pending?'上次投球尚待確認；重試不會重複消耗。':target?`目標：${captureName(target)} · 每次消耗 1 顆${target.kind==='released-pet'?' · 野放寵物捕獲率 +50 個百分點':''}`:'選球，再選場上的生物或人物。';
 }
 function showSetup(){animation=null;$('captureSetup').hidden=false;$('captureStage').hidden=true;$('captureAgain').hidden=true;$('captureToTank').hidden=true;paintBalls();paintTargets(true);paintAction();}
 async function throwBall(){
  if(busy||animation||!options.enabled())return;identify();
  let attempt=pending;
  if(!attempt){
   const target=targets().find(t=>t.uid===selectedUid),ball=captureBall(selectedBall);if(!target||!count(ball)||ball.locked)return;
   attempt={playerId:cloud.player.id,id:crypto.randomUUID(),uid:target.uid,ballId:ball.id,client:room.client,target};savePending(attempt);
  }
  busy=true;const flight={elapsed:0,resultAt:null,lastCue:null,target:attempt.target,ball:captureBall(attempt.ballId),result:null,error:false,done:false};animation=flight;
  $('captureSetup').hidden=true;$('captureStage').hidden=false;$('captureAgain').hidden=true;$('captureToTank').hidden=true;$('captureStatus').textContent=`${captureName(attempt.target)}，就決定是你了！`;paintAction();options.sound('cast');startFrames();
  try{
   const result=await cloud.mutate('capture',{id:attempt.id,uid:attempt.uid,ballId:attempt.ballId,client:attempt.client});
   savePending(null);flight.result=result.capture;flight.resultAt=flight.elapsed;
   if(result.capture.success){room.rows=room.rows.filter(t=>t.uid!==attempt.uid);void room.poll();}
  }catch(error){
   if([400,401,403,409].includes(error.status))savePending(null);
   flight.error=true;flight.message=error.message;flight.failed=true;flight.resultAt=flight.elapsed;
  }finally{busy=false;paintAction();}
 }
 function finishAnimation(){
  if(!animation||animation.done)return;animation.done=true;
  const result=animation.result;
  if(result){$('captureStatus').textContent=result.success?`${captureName(result.target)} 已住進你的水族箱！`:`${captureName(result.target)} 掙脫了，這次消耗 1 顆${animation.ball.name}。`;if(result.success)options.sound('land');else options.sound('escape');}
  else $('captureStatus').textContent=animation.message||'結果尚待確認，請重試原本的捕捉。';
  $('captureAgain').hidden=false;$('captureAgain').textContent=pending?'重試確認':'繼續捕捉';$('captureToTank').hidden=!result?.success;
 }
 function paintInventory(){
  view=aquariumPage(entries,page,filter);page=view.current;
  $('aquariumTotal').textContent=entries.reduce((n,e)=>n+e.count,0).toLocaleString();$('aquariumSpecies').textContent=entries.length;
  $('aquariumPage').textContent=`第 ${page+1} / ${view.pages} 缸`;$('aquariumPrev').disabled=page===0;$('aquariumNext').disabled=page+1>=view.pages;
  $('aquariumEmpty').hidden=view.total>0;$('aquariumRoster').replaceChildren();
  for(const entry of view.filtered){
   const card=document.createElement('article');card.className='aquarium-resident';const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;canvas.setAttribute('aria-hidden','true');drawThumb(canvas,entry.target);
   const copy=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('small');name.textContent=captureName(entry.target);detail.textContent=`${habitatName(entry.realm)} · ${entry.count.toLocaleString()} 位`;copy.append(name,detail);card.append(canvas,copy);$('aquariumRoster').append(card);
  }
 }
 async function loadTank(){
  if(loading)return;loading=true;const generation=++loadGeneration,id=cloud.player?.id;
  $('aquariumStatus').textContent='正在迎接你的收藏…';$('aquariumRefresh').disabled=true;
  try{const result=await cloud.request('aquarium');if(generation!==loadGeneration||id!==cloud.player?.id)return;entries=result.entries;paintInventory();$('aquariumStatus').textContent=entries.length?'保留原本游法與招式；缸內特效只供觀賞，收藏不會消失。':'還沒有住客。帶上捕捉球，把喜歡的牠帶回來。';}
  catch(error){if(generation===loadGeneration)$('aquariumStatus').textContent=error.message+'，可按重新整理重試。';}
  finally{if(generation===loadGeneration){loading=false;$('aquariumRefresh').disabled=false;}}
 }
 function openTank(){if(!options.enabled())return;identify();options.stopFishing();options.open('aquariumDialog');paintInventory();void loadTank();startFrames();}
 function openCapture(){
  if(!options.enabled())return;identify();options.stopFishing();room.release();if(!['idle','escape'].includes(engine.state))engine.reset();
  options.open('captureDialog');if(busy){startFrames();return;}selectedBall=pending?.ballId||selectedBall;showSetup();$('captureStatus').textContent='捕獲的生物與 NPC 永久收藏，不會額外增加或扣除 Token。';void room.poll();startFrames();
 }
 function startFrames(){if(!frame)frame=requestAnimationFrame(animate);}
 function animate(time){
  frame=0;if(!dialog.open&&!tankDialog.open)return;
  const step=visualClock.step(time,document.hidden);if(!step){startFrames();return;}visualTime+=step.dt;
  if(dialog.open){
   if(animation){
    animation.elapsed+=step.dt;const canvas=$('captureCanvas'),height=canvas.clientWidth<600?680:520;if(canvas.height!==height)canvas.height=height;
    const phase=paintCapture(canvas.getContext('2d'),canvas.width,canvas.height,animation.elapsed,animation,options.assets(),reduced);
    const cue=phase.shake?'shake:'+phase.shake:phase.phase==='drop'&&phase.progress>.55?'drop':null;
    if(cue&&cue!==animation.lastCue){animation.lastCue=cue;options.sound(cue==='drop'?'capture-drop':'capture-shake');}
    if(!busy&&phase.done)finishAnimation();
   }
   else if(time-lastRefresh>900){lastRefresh=time;paintTargets();}
  }
  if(tankDialog.open){const canvas=$('aquariumCanvas');const height=canvas.clientWidth<600?720:440;if(canvas.height!==height)canvas.height=height;paintTank(canvas.getContext('2d'),canvas.width,canvas.height,visualTime,view.occupants,options.assets(),reduced);}
  startFrames();
 }
 $('captureButton').onclick=openCapture;$('aquariumButton').onclick=openTank;$('aquariumDockButton').onclick=openTank;
 $('captureThrow').onclick=()=>void throwBall();$('captureAgain').onclick=()=>{showSetup();if(pending)void throwBall();};
 $('captureToTank').onclick=()=>{dialog.close();openTank();};$('aquariumCapture').onclick=()=>{tankDialog.close();openCapture();};
 $('captureShop').onclick=()=>{if(busy)return;dialog.close();options.shop();};$('aquariumRefresh').onclick=()=>void loadTank();
 $('aquariumPrev').onclick=()=>{page--;paintInventory();};$('aquariumNext').onclick=()=>{page++;paintInventory();};
 for(const button of document.querySelectorAll('[data-aquarium-filter]'))button.onclick=()=>{filter=button.dataset.aquariumFilter;page=0;for(const other of document.querySelectorAll('[data-aquarium-filter]'))other.setAttribute('aria-pressed',String(other===button));paintInventory();};
 for(const d of [dialog,tankDialog])d.addEventListener('close',()=>{if(!dialog.open&&!tankDialog.open){cancelAnimationFrame(frame);frame=0;visualClock.reset();}});
 function paint(){identify();const stock=CAPTURE_BALLS.filter(b=>!b.locked).map(b=>`${b.name} ${count(b)}`).join(' · ');if($('captureStock').textContent!==stock)$('captureStock').textContent=stock;$('captureButton').disabled=!options.enabled()||busy;$('aquariumDockButton').disabled=!options.enabled();}
 return {paint,get busy(){return busy;},get pending(){return pending;}};
}

import {initDungeon,BOSSES} from './dungeon.mjs';
import {ArcadeSession} from './arcade-session.mjs';
import {setChanged} from './performance.mjs';
export {BOSSES};
export function initArcade(cloud,options){
 const legacy=initDungeon(cloud,options),button=document.getElementById('dungeonButton'),openLegacy=button.onclick;
 const legacyDialog=document.getElementById('dungeonDialog');
 const dialog=document.createElement('dialog');dialog.id='arcadeDialog';dialog.className='arcade-dialog';dialog.setAttribute('aria-label','五大海怪秘境');
 dialog.innerHTML='<div class="arcade-shell"><span>ANGUS · 五大海怪秘境</span><button type="button" class="arcade-back">返回釣場</button></div><p class="arcade-loading" role="status">正在開啟海怪秘境…</p><div class="arcade-content"></div>';
 document.body.append(dialog);
 let frame=null,childBusy=false,opening=false;
 const key=()=>`angus-arcade-pending:${cloud.player?.id}`;
 const session=new ArcadeSession(cloud,{
  read(){try{return JSON.parse(localStorage.getItem(key())||'null');}catch{return null;}},
  write(value){try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{throw new Error('無法保存本次操作，請允許瀏覽器儲存後再試。');}}
 });
 function close(){if(childBusy||session.busy||opening)return;frame?.remove();frame=null;dialog.close();options.pause();}
 dialog.querySelector('.arcade-back').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 window.addEventListener('message',async event=>{
  if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin)return;
  const m=event.data;if(!m||m.channel!=='angus-arcade')return;
  if(m.type==='close'){close();return;}
  if(m.type==='busy'){childBusy=m.value===true;dialog.querySelector('.arcade-back').disabled=childBusy;return;}
  if(m.type!=='request'||typeof m.id!=='string'||!['sync','begin','reveal','cashout','claim'].includes(m.action))return;
  const target=event.source;
  try{const data=await session.send(m.action,m.payload);target.postMessage({channel:'angus-arcade',type:'response',id:m.id,data},location.origin);}
  catch(error){target.postMessage({channel:'angus-arcade',type:'response',id:m.id,error:error.message},location.origin);}
 });
 async function open(){
  if(!options.enabled()||opening)return;opening=true;
  try{
   await cloud.flush();
   const old=await cloud.request('dungeon');
   let pendingOld=null;try{pendingOld=localStorage.getItem(`angus-dungeon-pending:${cloud.player?.id}`);}catch{}
   if(pendingOld||old.run?.status==='active'||(old.run?.status==='won'&&old.run.choice<0)){
    await openLegacy();return;
   }
   childBusy=false;dialog.querySelector('.arcade-back').disabled=false;
   const loading=dialog.querySelector('.arcade-loading');loading.hidden=false;
   frame=document.createElement('iframe');frame.title='海怪秘境：五種副本遊戲';frame.src='/arcade/index.html?v=37';
   frame.onload=()=>{loading.hidden=true;};dialog.querySelector('.arcade-content').replaceChildren(frame);
   dialog.showModal();options.onEnter();options.pause();
  }catch(error){options.notice(error.message);}finally{opening=false;}
 }
 button.onclick=open;
 // Finish outstanding old rewards, then continue into the new games.
 legacyDialog.querySelector('.dungeon-again').onclick=()=>{legacyDialog.close();options.pause();void open();};
 return {images:legacy.images,tick(){
  setChanged(button,'disabled',!options.enabled()||opening);
  const eligible=cloud.player?.arcadeUnlocked||cloud.player?.isGm||Math.max(cloud.player?.earned||0,cloud.player?.score||0)>=100000;
  setChanged(document.getElementById('dungeonEntryStatus'),'textContent',opening?'正在確認副本紀錄…':eligible?'自訂投入 100～100,000 Token · 進入秘境':'累積 100,000 Token 解鎖 · 點我查看');
 }};
}

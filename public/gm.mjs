import {initGmStocks} from './gm-stocks-ui.mjs';
import {initGmLevels} from './gm-levels-ui.mjs';
import {TRAVEL_SCENES} from './engine.mjs';
import {setChanged} from './performance.mjs';
import {initGmGifts} from './gm-gifts.mjs';

export const resourceLabel=(record,key)=>record?.isGm?'∞':Number(record?.[key]||0).toLocaleString();
export const canCachePlayer=record=>!record?.isGm;

export function initGm(cloud,{open,enabled,beforeSwitch,onRealm,notice,setBusy}){
 const $=id=>document.getElementById(id);let busy=false,lastRealm,levels,stocks;
 const select=$('gmRealm');
 for(const scene of TRAVEL_SCENES){const option=document.createElement('option');option.value=scene.id;option.textContent=scene.name;select.append(option);}
 function paint(){
  const active=cloud.player?.isGm===true;
  setChanged($('gmToolbar'),'hidden',!active);setChanged(document.querySelector('.offline-panel'),'hidden',active);
  setChanged($('gmLoginForm'),'hidden',active);setChanged($('gmAccountPanel'),'hidden',!active);
  setChanged($('gmSwitchRealm'),'disabled',busy||!enabled());setChanged($('gmLogout'),'disabled',busy);
  if(cloud.player&&lastRealm!==cloud.player.realm){lastRealm=cloud.player.realm;select.value=lastRealm;}
 }
 function show(){paint();$('gmError').textContent='';$('gmPassword').value='';open('gmDialog');if(!cloud.player?.isGm)$('gmAccount').focus();else{gifts.open();levels.open();stocks.open();}}
 $('gmEntry').addEventListener('click',show);$('gmManage').addEventListener('click',show);
 async function changeIdentity(action,payload={}){
  if(busy||!enabled())return;busy=true;setBusy(true);$('gmSubmit').disabled=true;$('gmError').textContent='';paint();
  try{
   await beforeSwitch();await cloud.flush();
   if(cloud.queue.some(item=>item.playerId===cloud.player?.id))throw new Error('請先讓漁獲完成同步，再切換帳號。');
   await cloud.request('gm',{method:'POST',body:JSON.stringify({action,...payload})});
   $('gmPassword').value='';location.reload();
  }catch(error){$('gmError').textContent=error.message;busy=false;setBusy(false);$('gmSubmit').disabled=false;paint();}
 }
 $('gmLoginForm').addEventListener('submit',event=>{
  event.preventDefault();const account=$('gmAccount').value,password=$('gmPassword').value;
  if(!account||!password)return;
  void changeIdentity('login',{account,password});
 });
 $('gmLogout').addEventListener('click',()=>void changeIdentity('logout'));
 $('gmSwitchRealm').addEventListener('click',async()=>{
  if(busy||!enabled())return;const realm=select.value;busy=true;setBusy(true);paint();
  try{await beforeSwitch();await cloud.mutate('gm',{action:'realm',realm});onRealm();notice('已前往 '+TRAVEL_SCENES.find(scene=>scene.id===realm).name);}
  catch(error){notice(error.message);}finally{busy=false;setBusy(false);paint();}
 });
 $('gmDialog').addEventListener('close',()=>{$('gmPassword').value='';});
 stocks=initGmStocks(cloud,{enabled:()=>!busy&&enabled(),setBusy(value){busy=value;setBusy(value);paint();}});
 levels=initGmLevels(cloud,{enabled:()=>!busy&&enabled(),setBusy(value){busy=value;setBusy(value);paint();}});
 const gifts=initGmGifts(cloud,{enabled:()=>!busy&&enabled(),setBusy(value){busy=value;setBusy(value);paint();}});
 return {paint};
}

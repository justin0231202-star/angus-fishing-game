import {eventId} from './cloud.mjs';
const KEY='angus-nuke-v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}};
const write=value=>{try{if(value)localStorage.setItem(KEY,JSON.stringify(value));else localStorage.removeItem(KEY);}catch{}};
export function initNukeWeapon(cloud,{enabled,open,cinematics,equipment,notice,broadcast,get=id=>document.getElementById(id)}){
 let pending=read(),busy=false,loadoutOwner=null;
 const modes=['standard','radiation','emp'];
 function loadout(){if(loadoutOwner===cloud.player?.id)return;loadoutOwner=cloud.player?.id;let saved;try{saved=JSON.parse(localStorage.getItem('angus-nuke-loadout:'+loadoutOwner)||'null');}catch{}for(let i=0;i<3;i++)get('nukeMode'+i).value=modes.includes(saved?.[i])?saved[i]:modes[i];}
 for(let i=0;i<3;i++)get('nukeMode'+i).addEventListener('change',()=>{try{localStorage.setItem('angus-nuke-loadout:'+cloud.player?.id,JSON.stringify(modes.map((_,j)=>get('nukeMode'+j).value)));}catch{}});

 const own=()=>pending?.playerId===cloud.player?.id;
 function paint(){
  loadout();
  get('nukeCount').textContent=cloud.player?.isGm?'∞':Number(cloud.player?.nukes||0).toLocaleString();
  get('nukeButton').disabled=busy||!enabled()||(!own()&&!cloud.player?.isGm&&!cloud.player?.nukes);
  get('nukeConfirm').disabled=busy;get('nukeConfirm').textContent=busy?'正在確認發射…':own()?'重試確認同一枚核彈':'發射 1 枚 · 全體 −50,000';
 }
 get('nukeButton').addEventListener('click',()=>{
  if(busy||!enabled())return;
  if(!own()){pending=null;write(null);}
  get('nukeStatus').textContent=own()?'上次發射結果尚未確認；重試不會重複消耗核彈或扣款。':'';paint();open('nukeDialog');
 });
 get('nukeConfirm').addEventListener('click',async()=>{
  if(busy||!enabled()||!cloud.player)return;
  if(!own()){pending={id:eventId(),playerId:cloud.player.id,mode:get('nukeMode'+get('nukeSlot').value).value};write(pending);}
  busy=true;paint();get('nukeDialog').close();
  const animation=cinematics.play('nuke',{pending:true,name:cloud.player.name,equipment:equipment()});
  try{
   const result=await cloud.mutate('nuke',{id:pending.id,mode:pending.mode||'standard'});pending=null;write(null);
   animation.resolve({...result.nuke,name:cloud.player.name,equipment:equipment()});
   notice(`核彈命中 ${result.nuke.victimCount} 位玩家，每人 −50,000 Token！`);void broadcast();
  }catch(error){
   animation.skip();if([400,401,403,409].includes(error.status)){pending=null;write(null);}
   get('nukeStatus').textContent=error.message+(pending?' 可重試確認同一枚核彈，不會重複扣款。':'');open('nukeDialog');
  }finally{busy=false;paint();}
 });
 return {paint,get busy(){return busy;},get pending(){return own()?pending:null;}};
}

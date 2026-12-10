import {SPECIES} from './engine.mjs';
import {drawPetHealth} from './pet-health-art.mjs';
import {decayPetPixels} from './undead-art.mjs';
import {drawCachedLabel} from './render-cache.mjs';
import {drawSignature} from './pet-signatures.mjs';
import {petPose} from './pet-position.mjs';
export {petPose};
import {drawEvolvedPet} from './pet-sprites.mjs';
import {paintCaptured} from './aquarium-art.mjs';
import {petDefinition,PET_STAGES} from './pet-rules.mjs';
const decayCache=new WeakMap();
export function drawPet(ctx,assets,target,x,y,size,stage=0,time=0,dir=-1,reduced=false,zombie=false){
 if(zombie&&assets&&typeof document!=='undefined'){
  drawUndead(ctx,assets,target,x,y,size,stage,time,dir,reduced);return;
 }
 const def=petDefinition(target);if(!def)return;stage=Math.max(0,Math.min(3,Math.floor(stage)));
 const body=size*(target.kind==='fish'?PET_STAGES[stage].scale:.9);
 if(target.hybrid||target.kind==='fish'&&SPECIES[target.index]?.fusion){
  paintCaptured(ctx,assets,target,x,y,body,body*.8,dir,1,{angle:reduced?0:Math.sin(time*1.7)*.035});
  if(stage>0){ctx.save();ctx.translate(x,y);ctx.strokeStyle=['','#7ce3bf','#c39aff','#ffd278'][stage];ctx.lineWidth=1+stage;for(let i=0;i<stage;i++){ctx.beginPath();ctx.ellipse(0,body*.22+i*5,body*(.32+i*.04),body*.1,0,0,Math.PI*2);ctx.stroke();}ctx.restore();}return;
 }
 if(stage>0&&drawEvolvedPet(ctx,assets,target,x,y,body,stage,time,dir,reduced))return;
 // The original silhouette is retained while its evolution artwork loads.
 paintCaptured(ctx,assets,target,x,y,body,body*.8,dir,1,{angle:reduced?0:Math.sin(time*1.7)*.035});
}

function drawUndead(ctx,assets,target,x,y,size,stage,time,dir,reduced){
 let cache=decayCache.get(assets);if(!cache){cache=new Map();decayCache.set(assets,cache);}
 const key=petDefinition(target).key+':'+stage+':'+(assets.petArtVersion||0);
 let art=cache.get(key);
 if(!art){
  const n=220;art=document.createElement('canvas');art.width=art.height=n;
  const c=art.getContext('2d');drawPet(c,assets,target,n/2,n/2,120,stage,0,-1,true);
  const data=decayPetPixels(c.getImageData(0,0,n,n),target,stage);
  c.putImageData(data,0,0);if(cache.size>=80)cache.clear();cache.set(key,art);
 }
 ctx.save();ctx.translate(x,y);ctx.scale(dir===1?-1:1,1);if(!reduced)ctx.rotate(Math.sin(time*1.7)*.035);
 const side=size*art.width/120;ctx.drawImage(art,-side/2,-side/2,side,side);ctx.restore();
}
export function receivePetEffect(engine,event,now){
 if(!event?.id||now-event.at>5000)return;engine.petEffects??=[];
 if(engine.petEffects.some(e=>e.id===event.id&&e.ownerId===event.ownerId))return;
 engine.petEffects.push({...event,visualAt:now});
 if(event.killed&&event.victim?.ownerId===engine.playerId)engine.petBattleDirty=true;engine.petEffects=engine.petEffects.slice(-32);
 engine.skillVictims??=new Map();for(const f of event.collected||[])engine.skillVictims.set(f.uid,engine.time+10);
}
function strokeAttack(ctx,event,from,targets,W,H,progress,reduced){
 if(event.special&&drawSignature(ctx,event.skill,from,targets,W,H,progress,reduced))return;
 const def=petDefinition(event.pet.target),color=def?.accent||'#9ff';ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=event.special?4:2;ctx.globalAlpha=Math.max(0,1-progress);
 for(const target of targets){const x=target.x*W,y=target.y*H;
  if(event.mode==='net'){for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(x-32+i*16,y-32);ctx.lineTo(x-32+i*16,y+32);ctx.moveTo(x-32,y-32+i*16);ctx.lineTo(x+32,y-32+i*16);ctx.stroke();}}
  else if(['wave','void','burst'].includes(event.mode)){ctx.beginPath();ctx.ellipse(x,y,12+progress*75,8+progress*34,0,0,Math.PI*2);ctx.stroke();}
  else if(event.mode==='flame'){for(let i=0;i<5;i++){const px=x-24+i*12;ctx.beginPath();ctx.moveTo(px-6,y+14);ctx.quadraticCurveTo(px-14,y-5,px+4,y-28-(i%2)*18);ctx.quadraticCurveTo(px+16,y-2,px+6,y+14);ctx.fill();}}
  else{ctx.beginPath();ctx.moveTo(from.x*W,from.y*H);if(event.mode==='chain'){for(let i=1;i<6;i++)ctx.lineTo(from.x*W+(x-from.x*W)*i/6,from.y*H+(y-from.y*H)*i/6+(i%2?8:-8));}ctx.lineTo(x,y);ctx.stroke();}
  if(!reduced)for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*10,y+Math.sin(a)*10);ctx.lineTo(x+Math.cos(a)*(16+progress*20),y+Math.sin(a)*(16+progress*20));ctx.stroke();}
 }
 if(event.special){ctx.font='700 14px system-ui';ctx.textAlign='center';ctx.fillText(event.skill,Math.max(90,Math.min(W-90,from.x*W)),from.y*H-45);}
 ctx.restore();
}
export function drawRoomPets(renderer){
 const {ctx,engine:e,assets,w:W,h:H,reduced}=renderer,now=Date.now()+(e.skillClockOffset||0);e.petEffects=(e.petEffects||[]).filter(f=>now-(f.visualAt??f.at)<(f.killed?3000:1800));
 const pets=[...(e.pets||[])].sort((a,b)=>Number(b.ownerId===e.playerId)-Number(a.ownerId===e.playerId)).slice(0,32);
 let attacks=0;
 for(const p of pets){const pose=petPose(p,now),event=e.petEffects.findLast(f=>f.ownerId===p.ownerId),age=event?(now-event.at)/1000:10;let x=pose.x,y=pose.y;
  if(event&&age<1.2){const dest=event.targets?.[0];if(dest){const lunge=reduced?.2:Math.sin(Math.min(1,Math.max(0,age)/1.2)*Math.PI)*.8;x+=(dest.x-x)*lunge;y+=(dest.y-y)*lunge;}if(attacks++<(renderer.quality?.effects||6))strokeAttack(ctx,event,pose,event.targets||[],W,H,age/1.2,renderer.simpleEffect?.(p.ownerId,pose.x)??reduced);}
  drawPet(ctx,assets,p.target,x*W,y*H,Math.min(W*.09,85),p.stage,now/1000,pose.dir,reduced,p.zombie);
  drawPetHealth(ctx,x*W,y*H-46,p.hp,p.maxHp,p.ownerId===e.playerId);
  ctx.save();ctx.font='bold 11px system-ui';ctx.textAlign='center';const label=`${p.ownerName}的寵物 · ${p.zombie?'喪屍・':''}${PET_STAGES[Math.max(0,Math.min(3,p.stage||0))].name} • LV.${p.level}`;ctx.lineWidth=3;ctx.strokeStyle='#143442';ctx.fillStyle=petDefinition(p.target)?.accent||'#fff';drawCachedLabel(ctx,label,x*W,y*H+37,'bold 11px system-ui',ctx.fillStyle,'#143442');ctx.restore();
 }
 for(const hit of e.petEffects.filter(f=>f.killed&&f.victim)){
  const point=hit.targets[0],t=Math.max(0,Math.min(1,(now-hit.visualAt)/3000));
  ctx.save();ctx.translate(point.x*W,point.y*H+(reduced?0:40*t));ctx.globalAlpha=1-t*t;
  if(!reduced)ctx.rotate(Math.min(1,t*3)*Math.PI);
  drawPet(ctx,assets,hit.victim.target,0,0,Math.min(W*.09,85),hit.victim.stage,0,-1,true,hit.victim.zombie);ctx.restore();
  ctx.save();ctx.globalAlpha=1-t;ctx.fillStyle='#f1eddb';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.fillText('✦ 陣亡',point.x*W,point.y*H-20-20*t);ctx.restore();
 }
}

export function drawReleasedPets(r){const {ctx,assets,w:W,h:H}=r,now=Date.now()+(r.engine.skillClockOffset||0);for(const f of r.engine.releasedPets||[]){if(f.expires<=now)continue;const p=f.pet,left=Math.max(0,Math.ceil((f.expires-now)/1000)),clock=`${String(Math.floor(left/3600)).padStart(2,'0')}:${String(Math.floor(left/60)%60).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`,x=Math.max(130,Math.min(W-130,f.x*W));drawPet(ctx,assets,p.target,f.x*W,f.y*H,75,p.stage,r.engine.time,f.dir,r.reduced,p.zombie);ctx.save();ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.strokeStyle='#153c45';ctx.fillStyle='#ffe9a4';ctx.lineWidth=3;drawCachedLabel(ctx,'被野放的可憐寵物',x,f.y*H+40,'bold 11px system-ui','#ffe9a4','#153c45');drawCachedLabel(ctx,`${p.name} · LV.${p.level} · ${clock}`,x,f.y*H+55,'bold 10px system-ui','#fff','#153c45');ctx.restore();}}

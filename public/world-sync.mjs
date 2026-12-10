import {receiveProfessionEffect} from './profession-art.mjs';
import {receiveHostileHit} from './hostile-rules.mjs';
import {receivePetEffect} from './pet-art.mjs';
import {worldPosition} from './world-state.mjs';
import {AKATSUKI} from './engine.mjs';

export function receiveWorldEffect(room,event,serverNow){
 const e=room.engine;if(room.effectsSeen.has(event.id))return;
 room.effectsSeen.add(event.id);if(room.effectsSeen.size>160)room.effectsSeen.delete(room.effectsSeen.values().next().value);
 const age=Math.max(0,(serverNow-event.time)/1000);
 if(age>5||event.actorId===room.cloud.player?.id)return;
 const data=event.data||{},targets=data.targets||[],uids=new Set(targets.map(t=>t.uid));
 if(event.kind==='nuclear'){e.seaEnergy=1;e.splash(.5,2,'blue');room.notice('☢ 核爆波及本海域，野生生物可能產生核災變異！');return;}
 if(event.kind==='profession'){receiveProfessionEffect(e,data);if(data.targetId===room.cloud.player?.id)room.notice(`${event.actorName}：${data.message}`);return;}
 if(event.kind==='hostile-hit'){receiveHostileHit(e,data,serverNow);return;}
 if(event.kind==='hostile'){
  e.hostileEffects??=[];e.hostileEffects.push({...data,at:serverNow-age*1000});e.hostileEffects=e.hostileEffects.slice(-12);if(data.petVictim&&data.killed)receivePetEffect(e,{id:event.id,at:event.time,killed:true,victim:data.petVictim,targets:[data.targetPoint],ownerId:'wildlife',collected:[]},serverNow);
  if(data.targetId===room.cloud.player?.id){e.seaEnergy=Math.max(e.seaEnergy,.4);room.notice(`${event.actorName} 攻擊了${data.petVictim?'你的寵物':'你'}！生命 −${data.damage}`);}
  return;
 }
 if(event.kind==='pet'){receivePetEffect(e,{...data,ownerId:event.actorId,ownerName:event.actorName},serverNow);return;}
 if(event.kind==='skill'||event.kind==='bomb'||event.kind==='storm'){
  e.skillEffects??=[];
  e.skillEffects.push({ownerId:event.actorId,id:event.kind==='skill'?data.skill:event.kind==='bomb'?'blast':'chain',targets:data.failed?[]:targets,points:data.points,x:data.x??.5,start:e.time-Math.min(age,.8),recipient:event.actorName,remote:true,failed:!!data.failed,title:event.kind==='bomb'?'深水炸彈':event.kind==='storm'?'雷雲':undefined});
  e.skillEffects=e.skillEffects.slice(-6);e.seaEnergy=Math.max(e.seaEnergy,.8);
  if(!data.failed){e.skillVictims??=new Map();for(const uid of uids)e.skillVictims.set(uid,e.time+10);}
  if(e.target?.uid&&uids.has(e.target.uid)&&!['landing','result'].includes(e.state))e.escape(`${event.actorName} 的絕招收走了這個目標！`);
  room.notice(`${event.actorName} 施放${event.kind==='bomb'?'深水炸彈':event.kind==='storm'?'雷雲':({blast:'爆破魚鉤',chain:'連鎖雷擊',ultimate:'深海大絕'})[data.skill]||'技能'}！`);
 }else if(event.kind==='net'){
  if(e.morris?.uid===data.actor?.uid)e.morris.captured=targets;
  if(e.target?.uid&&uids.has(e.target.uid)&&!['landing','result'].includes(e.state))e.escape('Morris 的漁網把魚帶走了！');
  room.notice('Morris 撒網了！同場魚群被帶走了。');
 }else if(event.kind==='special'){
  const actor=data.actor;e.special={...actor,x:.5,y:.43,age:1.8+age,cast:true,castAge:1.8,targets,world:true};e.seaEnergy=1;
  if(e.target?.uid&&uids.has(e.target.uid)&&!['landing','result'].includes(e.state))e.escape(`${AKATSUKI[actor.type].skill}震斷魚線！`);
  if(actor.type==='jiarong')e.boat.x=e.boat.x<.5?.13:.83;
  room.notice(`${AKATSUKI[actor.type].name}：${AKATSUKI[actor.type].quote}`);
 }
}

export function syncWorldEntities(room,dt){
 const e=room.engine,now=room.now?.()??Date.now()+room.offset,old=new Map((e.swimmers||[]).map(f=>[f.uid,f]));
 const rows=room.rows.filter(f=>f.kind!=='fish'&&!e.skillVictims?.has(f.uid)&&!e.bombVictims?.has(f.uid)&&!e.stormVictims?.has(f.uid));
 e.releasedPets=rows.filter(f=>f.kind==='released-pet').map(f=>({...f,...worldPosition(f,now)}));
 const occupants=new Map(e.remotePlayers.map(p=>[p.id,p]));
 e.swimmers=rows.filter(f=>f.kind==='swimmer').map(row=>{
  if(e.target?.uid===row.uid)return e.target;
  const previous=old.get(row.uid),p=worldPosition(row,now),f=previous||{trail:[],flashes:[],cooldown:0},ox=f.x??p.x,oy=f.y??p.y,beat=f.beat,burstBeat=f.burstBeat;
  const continuous=previous&&now-(f.worldAt??now)<150,teleported=['gold','blue'].includes(row.form)&&beat!==p.beat;
  Object.assign(f,row,p,{age:(now-row.born)/1000,ttl:(row.expires-row.born)/1000,cooldown:Math.max(0,(f.cooldown||0)-dt),worldAt:now});
  f.trail=f.trail.filter(point=>e.time-point.time<.3);f.flashes=f.flashes.filter(point=>e.time-point.time<.36);
  if(!f.transformedVisible&&row.form!=='normal'&&f.x>.06&&f.x<.94){f.transformedVisible=true;e.splash(f.x,1.2,row.form);room.notice(`${row.form==='blue'?'超藍':row.form==='gold'?'超賽':'自在極意功'}${row.index?'加溶':'吉米'} 現身！`);}
  if(row.owner){const owner=occupants.get(row.owner);if(owner){f.x=owner.hookX;f.y=owner.hookY;}return f;}
  if(dt>0){
   if(f.dashTime>0&&continuous&&e.time-(f.trailAt??-1)>=.03){f.trail.push({x:ox,y:oy,dir:f.dir,time:e.time});f.trailAt=e.time;f.trail=f.trail.slice(-14);}
   if(continuous&&beat!==undefined&&teleported)f.flashes.push({x:ox,y:oy,time:e.time},{x:f.x,y:f.y,time:e.time});
   if(continuous&&burstBeat!==undefined&&burstBeat!==p.burstBeat&&['gold','blue'].includes(f.form)){
    // Fourfold travel remains smooth; cap the heavy water burst to once/second.
    const pulse=Math.floor((now-row.born)/1000);if(f.burstPulse!==pulse){f.burstPulse=pulse;e.superBurst(f,{seed:row.seed+p.burstBeat});}
   }
   if(f.form==='ultra'){
    // Dodge the closest shared hook; all clients use the same hook list.
    const hooks=[...(e.remotePlayers||[]).filter(p=>!p.isBot),{id:room.cloud.player?.id,hookX:e.hook.x,hookY:e.hook.y,state:e.state}].filter(p=>['casting','sinking','bite','fight'].includes(p.state)).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    const threat=hooks.find(h=>Math.hypot(f.x-h.hookX,f.y-h.hookY)<.16);
    if(threat){f.x=f.x<.5?.88:.12;f.y=threat.hookY>.6?.45:.78;f.flashes.push({x:ox,y:oy,time:e.time});}
   }else if(e.state==='sinking'&&!f.cooldown&&!e.stormCharge&&!e.bombCharge&&e.touchesHook(f,continuous&&!teleported?ox:f.x,continuous&&!teleported?oy:f.y,.043,.035))void room.take(f);
  }
  return f;
 });
 if(e.target?.kind==='swimmer'&&e.target.shared&&!e.swimmers.includes(e.target))e.swimmers.push(e.target);
 for(const [index,key] of ['morris','hamilton'].entries()){
  const row=rows.find(f=>f.kind==='visitor'&&f.index===index),previous=e[key];
  if(!row){e[key]=null;continue;}
  const pose=worldPosition(row,now);e[key]={...row,...pose,captured:previous?.uid===row.uid?previous.captured||[]:[],world:true};
  if(previous?.uid!==row.uid)room.notice(`${index?'Hamilton':'Morris'} 開船來了！`);
  if(index===1&&dt>0&&pose.age<4.7&&!room.worldHits.has(row.uid)&&Math.abs(e.boat.x-pose.x)<.13){
   room.worldHits.add(row.uid);if(room.worldHits.size>40)room.worldHits.delete(room.worldHits.values().next().value);
   if(['casting','sinking','bite','fight'].includes(e.state))e.escape('Hamilton 撞斷了魚線！');
   e.boat.x=row.dir===1?.83:.13;e.splash(e.boat.x,1.5,'blue');e.seaEnergy=1;room.notice('Hamilton 撞過來了！');
  }
 }
 const oldAxes=new Map((e.axes||[]).map(f=>[f.uid,f]));
 e.axes=rows.filter(f=>f.kind==='axe').map(row=>{
  if(e.target?.uid===row.uid)return e.target;
  const f=oldAxes.get(row.uid)||{},p=worldPosition(row,now);
  Object.assign(f,row,p,{cooldown:Math.max(0,(f.cooldown||0)-dt)});
  if(row.owner){const owner=occupants.get(row.owner);if(owner){f.x=owner.hookX;f.y=owner.hookY;}}
  else if(dt>0&&e.state==='sinking'&&!f.cooldown&&!e.stormCharge&&!e.bombCharge&&e.touchesHook(f,f.x,f.y,.04,.045))void room.take(f);
  return f;
 });
 if(e.target?.kind==='axe'&&e.target.shared&&!e.axes.includes(e.target))e.axes.push(e.target);
 const actor=rows.find(f=>f.kind==='special');
 if(actor){const age=(now-actor.born)/1000;if(e.special?.uid!==actor.uid)e.special={...actor,x:.5,y:.43,age,cast:false,castAge:1.8,targets:[],world:true};else e.special.age=age;}
 else if(e.special?.world)e.special=null;
}

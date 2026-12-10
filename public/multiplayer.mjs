import {RoomClock} from './room-clock.mjs';
import {syncWorldEntities,receiveWorldEffect} from './world-sync.mjs';
import {botPose} from './offline-bots.mjs';
import {MAP_SCENES,SPECIES} from './engine.mjs';
export function sharedPosition(f,now){const q=(((f.start+(now-f.born)/1000*f.speed)%2)+2)%2;return {x:.07+.86*(q<1?q:2-q),y:f.depth+Math.sin(now/1700+f.phase)*.018,dir:q<1?1:-1};}
export class Multiplayer {
 constructor(engine,cloud,{enabled,notice}){
  this.effectsSeen=new Set();this.worldHits=new Set();this.engine=engine;this.cloud=cloud;this.enabled=enabled;this.notice=notice;this.client=crypto.randomUUID();this.claim=null;this.busy=false;this.claiming=false;this.offset=0;this.lastSync=0;this.rows=[];this.ramBusy=false;this.nextRam=0;this.hits=new Set();this.seenKings=new Set();this.seenHostiles=new Set();this.bindingEvents=new Set();this.incomingBinding=null;this.joinedAt=Date.now();
  engine.sharedEnabled=true;engine.sharedWorld=true;engine.fish=[];engine.swimmers=[];engine.morris=null;engine.hamilton=null;engine.special=null;engine.remotePlayers=[];engine.claimFish=f=>this.take(f);
  this.clock=new RoomClock();this.suspended=false;this.departed=false;this.pollController=null;
  setInterval(()=>this.poll(),1000);
 }
 async resume(){
  if(document.hidden)return;this.suspended=false;this.departed=false;
  if(!this.enabled()||!this.cloud.player)return;
  this.cloud.recoverRequests();
  // Start the room heartbeat immediately; profile/Token reconciliation never
  // blocks rendering or waits for the leaderboard before fish can return.
  await Promise.allSettled([this.poll(),this.cloud.resume()]);
 }
 payload(extra={}){const e=this.engine;return {client:this.client,x:e.boat.x,hookX:e.hook.x,hookY:e.hook.y,state:e.state,velocity:e.boat.velocity,claim:this.claim?.claim,autoFishing:!!e.autoFishingActive,...extra};}
 request(extra,options={}){return this.cloud.request('room',{method:'POST',body:JSON.stringify(this.payload(extra)),...options});}
 suspend(){
  this.suspended=true;
  this.pollController?.abort();this.pollController=null;this.busy=false;
 }
 leave(){
  if(this.departed)return;this.departed=true;this.suspend();
  if(this.cloud.player){const data=new Blob([JSON.stringify(this.payload({action:'leave'}))],{type:'application/json'});try{navigator.sendBeacon('/api/room',data);}catch{/* Presence also expires on the server. */}}
  // A late leave beacon must not delete the newly resumed room connection.
  this.client=crypto.randomUUID();this.claim=null;this.lastSync=0;this.rows=[];this.engine.remotePlayers=[];
  if(this.engine.target?.shared)this.engine.escape('魚兒已游走，回來後可以重新拋竿。');
 }
 async poll(){
  if(this.busy||this.suspended||!this.enabled()||document.hidden||!this.cloud.player)return;this.busy=true;const began=Date.now(),controller=new AbortController();this.pollController=controller;
  try{
   const data=await this.request({},{signal:controller.signal});if(controller!==this.pollController||controller.signal.aborted)return;
   this.clock.sample(began,Date.now(),data.now);this.offset=this.clock.now()-Date.now();this.lastSync=Date.now();this.rows=[...data.fish,...(data.world||[])];this.realm=data.realm;this.engine.pets=data.realm===this.engine.realm?(data.pets||[]):[];if(data.health){if(data.health.hp!==this.engine.playerHealth?.hp||data.health.maxHp!==this.engine.playerHealth?.maxHp)dispatchEvent(new Event('player-health-change'));this.engine.playerHealth=data.health;}
   if(data.relocated&&data.player){this.claim=null;this.rows=[];this.cloud.player=data.player;this.cloud.revision++;this.cloud.onRecord(data.player);this.notice(data.relocationReason==='defeated'||data.now-(data.health?.defeatedAt||0)<15000?'你被擊倒，已回到晴日海灣並恢復生命！':'你被黏黏手帶到了新的地圖！');if(['casting','sinking','bite','fight'].includes(this.engine.state))this.engine.escape('已離開原本的釣場。');return;}
   if(data.realm!==this.engine.realm){const latest=await this.cloud.request('player');if(latest.player){this.claim=null;this.cloud.player=latest.player;this.cloud.revision++;this.cloud.onRecord(latest.player);this.notice(data.now-(data.health?.defeatedAt||0)<15000?'你被擊倒，已回到晴日海灣並恢復生命！':'你被黏黏手帶到了新的地圖！');}}
   for(const hit of data.impacts||[])this.hit(hit);
   const e=this.engine;e.playerId=this.cloud.player.id;e.skillClockOffset=this.offset;
   if(data.realm===e.realm)for(const f of data.fish){if(f.kind==='fish'&&SPECIES[f.index]?.king&&!this.seenKings.has(f.uid)){this.seenKings.add(f.uid);if(this.seenKings.size>40)this.seenKings.delete(this.seenKings.values().next().value);this.notice(`${SPECIES[f.index].name}現身！快抓住機會挑戰當地魚王！`);e.splash(.5,1.2,'blue');}}
   if(data.realm===e.realm)for(const f of data.fish){if(f.hostile&&!this.seenHostiles.has(f.uid)){this.seenHostiles.add(f.uid);if(this.seenHostiles.size>40)this.seenHostiles.delete(this.seenHostiles.values().next().value);this.notice(`⚠ 狂暴${SPECIES[f.index]?.name||'生物'}出現！靠近船隻時會攻擊人物。`);}}
   const old=new Map(e.remotePlayers.map(p=>[p.id,p]));
   e.remotePlayers=[...data.players,...(data.bots||[])].filter(p=>p.id!==this.cloud.player.id&&p.realm===e.realm).map(p=>({...p,drawX:old.get(p.id)?.drawX??p.x}));
   e.skillBindings=data.realm===e.realm?(data.skillBindings||[]):[];
   const incoming=e.skillBindings.find(b=>b.targetId===this.cloud.player.id&&b.until>data.now);
   if(incoming?.id!==this.incomingBinding){
    if(incoming)this.notice(`${incoming.casterName} 對你施放奴役！接下來會替對方代釣。`);
    else if(this.incomingBinding)this.notice('奴役已解除！');
    this.incomingBinding=incoming?.id||null;
   }
   for(const b of e.skillBindings){
    if(!b.lastEvent||this.bindingEvents.has(b.lastEvent))continue;
    this.bindingEvents.add(b.lastEvent);if(this.bindingEvents.size>100)this.bindingEvents.delete(this.bindingEvents.values().next().value);
    if(b.casterId===this.cloud.player.id||data.now-b.lastAt>3500||!b.results.length)continue;
    const caster=e.remotePlayers.find(p=>p.id===b.casterId),target=b.targetId===this.cloud.player.id?e.boat:e.remotePlayers.find(p=>p.id===b.targetId);
    e.skillEffects??=[];e.skillEffects.push({id:'helper',targets:b.results,points:b.points,x:caster?.x??target?.x??.5,start:e.time,pulse:true,recipient:b.casterName});e.skillEffects=e.skillEffects.slice(-4);
   }
   if(data.realm===e.realm)for(const event of data.effects||[])receiveWorldEffect(this,event,data.now);
   const list=document.getElementById('onlineList');
   const listKey=JSON.stringify([e.realm,data.players.map(p=>[p.id,p.name,p.realm]),(data.bots||[]).map(p=>[p.id,p.name])]);
   if(listKey!==this.listKey){this.listKey=listKey;list.replaceChildren();
   for(const p of data.players){const item=document.createElement('span');const same=p.realm===e.realm;item.textContent=`${same?'🟢':'◯'} ${p.name}${p.id===this.cloud.player.id?'（你）':''} · ${same?'同場':MAP_SCENES.find(s=>s.id===p.realm)?.name|| (p.realm==='hell'?'地獄釣場':'晴日海灣')}`;list.append(item);}
   for(const bot of data.bots||[]){const item=document.createElement('span');item.className='bot-presence';item.textContent=`🤖 ${bot.name} · 機器人（離線分身）`;list.append(item);}
   }
   const status=document.getElementById('onlineStatus'),label=`${data.players.length} 人在線 · 本圖 ${(data.bots||[]).length} 個機器人`;
   if(status.textContent!==label)status.textContent=label;
   if(this.claim&&began>=this.claim.acquired&&e.target?.shared&&!['landing','result'].includes(e.state)&&!this.rows.some(f=>f.uid===this.claim.uid&&f.claim===this.claim.claim)){e.escape('魚已被帶走或連線中斷，重新拋竿再搶！');}
  }catch{if(controller!==this.pollController||controller.signal.aborted)return;document.getElementById('onlineStatus').textContent='網路暫時中斷，正在背景重試';if(Date.now()-this.lastSync>10000)this.engine.remotePlayers=[];}
  finally{if(controller===this.pollController){this.busy=false;this.pollController=null;}}
 }
 hit(hit){
  if(this.hits.has(hit.id)||hit.time<this.joinedAt)return;this.hits.add(hit.id);if(this.hits.size>200)this.hits.delete(this.hits.values().next().value);
  const own=this.cloud.player?.id,e=this.engine;
  if(hit.target===own||hit.attacker===own){const target=hit.target===own;this.release();if(['casting','sinking','bite','fight'].includes(e.state))e.escape(target?`${hit.name} 撞到你的船，魚線斷了！`:'撞船震斷了魚線！');e.boat.x=Math.max(.13,Math.min(.83,target?Number(hit.x):e.boat.x-hit.direction*.045));e.seaEnergy=1;e.splash(e.boat.x,1.2,'blue');this.notice(target?`${hit.name} 撞過來了！`:'碰！船被撞開了。');}
 }
 async ram(target){
  if(this.ramBusy||Date.now()<this.nextRam)return;this.ramBusy=true;this.nextRam=Date.now()+1200;
  try{const {hit}=await this.request({action:'ram',id:crypto.randomUUID(),targetId:target.id});this.nextRam=Date.now()+6000;this.hit(hit);if(target.isBot)target.hit=hit;}
  catch{}finally{this.ramBusy=false;}
 }
 async take(f){
  if(f.hostile||this.claiming||this.claim||Date.now()-this.lastSync>5000||f.owner||this.engine.paused)return;
  this.claiming=true;const e=this.engine,realm=e.realm,client=this.client;
  try{const won=await this.request({action:'claim',uid:f.uid});
   if(client!==this.client)return; // The next heartbeat clears leases from the previous client.
   if(this.suspended||e.state!=='sinking'||e.paused||e.realm!==realm){await this.request({action:'release',release:won.claim});return;}
   this.claim={...won,client:this.client,acquired:Date.now()};f.shared={...this.claim};this.claim.uid=f.uid;e.target=f;e.setState('bite');e.onEvent({type:'bite'});this.notice('搶到了！快提竿，別讓魚溜走。');
  }catch(error){f.cooldown=2;if(error.status===409)this.notice(error.message);}
  finally{this.claiming=false;}
 }
 release(){if(!this.claim)return;const claim=this.claim;this.claim=null;void this.request({action:'release',release:claim.claim}).catch(()=>{});}
 clear(uids){if(uids.length)void this.request({action:'clear',uids}).then(()=>this.poll()).catch(()=>{});}
 now(){return this.clock?.now()??Date.now()+this.offset;}
 tick(dt){
  const e=this.engine,frameNow=this.now();if(this.clock)this.offset=frameNow-Date.now();
  if(this.claim&&!e.target?.shared&&!['landing','result'].includes(e.state)&&!this.cloud.queue.some(q=>q.result.shared?.claim===this.claim.claim))this.release();
  if(e.paused&&e.target?.shared&&!['landing','result'].includes(e.state)){e.escape('暫停釣魚，魚兒重新開放爭搶。');this.release();}
  for(const p of e.remotePlayers){if(p.isBot){Object.assign(p,botPose(p.seed,Date.now()+this.offset));if(p.hit){const age=(Date.now()+this.offset-p.hit.time)/1000;if(age<4){p.x=Math.max(.09,Math.min(.91,p.x+p.hit.direction*.18*(1-age/4)));if(age<1.5)p.state='escape';}}}p.drawX+=(p.x-p.drawX)*Math.min(1,dt*8);}
  if(!e.paused&&Math.abs(e.boat.velocity)>.025&&Date.now()-this.lastSync<5000&&Date.now()>this.nextRam){const target=e.remotePlayers.find(p=>Math.abs(p.drawX-e.boat.x)<.085&&Math.sign(p.drawX-e.boat.x)===Math.sign(e.boat.velocity));if(target)void this.ram(target);}
  // Animate the last confirmed fish while reconnecting instead of blanking the
  // sea. take() still requires a fresh snapshot and a server-approved claim.
  if(e.realm!==this.realm){e.pets=[];e.axes=[];e.fish=e.target?.shared&&['fish','bottle'].includes(e.target.kind)?[e.target]:[];e.swimmers=[];e.morris=null;e.hamilton=null;e.special=null;return;}
  const old=new Map(e.fish.map(f=>[f.uid,f]));
  e.fish=this.rows.filter(row=>['fish','bottle'].includes(row.kind)&&!e.stormVictims?.has(row.uid)&&!e.bombVictims?.has(row.uid)&&!e.skillVictims?.has(row.uid)).map(row=>{
   if(e.target?.uid===row.uid)return e.target;
   const previous=old.get(row.uid),f=previous||{};
   Object.assign(f,row,sharedPosition(row,frameNow),{cooldown:Math.max(0,(previous?.cooldown||0)-dt),flight:previous?.flight});
   if(row.owner){const p=e.remotePlayers.find(p=>p.id===row.owner);if(p){f.x=p.hookX;f.y=p.hookY;}}
   return f;
  });
  if(['fish','bottle'].includes(e.target?.kind)&&e.target.shared&&!e.fish.includes(e.target))e.fish.push(e.target);
  syncWorldEntities(this,dt);
 }
}

import {JOB_QUESTS,jobSkill,trialAction} from './professions.mjs';
import {drawProfessionSkillFx} from './profession-skill-fx.mjs';
import {drawCachedLabel} from './render-cache.mjs';
export function receiveProfessionEffect(e,event){e.professionEffects??=[];if(e.professionEffects.some(f=>f.id===event.id))return;e.professionEffects.push({...event,start:e.time});e.professionEffects=e.professionEffects.slice(-6);if(event.moveX!==undefined&&event.ownerId===e.playerId)e.boat.x=event.moveX;for(const hit of event.hits||[]){const f=e.fish.find(f=>f.uid===hit.uid);if(f)Object.assign(f,{hp:hit.hp,maxHp:hit.maxHp});}}
export function drawProfessionWorld(r){const {ctx:c,engine:e,w:W,h:H}=r,now=Date.now()+(e.professionNowOffset||0),q=e.professionQuest,def=JOB_QUESTS[q?.job];
 c.save();c.textAlign='center';if(e.professionName)drawCachedLabel(c,e.professionName,e.boat.x*W,H*.16,'bold 13px system-ui','#fff0bc','#153c50');
 if(!e.profession&&def&&!q.completed){for(const m of def.materials.filter(m=>m.realm===e.realm&&!q.items?.includes(m.id))){const x=m.x*W,y=m.y*H;c.strokeStyle='#ffdf86';c.fillStyle='#133f50dd';c.lineWidth=2;c.beginPath();c.ellipse(x,y,26,24,0,0,Math.PI*2);c.fill();c.stroke();c.font='26px system-ui';c.fillText(m.icon,x,y+8);drawCachedLabel(c,m.name,x,y+43,'bold 12px system-ui','#fff0bc','#153c50');}
  if(e.realm==='sunny'&&q.trial&&q.trial.step<def.steps){const t=q.trial,x=(.22+t.step%5*.13)*W,y=.65*H,lit=now>=t.due&&now<=t.deadline;c.fillStyle=lit?'#ffdf86':'#47798c';c.strokeStyle='#fff1bc';c.lineWidth=3;c.beginPath();c.ellipse(x,y,50,34,0,0,Math.PI*2);c.fill();c.stroke();c.font='30px system-ui';c.fillText(({thunder:'⚡',hunter:'🎯',tamer:'🐢',guardian:'⛵',phantom:'🔮',pirate:'🏴‍☠️',beggar:'👹'})[q.job],x,y+8);drawCachedLabel(c,`${trialAction(q.job)} ${t.step}/${def.steps}｜${lit?'現在！':now>t.deadline?'已逾時，點擊重試':'準備…'}`,x,y+55,'bold 13px system-ui','#fff1bc','#153c50');}
 }
 if(e.professionLine&&Date.now()-e.professionLine.at<750){c.strokeStyle='#fff0bc';c.beginPath();c.moveTo(e.boat.x*W,.3*H);c.quadraticCurveTo(e.professionLine.x*W,.25*H,e.professionLine.x*W,e.professionLine.y*H);c.stroke();}
 e.professionEffects=(e.professionEffects||[]).filter(f=>e.time-f.start<2.5).slice(-(r.quality?.effects||4));
 for(const f of e.professionEffects){
  const s=jobSkill(f.skill);if(!s)continue;
  const age=e.time-f.start;drawProfessionSkillFx(r,f,s,age);
  c.globalAlpha=Math.max(0,1-age/2.5);
  drawCachedLabel(c,s.name,f.x*W,H*.35-35,'bold 15px system-ui',s.color,'#153c50');
 }
 if(e.professionScene&&Date.now()-e.professionScene.at<4500){c.globalAlpha=.88;c.fillStyle='#092b44';c.fillRect(0,H*.35,W,H*.3);c.globalAlpha=1;drawCachedLabel(c,`✦ 轉職成功！${e.professionScene.name} Lv.${e.professionScene.level} ✦`,W/2,H*.5,'bold 28px system-ui','#ffe5a1','#153c50');}
 c.restore();
}

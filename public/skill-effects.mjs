import {drawProfessionWorld} from './profession-art.mjs';
const clamp=v=>Math.max(0,Math.min(1,v));
export function drawSkillEffects(r){drawProfessionWorld(r);
 const {ctx:c,engine:e,assets:a,w:W,h:H,reduced}=r;
 const now=Date.now()+(e.skillClockOffset||0);
 // Rings and a second fishing line belong to the real selected boat, never a self-clone.
 for(const binding of e.skillBindings||[]){
  if(binding.until<=now||binding.realm!==e.realm)continue;
  const target=binding.targetId===e.playerId?e.boat:e.remotePlayers?.find(p=>p.id===binding.targetId),caster=binding.casterId===e.playerId?e.boat:e.remotePlayers?.find(p=>p.id===binding.casterId);
  if(!target)continue;
  const tx=(target.drawX??target.x)*W,ty=H*.32,cx=caster?(caster.drawX??caster.x)*W:tx,phase=((now-binding.started)%5000)/5000;
  c.save();c.strokeStyle='#d4adff';c.fillStyle='#f0dfff';c.lineWidth=2;c.globalAlpha=.7;
  if(caster){c.setLineDash([5,7]);c.lineDashOffset=reduced?0:-e.time*12;c.beginPath();c.moveTo(cx,H*.28);c.quadraticCurveTo((cx+tx)/2,H*.14,tx,ty-20);c.stroke();c.setLineDash([]);}
  c.shadowColor='#ab6fff';c.shadowBlur=reduced?0:10;
  for(let k=0;k<3;k++){const angle=k*Math.PI*2/3+(reduced?0:e.time*1.4);c.beginPath();c.ellipse(tx+Math.cos(angle)*40,ty-28+Math.sin(angle)*15,9,5,angle,0,Math.PI*2);c.stroke();}
  c.globalAlpha=.8;c.shadowBlur=0;c.beginPath();c.moveTo(tx+14,ty-16);c.quadraticCurveTo(tx+55,ty-35,tx+42,ty+30+Math.sin(phase*Math.PI)*H*.32);c.stroke();
  c.beginPath();c.arc(tx+42,ty+30+Math.sin(phase*Math.PI)*H*.32,4,0,7);c.fill();
  c.font='bold 12px system-ui';c.textAlign='center';const text=`奴役中 · ${Math.ceil((binding.until-now)/1000)} 秒`,width=c.measureText(text).width+16;
  c.fillStyle='#402f5bea';c.fillRect(tx-width/2,ty+10,width,21);c.fillStyle='#f0ddff';c.fillText(text,tx,ty+25);c.restore();
 }
 if(e.skillCharge){const t=e.time-e.skillCharge.started,x=e.skillCharge.x*W,y=H*.65;c.save();c.globalAlpha=.5;c.strokeStyle='#c7edff';c.lineWidth=3;c.beginPath();c.ellipse(x,y,40+Math.sin(t*4)*8,20,0,0,Math.PI*2);c.stroke();c.restore();}
 e.skillEffects=(e.skillEffects||[]).filter(f=>e.time-f.start<3.8).slice(-6);
 for(const f of [...e.skillEffects].sort((a,b)=>Number(a.ownerId===e.playerId)-Number(b.ownerId===e.playerId)).slice(-(r.quality?.effects||6)))drawAttack(r,f);
 for(const [uid,until] of e.skillVictims||[])if(e.time>=until)e.skillVictims.delete(uid);
}
function circle(c,x,y,rx,ry,stroke,width=2,alpha=1){c.globalAlpha=alpha;c.strokeStyle=stroke;c.lineWidth=width;c.beginPath();c.ellipse(x,y,Math.max(1,rx),Math.max(1,ry),0,0,Math.PI*2);c.stroke();}
function bolt(c,from,to,t,color,width,branch=0){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(from.x,from.y);for(let j=1;j<=12;j++){const p=j/12,noise=j===12?0:Math.sin(j*19+branch+t*25)*16;c.lineTo(from.x+(to.x-from.x)*p+noise,from.y+(to.y-from.y)*p);}c.stroke();}
function drawAttack(r,f){
 const {ctx:c,engine:e,assets:a,w:W,h:H}=r,reduced=r.simpleEffect?.(f.ownerId,f.x)??r.reduced,t=Math.max(0,e.time-f.start),p=clamp(t/3.4),fade=1-clamp((t-2.6)/1.2),x=f.x*W,y=H*.65,chain=f.id==='chain',ultimate=f.id==='ultimate',helper=f.id==='helper',color=chain?'#8ceaff':ultimate?'#8affdc':helper?'#d3b0ff':'#ffb158';
 c.save();c.globalAlpha=fade;
 if(!helper){
  // A brief impact veil, followed by layers of expanding water and light.
  if(!reduced&&t<.55){c.fillStyle=chain?'#b8f2ff':ultimate?'#061e39':'#ffe2a2';c.globalAlpha=(1-t/.55)*(ultimate?.32:.15);c.fillRect(0,0,W,H);}
  if(!reduced){c.fillStyle='#05243c';c.globalAlpha=fade*.12;c.fillRect(0,H*.34,W,H*.66);}
  c.globalAlpha=fade;const radius=ultimate?W*.42:W*.30,glow=c.createRadialGradient(x,y,3,x,y,radius);glow.addColorStop(0,color+'aa');glow.addColorStop(.28,color+'55');glow.addColorStop(1,color+'00');c.fillStyle=glow;c.fillRect(x-radius,y-radius,radius*2,radius*2);
  for(let k=0;k<(reduced?1:4);k++){const q=clamp((t-k*.11)/1.35);circle(c,x,y,15+q*W*(ultimate?.55:.32),8+q*H*.30,k%2?'#e8ffef':color,Math.max(1,9*(1-q)),fade*(1-q));}
  if(!reduced){
   // Spray columns crest at the surface; analytic trajectories allocate no particles.
   for(let k=0;k<(ultimate?18:12);k++){const q=clamp((t-.08*(k%3))/2.1),dx=(k/(ultimate?17:11)-.5)*W*(ultimate?.78:.48),lift=Math.sin(q*Math.PI)*(H*.32+Math.sin(k*3)*H*.08),sx=x+dx*q,sy=H*.33-lift;c.globalAlpha=fade*(1-q);c.strokeStyle=k%2?'#d8fff9':color;c.lineWidth=2+(k%3);c.beginPath();c.moveTo(sx,sy+16);c.quadraticCurveTo(sx-dx*.14,sy+2,sx-dx*.20,sy);c.stroke();c.fillStyle='#f2fff7';c.beginPath();c.arc(sx-dx*.2,sy,2.5,0,7);c.fill();}
   for(let k=0;k<36;k++){const angle=k*2.399,dist=(18+k*2.4)*Math.sin(p*Math.PI)*2,tx=x+Math.cos(angle)*dist*1.5,ty=y+Math.sin(angle)*dist-p*H*.23;c.globalAlpha=fade*(1-p)*.8;c.fillStyle=k%3?color:'#fffbd8';c.beginPath();c.arc(tx,ty,1.5+k%3,0,7);c.fill();}
  }
 }
 if(chain){
  c.globalAlpha=fade*(t<2?1:0);let previous={x,y:H*.08};
  const nodes=[{x,y:H*.40},...f.targets.map(v=>({x:v.x*W,y:v.y*H}))];
  for(const [i,node] of nodes.entries()){
   if(!reduced){c.globalAlpha=fade*.18;bolt(c,previous,node,t,'#0baaff',17,i);c.globalAlpha=fade*.65;bolt(c,previous,node,t,'#67e6ff',7,i);}
   c.globalAlpha=fade;bolt(c,previous,node,reduced?0:t,'#edffff',2.3,i);
   circle(c,node.x,node.y,16+Math.sin(t*8+i)*5,11,'#d7fbff',2,fade*.8);
   if(!reduced)for(let branch=0;branch<2;branch++)bolt(c,node,{x:node.x+Math.cos(i+branch+t)*55,y:node.y+Math.sin(i+branch+t)*45},t,'#86efff',1,branch);
   previous=node;
  }
 }else if(ultimate){
  c.save();c.globalAlpha=fade*.9;const beam=c.createLinearGradient(x-W*.14,0,x+W*.14,0);beam.addColorStop(0,'#89ffe600');beam.addColorStop(.45,'#95ffe780');beam.addColorStop(.5,'#f2ffdcd0');beam.addColorStop(.55,'#95ffe780');beam.addColorStop(1,'#89ffe600');c.fillStyle=beam;c.fillRect(x-W*.14,0,W*.28,y);c.restore();
  for(let k=0;k<(reduced?2:8);k++){
   const spin=reduced?0:t*2,kRadius=45+k*18;c.strokeStyle=k%2?'#d7ffe0':'#42e9d2';c.lineWidth=k%2?1.5:3;c.globalAlpha=fade*(.8-k*.05);c.beginPath();
   for(let j=0;j<=40;j++){const ang=j*.16+spin+k*.65,rad=kRadius+j*1.3;c.lineTo(x+Math.cos(ang)*rad,y+Math.sin(ang)*rad*.43-(1-p)*k*4);}c.stroke();
  }
  c.save();c.translate(x,y);c.rotate(reduced?0:-t*.5);c.strokeStyle='#fff2bb';c.lineWidth=2;c.globalAlpha=fade;
  for(let k=0;k<12;k++){const a=k*Math.PI/6,rr=135+Math.sin(t)*12;c.beginPath();c.moveTo(Math.cos(a)*rr,Math.sin(a)*rr*.48);c.lineTo(Math.cos(a)*(rr+12),Math.sin(a)*(rr+12)*.48);c.stroke();}c.restore();
 }else if(!helper){
  const q=clamp(t/1.1),rad=28+q*W*.22;c.globalAlpha=fade*(1-q);const core=c.createRadialGradient(x,y,0,x,y,rad);core.addColorStop(0,'#ffffff');core.addColorStop(.2,'#fff2b4');core.addColorStop(.55,'#ff9a3ce0');core.addColorStop(1,'#ef3d1700');c.fillStyle=core;c.fillRect(x-rad,y-rad,rad*2,rad*2);
  if(!reduced)for(let k=0;k<12;k++){const ang=k*Math.PI/6;c.strokeStyle=k%2?'#fff6b0':'#ff7d33';c.lineWidth=4;c.beginPath();c.moveTo(x+Math.cos(ang)*rad*.5,y+Math.sin(ang)*rad*.5);c.lineTo(x+Math.cos(ang)*rad*1.5,y+Math.sin(ang)*rad*1.5);c.stroke();}
 }
 for(const [i,target] of f.targets.entries()){
  const tx=target.x*W,ty=target.y*H,fly=reduced?0:Math.sin(p*Math.PI)*H*(ultimate?.70:.52),px=tx+(x-tx)*p*(ultimate?.7:.25),py=ty-fly,rotation=reduced?0:p*(i%2?5:-5);
  c.globalAlpha=fade;
  if(target.kind==='swimmer'||target.kind==='visitor'){
   const sheet=target.kind==='visitor'?a.npcBoats:target.form==='blue'?a.blueSwimmers:target.form==='gold'?a.superSwimmers:target.form==='ultra'?a.ultraSwimmers:a.swimmers;
   if(sheet?.[target.index]&&r.sprite)r.sprite(sheet[target.index],px,py,target.kind==='visitor'?100:85,-1,rotation,fade);
  }else if(['junk','treasure','dragonball','map'].includes(target.kind)){
   const sprite=target.kind==='junk'?a.junk?.[target.index]:target.kind==='treasure'?a.chests?.[0]:target.kind==='dragonball'?a.dragonBalls?.[target.index]:a.map;
   if(sprite&&r.sprite)r.sprite(sprite,px,py,65,-1,rotation,fade);
  }else r.fish(target.index,px,py,ultimate?72:60,-1,rotation,fade);
 }
 const title=f.title||({blast:'爆破魚鉤',chain:'連鎖雷擊',ultimate:'深海大絕',helper:'奴役代釣'})[f.id];
 if(t>.12&&t<2.4){c.globalAlpha=fade;c.textAlign='center';c.font=`900 ${ultimate?28:22}px system-ui`;c.lineWidth=5;c.strokeStyle='#0e2b3d';c.fillStyle=color;const label=(f.remote&&f.recipient?f.recipient+' · ':'')+title;c.strokeText(label,W/2,H*.16);c.fillText(label,W/2,H*.16);}
 if(t>.5&&f.points){c.globalAlpha=fade;c.font='bold 25px system-ui';c.textAlign='center';c.fillStyle=f.points<0?'#ffc2a7':color;c.strokeStyle='#123246';c.lineWidth=4;const label=`${f.recipient?f.recipient+' ':''}${f.points>=0?'+':''}${f.points.toLocaleString()} Token`;c.strokeText(label,x,H*.47-p*25);c.fillText(label,x,H*.47-p*25);}
 c.restore();
}

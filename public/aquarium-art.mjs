import {SPECIES} from './engine.mjs';
import {captureSprite} from './capture-rules.mjs';
import {drawCaptureBall} from './capture-art.mjs';
import {aquariumPose,aquariumPoses,capturePhase} from './aquarium-motion.mjs';

export function paintCaptured(ctx,assets,target,x,y,w,h,dir=-1,alpha=1,motion={}){
 if(target.kind==='released-pet')target=target.pet.target;
 const sprite=target.kind==='visitor'&&target.index===0&&motion.net>0?assets?.npcBoats?.[2]||captureSprite(assets,target):captureSprite(assets,target);if(!sprite)return;
 const scale=Math.min(w/sprite.width,h/sprite.height),flip=target.kind==='fish'&&SPECIES[target.index]?.faceRight?-dir:dir;
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(motion.angle||0);ctx.scale((flip===1?-1:1)*(motion.scaleX||1),motion.scaleY||1);
 ctx.drawImage(sprite,-sprite.width*scale/2,-sprite.height*scale/2,sprite.width*scale,sprite.height*scale);ctx.restore();
}
function aquariumEffects(ctx,w,h,p,target,time,reduced,assets){
 if(reduced)return;
 const x=p.x*w,y=p.y*h,blue=target.form==='blue',gold=target.form==='gold',ultra=target.form==='ultra',color=blue?'#83edff':ultra?'#e9e5ff':'#ffe18b';
 ctx.save();
 if(blue||gold||ultra){
  const glow=ctx.createRadialGradient(x,y,3,x,y,72);glow.addColorStop(0,blue?'#61d9ff55':ultra?'#e8e4ff33':'#ffe07355');glow.addColorStop(1,'#ffffff00');ctx.fillStyle=glow;ctx.fillRect(x-72,y-72,144,144);
  ctx.strokeStyle=color;ctx.globalAlpha=.5;ctx.lineWidth=1.6;
  for(let i=0;i<3;i++){const side=(i-1)*34,jitter=Math.sin(time*8+i)*4;ctx.beginPath();ctx.moveTo(x+side,y+30);ctx.lineTo(x+side-6+jitter,y+8);ctx.lineTo(x+side+7,y-10);ctx.lineTo(x+side-1-jitter,y-35);ctx.stroke();}
 }
 if(p.burst>0){
  const progress=1-p.burst,radius=24+progress*Math.min(w*.4,250);
  if(p.mode==='flame'){
   for(let i=0;i<9;i++){const a=i*2.4,px=x+Math.cos(a)*radius*.48,py=y+Math.sin(a)*radius*.2;ctx.globalAlpha=p.burst*.8;ctx.fillStyle='#161024';ctx.strokeStyle='#b894de';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px-9,py+12);ctx.quadraticCurveTo(px-15,py-12,px+Math.sin(time*5+i)*7,py-30);ctx.quadraticCurveTo(px+20,py-3,px+9,py+12);ctx.closePath();ctx.fill();ctx.stroke();}
  }else{
   ctx.strokeStyle=p.mode==='repulse'?'#e6ddff':color;ctx.globalAlpha=p.burst*.7;ctx.lineWidth=3;
   for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y,radius+i*10,(radius+i*10)*.38,0,0,Math.PI*2);ctx.stroke();}
   for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*radius*.6,y+Math.sin(a)*radius*.32);ctx.lineTo(x+Math.cos(a)*radius,y+Math.sin(a)*radius*.5);ctx.stroke();}
  }
 }
 if(target.kind==='visitor'){
  ctx.globalAlpha=.45;ctx.strokeStyle='#d3ffff';ctx.lineWidth=2;
  for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(x-p.dir*(15+i*12),y+28,30+i*8,3+i*3,0,0,Math.PI*2);ctx.stroke();}
  if(p.net>0&&assets?.npcBoats?.[3]){const nx=x+(w*.5-x)*p.net,ny=y+h*.4*p.net,nw=45+w*.25*p.net;ctx.globalAlpha=.65;ctx.strokeStyle='#f9e2a2';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny);ctx.stroke();ctx.drawImage(assets.npcBoats[3],nx-nw/2,ny-nw*.28,nw,nw*.56);}
 }
 ctx.restore();
}
export function paintTank(ctx,w,h,time,occupants,assets,reduced=false){
 const t=time;
 ctx.clearRect(0,0,w,h);const water=ctx.createLinearGradient(0,0,0,h);water.addColorStop(0,'#278f9b');water.addColorStop(.28,'#0c526d');water.addColorStop(1,'#061d35');ctx.fillStyle=water;ctx.fillRect(0,0,w,h);
 for(let i=0;i<5;i++){const x=w*(.1+i*.22)+Math.sin(t*.18+i)*18;const ray=ctx.createLinearGradient(x,0,x+w*.1,h);ray.addColorStop(0,'rgba(166,255,247,.17)');ray.addColorStop(1,'rgba(126,241,240,0)');ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(x-15,0);ctx.lineTo(x+45,0);ctx.lineTo(x+w*.24,h);ctx.lineTo(x+w*.04,h);ctx.fill();}
 ctx.fillStyle='#183d48';ctx.beginPath();ctx.moveTo(0,h);for(let i=0;i<=20;i++)ctx.lineTo(w*i/20,h*.9+Math.sin(i*.7)*h*.025);ctx.lineTo(w,h);ctx.fill();
 for(let i=0;i<36;i++){const x=((i*83.39)%w),y=h*.95+Math.sin(i*3)*h*.025;ctx.beginPath();ctx.ellipse(x,y,4+i%5,2+i%3,i,0,7);ctx.fillStyle=i%3?'#315462':'#8a977d';ctx.fill();}
 for(let group=0;group<5;group++){const x=w*(group%2?.89-group*.015:.04+group*.027);for(let leaf=0;leaf<4;leaf++){const height=h*(.08+((group+leaf)%4)*.025),sway=Math.sin(t*.8+leaf+group)*(reduced?3:12);ctx.strokeStyle=['#2d9b8a','#46b798','#236e76','#b4868d'][leaf];ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x+leaf*8,h*.94);ctx.bezierCurveTo(x+leaf*9+sway,h*.91-height*.35,x+leaf*8-sway,h*.91-height*.75,x+leaf*8+sway,h*.92-height);ctx.stroke();}}
 for(let i=0;i<24;i++){const x=((i*71.7)%w)+Math.sin(t*.8+i)*6,y=h-((t*(reduced?4:13+i%5)+i*37.7)%(h+30));ctx.strokeStyle='rgba(177,246,255,.24)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,2+i%4,0,Math.PI*2);ctx.stroke();}
 const poses=aquariumPoses(occupants,t,reduced);
 poses.forEach((p,i)=>{
  const target=occupants[i].target,size=target.kind==='fish'?Math.max(78,Math.min(144,SPECIES[target.index]?.size||100)):116;
  if(p.trail&&!reduced)for(let tail=3;tail>0;tail--){const previous=aquariumPose(target,i,Math.max(0,t-tail*.045));paintCaptured(ctx,assets,target,previous.x*w,previous.y*h,size,h*.23,previous.dir,p.trail*(.2-tail*.035),previous);}
  aquariumEffects(ctx,w,h,p,target,t,reduced,assets);
  paintCaptured(ctx,assets,target,p.x*w,p.y*h,size,h*.23,p.dir,p.alpha,p);
 });
 const surface=ctx.createLinearGradient(0,0,0,25);surface.addColorStop(0,'rgba(209,255,247,.45)');surface.addColorStop(1,'rgba(209,255,247,0)');ctx.fillStyle=surface;ctx.fillRect(0,0,w,25);
}

const shoreCache=new WeakMap();
function paintShore(ctx,w,h){
 const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#c5e7d4');sky.addColorStop(.29,'#e4edd0');sky.addColorStop(.30,'#a8cf73');sky.addColorStop(.44,'#c4d98a');sky.addColorStop(.45,'#e6ce98');sky.addColorStop(1,'#d2ad6f');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#719d70';for(let i=0;i<12;i++){ctx.beginPath();ctx.ellipse(w*i/10,h*.25+Math.sin(i*2)*h*.025,w*.12,h*.09,0,0,Math.PI*2);ctx.fill();}
 const shore=ctx.createLinearGradient(0,h*.38,0,h);shore.addColorStop(0,'#e9d8a4');shore.addColorStop(1,'#c6a46d');ctx.fillStyle=shore;ctx.beginPath();ctx.moveTo(w*.25,h*.35);ctx.lineTo(w*.62,h*.35);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fill();
 for(let i=0;i<85;i++){
  const x=((i*137.17)%w),y=h*(.37+((i*37)%61)/100),left=w*.25*(1-(y/h-.35)/.65),right=w*.62+w*.38*(y/h-.35)/.65;
  if(x>left+30&&x<right-30)continue;
  ctx.strokeStyle=['#6a9b43','#8eae4d','#b5c56b','#3e884d'][i%4];ctx.lineWidth=2+h*.001;const length=4+y*.025;
  ctx.beginPath();ctx.moveTo(x-8,y);ctx.lineTo(x-10,y-length*.6);ctx.moveTo(x,y+2);ctx.quadraticCurveTo(x+3,y-length,x-3,y-length);ctx.moveTo(x+6,y);ctx.lineTo(x+12,y-length*.8);ctx.stroke();
 }
 for(let i=0;i<50;i++){const x=(i*87.6)%w,y=h*(.47+((i*13)%49)/100);ctx.fillStyle=i%2?'#bc986145':'#fff7d655';ctx.beginPath();ctx.ellipse(x,y,3+i%5,1+i%2,0,0,7);ctx.fill();}
}
function backdrop(ctx,w,h){
 let cached=shoreCache.get(ctx);
 if(!cached||cached.w!==w||cached.h!==h){
  const canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):typeof document!=='undefined'?document.createElement('canvas'):null;
  if(!canvas){paintShore(ctx,w,h);return;}
  canvas.width=w;canvas.height=h;paintShore(canvas.getContext('2d'),w,h);cached={w,h,canvas};shoreCache.set(ctx,cached);
 }
 ctx.drawImage(cached.canvas,0,0,w,h);
}
function shadow(ctx,x,y,r,alpha=.23){ctx.save();ctx.fillStyle='#4c493b';ctx.globalAlpha=alpha;ctx.beginPath();ctx.ellipse(x,y,r*1.04,r*.19,0,0,Math.PI*2);ctx.fill();ctx.restore();}
function openSphere(ctx,x,y,r,style,opening){
 ctx.save();ctx.beginPath();ctx.rect(x-r*1.2,y-r*1.2-opening*r,r*2.4,r*1.2);ctx.clip();drawCaptureBall(ctx,x,y-opening*r,r,style,-.2-opening*.15,0,{cel:true});ctx.restore();
 ctx.save();ctx.beginPath();ctx.rect(x-r*1.2,y,r*2.4,r*1.2);ctx.clip();drawCaptureBall(ctx,x,y,r,style,-.2,0,{cel:true});ctx.restore();
}
export function paintCapture(ctx,w,h,time,state,assets,reduced=false){
 const {target,ball,result,error}=state,phase=capturePhase(time,state,reduced),r=h*.275,cx=w*.52,ground=h*.82,cy=ground-r;
 ctx.clearRect(0,0,w,h);backdrop(ctx,w,h);
 if(phase.phase==='throw'){
  const p=phase.progress;paintCaptured(ctx,assets,target,cx,h*.48,w*.3,h*.43);
  const x=w*.12+(cx-w*.12)*p,y=h*.8+(h*.46-h*.8)*p-Math.sin(p*Math.PI)*h*.32;
  shadow(ctx,x,ground,r*.35,.12);drawCaptureBall(ctx,x,y,r*.3,ball.style,p*Math.PI*3,0,{cel:true});
 }else if(phase.phase==='absorb'){
  const p=phase.progress,ax=cx,ay=h*.46;ctx.save();ctx.globalAlpha=.45*(1-p);ctx.fillStyle='#f36588';ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax-w*.16*(1-p),ay-h*.25*(1-p));ctx.lineTo(ax+w*.16*(1-p),ay-h*.25*(1-p));ctx.closePath();ctx.fill();ctx.restore();
  paintCaptured(ctx,assets,target,ax,ay-h*.08*(1-p),w*.3*(1-p),h*.43*(1-p),-1,1-p);
  drawCaptureBall(ctx,ax,ay,r*(.3+p*.7),ball.style,-.2,0,{cel:true,led:1});
 }else if(phase.phase==='drop'){
  const p=phase.progress,drop=p<.55?p/.55:1,bounce=p>.55?Math.sin((p-.55)/.45*Math.PI)*h*.055:0;
  const y=h*.40+(cy-h*.40)*drop-bounce;shadow(ctx,cx,ground,r*(.85+.15*p));drawCaptureBall(ctx,cx,y,r,ball.style,-.2,0,{cel:true,led:.15});
  if(p>.55){ctx.save();ctx.strokeStyle='#f8ecd2';ctx.globalAlpha=(1-p)*.8;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(cx,ground,r*(1+(p-.55)*2),r*.17,0,0,7);ctx.stroke();ctx.restore();}
 }else if(phase.phase==='escape'){
  const p=Math.min(1,phase.elapsed/.65);shadow(ctx,cx,ground,r);openSphere(ctx,cx,cy,r,ball.style,p*.7);
  const flare=ctx.createRadialGradient(cx,cy,0,cx,cy,r*2);flare.addColorStop(0,'rgba(255,243,207,'+(1-p)*.8+')');flare.addColorStop(1,'rgba(255,243,207,0)');ctx.fillStyle=flare;ctx.fillRect(cx-r*2,cy-r*2,r*4,r*4);
  paintCaptured(ctx,assets,target,cx,cy-r*.2*p,w*.32*p,h*.42*p,-1,p,{angle:Math.sin(phase.elapsed*3)*.05});
 }else{
  const a=reduced?-.2:-.2+phase.angle,x=cx+phase.angle*r*.45,y=cy-Math.abs(phase.angle)*r*.08;
  shadow(ctx,x,ground,r);drawCaptureBall(ctx,x,y,r,ball.style,a,0,{cel:true,led:phase.led,success:phase.phase==='success'});
  if(phase.phase==='success'&&!reduced&&phase.elapsed<1.2){
   const p=phase.elapsed/1.2;ctx.save();ctx.fillStyle='#fffbd3';ctx.strokeStyle='#b88b37';ctx.lineWidth=1;ctx.globalAlpha=1-p;
   for(let i=0;i<5;i++){const angle=Math.PI*(1.12+i*.19),sx=cx+Math.cos(angle)*r*(1.1+p*.6),sy=cy+Math.sin(angle)*r*(1.1+p*.7);ctx.save();ctx.translate(sx,sy);ctx.rotate(p+i);ctx.beginPath();for(let j=0;j<10;j++){const radius=j%2?5:12,theta=-Math.PI/2+j*Math.PI/5;const xx=Math.cos(theta)*radius,yy=Math.sin(theta)*radius;j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}ctx.restore();
  }
 }
 const label=phase.phase==='success'?'捕獲成功！':phase.phase==='escape'?'牠掙脫了！':error?'結果待確認':phase.phase==='shake'?'搖晃中…':time>=phase.revealAt?'正在確認捕捉結果…':'';
 if(label){ctx.save();ctx.textAlign='center';ctx.font='800 '+Math.max(19,h*.046)+'px sans-serif';ctx.lineWidth=5;ctx.strokeStyle='#f8efd9';ctx.strokeText(label,cx,h*.95);ctx.fillStyle=phase.phase==='success'?'#256453':'#5a4744';ctx.fillText(label,cx,h*.95);ctx.restore();}
 return phase;
}

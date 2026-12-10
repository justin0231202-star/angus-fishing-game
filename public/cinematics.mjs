import {drawAxeCinematic,AXE_INTRO_TIMING,axeIntroCaption} from './axe-art.mjs';
import {drawNukeCinematic} from './nuke-effects.mjs';
import {drawPistol} from './pistol-art.mjs';
import {drawRewardCinematic,chestLabel} from './reward-cinematics.mjs';
import {drawAvatar} from './wardrobe.mjs';
import {FrameClock} from './performance.mjs';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function sprite(c,img,x,y,w,alpha=1){if(!img)return;c.save();c.globalAlpha=alpha;const h=w*img.height/img.width;c.drawImage(img,x-w/2,y-h/2,w,h);c.restore();}
function star(c,x,y,r,color){c.fillStyle=color;c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,d=i%2?r*.4:r;c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}c.closePath();c.fill();}
export function drawCinematic(c,assets,kind,time,data={},reduced=false){
 if(kind.startsWith('axe-')){drawAxeCinematic(c,assets,kind,time,data,reduced);return;}
 if(kind==='nuke'){drawNukeCinematic(c,assets,time,data,reduced);return;}
 if(['chest','travel'].includes(kind)){drawRewardCinematic(c,assets,kind,time,data,reduced);return;}
 const W=1000,H=600,t=reduced?(kind==='shot'?1.65:3.6):time;
 c.clearRect(0,0,W,H);const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,kind==='shot'?'#142c43':'#061e28');bg.addColorStop(1,'#176d73');c.fillStyle=bg;c.fillRect(0,0,W,H);
 c.save();c.globalAlpha=.12;c.strokeStyle='#e4fff6';c.lineWidth=2;for(let i=0;i<15;i++){c.beginPath();c.ellipse(500,570,90+i*45,12+i*12,0,0,Math.PI*2);c.stroke();}c.restore();
 c.font='bold 25px system-ui';c.textAlign='center';c.fillStyle='#fff0b8';
 if(kind==='shot'){
  const recoil=t>.85&&t<1.2?Math.sin((t-.85)/.35*Math.PI)*18:0;
  c.fillText(data.incoming?'你被開槍了！':'海灣對決',500,48);
  drawAvatar(c,assets,data.equipment||{},245-recoil,520,430);
  const gx=245+430*.11-recoil,gy=520-430*.43;
  c.save();c.translate(gx,gy);c.rotate(-recoil/220-(1-clamp(t/.7))*.65);drawPistol(c,0,0,1,recoil*.4);c.restore();
  const impact=clamp((t-1.12)/.5);drawAvatar(c,assets,data.targetEquipment||{},775+Math.sin(t*35)*12*(1-impact)*(t>1.12?1:0),520,390);
  if(t>.85&&t<1.05&&!reduced){star(c,gx+91,gy-8,37,'#ffe69a');star(c,gx+91,gy-8,17,'#fffbee');}
  if(t>.94&&t<1.14&&!reduced){const x=gx+90+(760-gx-90)*clamp((t-.94)/.2);c.strokeStyle='#ffe7a1';c.lineWidth=8;c.beginPath();c.moveTo(x-55,gy);c.lineTo(x,gy);c.stroke();}
  if(t>1.12){c.save();c.globalAlpha=1-impact;c.strokeStyle='#ffe4a1';c.lineWidth=6;c.beginPath();c.arc(775,gy,20+impact*100,0,7);c.stroke();for(let i=0;i<8;i++)star(c,775+Math.cos(i)*impact*115,gy+Math.sin(i)*impact*115,12,'#ffd16a');c.restore();c.fillStyle='#ffcb9f';c.font='bold 44px system-ui';c.fillText('−5,000 Token',760,155-clamp(t-1.2)*20);}
  c.font='bold 23px system-ui';c.fillStyle='#eafff6';c.fillText(data.name||'你',240,540,350);c.fillText(data.targetName||'對手',770,540,350);
 }else{
  const rise=clamp((t-1)/1.8),spread=t>4.8?clamp((t-4.8)/1.2):0;
  const glow=c.createRadialGradient(500,360,5,500,360,380);glow.addColorStop(0,'#ffe9a188');glow.addColorStop(.5,'#6df3c64d');glow.addColorStop(1,'#64edb900');c.fillStyle=glow;c.fillRect(0,0,W,H);
  if(t>1){c.save();c.globalAlpha=rise*.6;c.fillStyle='#ffeac8';c.beginPath();c.moveTo(470,560);c.lineTo(400-rise*150,0);c.lineTo(600+rise*150,0);c.lineTo(530,560);c.fill();c.restore();}
  c.save();c.beginPath();c.rect(0,45,1000,510);c.clip();const w=420*rise; if(w>0)sprite(c,assets.shenron,500+Math.sin(t*1.8)*8,520-rise*245,w,Math.min(1,rise*2));c.restore();
  for(let i=0;i<7;i++){const a=i*Math.PI*2/7-Math.PI/2+(reduced?0:t*.28),r=190+spread*500,x=500+Math.cos(a)*r,y=365+Math.sin(a)*r*.64;sprite(c,assets.dragonBalls[i],x,y,54*(1-spread*.5),1-spread);}
  for(let i=0;i<36;i++){const a=i*2.399,r=65+(i*29+t*26)%350;c.save();c.globalAlpha=.3+.5*Math.sin(i+t)**2;star(c,500+Math.cos(a)*r,320+Math.sin(a)*r*.65,3+i%4,'#ffec9b');c.restore();}
  c.fillText(t<1.5?'七星匯聚 · 出來吧，神龍！':'神龍降臨 · 願望實現',500,48);
  if(t>2.8){c.font='bold 43px system-ui';c.fillStyle='#ffe6a1';c.fillText('+100,000 Token',500,565);}
 }
}
export function createCinematics(getAssets,onPause,onCue=()=>{}){
 let active=false;const queue=[];
 function next(){if(active||!queue.length)return;const assets=getAssets();if(!assets)return;
  const item=queue.shift();active=true;
  const overlay=document.createElement('section');overlay.className='cinematic-overlay';overlay.setAttribute('role','region');overlay.setAttribute('aria-label',({'axe-intro':'海中女神登場動畫','axe-judgment':'海中女神裁決動畫','axe-gift':'女神財產分配動畫',nuke:'全服核彈攻擊動畫',shot:'人物開槍動畫',dragon:'神龍召喚動畫',chest:'寶箱開啟動畫',travel:'地圖轉場動畫'})[item.kind]);
  const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=600;canvas.setAttribute('aria-hidden','true');const caption=document.createElement('p');caption.setAttribute('role','status');
  const skip=document.createElement('button');skip.className='cinematic-skip';skip.textContent='略過動畫 →';overlay.append(canvas,caption,skip);document.body.append(overlay);if(overlay.showPopover){overlay.setAttribute('popover','manual');overlay.showPopover();}item.onStart?.();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=new FrameClock();let elapsed=0,raf=0,closed=false,wasPending=!!item.data.pending,splashed=false;
  const resetClock=()=>clock.reset();document.addEventListener('visibilitychange',resetClock);
  const keydown=e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();done();}};document.addEventListener('keydown',keydown,true);
  function done(){if(closed)return;closed=true;item.closed=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',resetClock);document.removeEventListener('keydown',keydown,true);if(overlay.hidePopover&&overlay.matches(':popover-open'))overlay.hidePopover();overlay.remove();active=false;try{item.onFinish?.();}finally{queueMicrotask(next);}}
  skip.onclick=done;item.finish=done;
  function frame(now){
   const step=clock.step(now,document.hidden);
   if(step){
    if(wasPending&&!item.data.pending){elapsed=Math.min(elapsed,1.05);wasPending=false;}
    elapsed+=step.dt;
    if(item.kind==='axe-intro'&&!splashed&&elapsed>=AXE_INTRO_TIMING.impact){splashed=true;try{onCue('water-plop');}catch{/* Sound must never interrupt the story. */}}
    const text=item.kind.startsWith('axe-')?(item.kind==='axe-intro'?axeIntroCaption(elapsed,item.data.axeIndex):item.kind==='axe-gift'?`因為 ${item.data.name} 貪心的結果，你獲得 ${Number(item.data.amount||0).toLocaleString()} Token。`:item.data.pending?'女神正在聆聽你的回答…':item.data.honest?`獲得斧頭，${Number(item.data.total||0).toLocaleString()} Token 平均分給其他玩家。`:'女神的斧頭砍中了你，−10,000 Token。'):item.kind==='nuke'?(item.data.pending?'核彈升空，正在確認發射結果…':`${item.data.name} 對全體玩家發射核彈，${item.data.incoming?'你':'每位其他玩家'} −50,000 Token`):item.kind==='shot'?`${item.data.name} 對 ${item.data.incoming?'你':item.data.targetName} 開槍，−5,000 Token`:item.kind==='dragon'?'七顆龍珠集齊！神龍降臨，+100,000 Token':item.kind==='travel'?`前往 ${item.data.name}`:item.data.pending?'正在開箱；略過後可繼續等待或重試。':elapsed>1.15?chestLabel(item.data):'寶箱裡的秘密即將揭曉…';
    if(caption.textContent!==text)caption.textContent=text;
    drawCinematic(canvas.getContext('2d'),assets,item.kind,elapsed,item.data,reduced);
   }
   const duration=item.kind==='axe-intro'?AXE_INTRO_TIMING.duration:reduced?1.6:({'axe-judgment':5.5,'axe-gift':5,nuke:6.2,shot:2.8,dragon:6,chest:item.data.outcome==='rick'?4.7:4.1,travel:3.1})[item.kind];
   if(!item.data.pending&&elapsed>=duration)done();else raf=requestAnimationFrame(frame);
  }raf=requestAnimationFrame(frame);
 }
 return {play(kind,data={},onStart,onFinish){const item={kind,data:structuredClone(data),onStart,onFinish,closed:false};queue.push(item);queueMicrotask(next);return {get closed(){return item.closed;},resolve(value){Object.assign(item.data,value,{pending:false});},skip(){if(item.finish)item.finish();else{const i=queue.indexOf(item);if(i>=0)queue.splice(i,1);item.closed=true;item.onFinish?.();}}};}};
}

import {AXES,AXE_REBUKE} from './axe-rules.mjs';
import {drawAvatar} from './wardrobe.mjs';
const clamp=x=>Math.max(0,Math.min(1,x)),TAU=Math.PI*2;
export const AXE_INTRO_TIMING=Object.freeze({release:1.4,impact:2.35,rise:3.5,risen:7.2,duration:8.1});
const smooth=x=>{const p=clamp(x);return p*p*(3-2*p);};
export function axeIntroStage(t){return t<AXE_INTRO_TIMING.release?'held':t<AXE_INTRO_TIMING.impact?'falling':t<AXE_INTRO_TIMING.rise?'splash':t<AXE_INTRO_TIMING.risen?'rising':'ready';}
export function axeIntroCaption(t,index=0){return {held:`你把${AXES[index]?.name||'斧頭'}拉上船，握在手中。`,falling:'糟糕，手滑了！斧頭從手中掉向海面。',splash:'撲通！水花四濺，斧頭沉入海底。',rising:'海底泛起微光，一位女神正緩緩浮出水面。',ready:'女神浮出水面，望向你，準備開口。'}[axeIntroStage(t)];}
function oval(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);c.fill();}
function star(c,x,y,r,color){c.fillStyle=color;c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2?r*.3:r;c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);}c.closePath();c.fill();}
export function drawAxe(c,x,y,scale=1,index=0,angle=-.4){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
 c.lineJoin='round';c.strokeStyle='#2f3c43';c.lineWidth=5;
 const metal=c.createLinearGradient(-55,-60,54,15);metal.addColorStop(0,index?'#f3fcff':'#fff2b2');metal.addColorStop(.48,index?'#a9c9dd':'#e6af38');metal.addColorStop(.7,index?'#ecf8ff':'#fff0a0');metal.addColorStop(1,index?'#577f98':'#ac7526');
 c.fillStyle='#784b2f';c.beginPath();c.roundRect(-7,-39,14,122,6);c.fill();c.stroke();
 c.fillStyle=metal;c.beginPath();c.moveTo(-10,-41);c.quadraticCurveTo(-33,-34,-52,-59);c.quadraticCurveTo(-70,-20,-49,3);c.quadraticCurveTo(-31,-15,-9,-9);c.lineTo(11,-9);c.quadraticCurveTo(31,-15,49,3);c.quadraticCurveTo(70,-20,52,-59);c.quadraticCurveTo(33,-34,10,-41);c.closePath();c.fill();c.stroke();
 c.strokeStyle=index?'#effbff':'#fff2ba';c.lineWidth=3;c.beginPath();c.moveTo(-51,-50);c.quadraticCurveTo(-61,-23,-49,-5);c.moveTo(51,-50);c.quadraticCurveTo(61,-23,49,-5);c.stroke();
 oval(c,0,-25,10,12,index?'#78cbe8':'#fae299');star(c,0,-25,6,'#fff8da');c.restore();
}
export function axeSprite(index){const canvas=document.createElement('canvas');canvas.width=220;canvas.height=240;drawAxe(canvas.getContext('2d'),110,112,1.25,index,-.35);return canvas;}
function goddess(c,assets,x,bottom,height,alpha=1){
 const img=assets.goddess;if(!img)return;
 c.save();c.globalAlpha=alpha;const width=height*img.width/img.height;c.drawImage(img,x-width/2,bottom-height,width,height);c.restore();
}
function title(c,heading,sub){c.textAlign='center';c.fillStyle='#b2e8e2';c.font='600 13px system-ui';c.fillText('ANGUS BAY  /  THE SEA GODDESS',500,30);c.fillStyle='#fff0bd';c.font='bold 31px system-ui';c.fillText(heading,500,73,940);c.fillStyle='#dff5f0';c.font='20px system-ui';c.fillText(sub,500,110,920);}
function drawAxeIntro(c,assets,time,data,reduced){
 const t=Math.max(0,time),stage=axeIntroStage(t),water=435,dropX=555,heldX=291,heldY=321,heldAngle=.55;
 const fall=clamp((t-AXE_INTRO_TIMING.release)/(AXE_INTRO_TIMING.impact-AXE_INTRO_TIMING.release));
 const splashAge=t-AXE_INTRO_TIMING.impact,rise=smooth((t-AXE_INTRO_TIMING.rise)/(AXE_INTRO_TIMING.risen-AXE_INTRO_TIMING.rise));
 c.clearRect(0,0,1000,600);
 const sky=c.createLinearGradient(0,0,0,600);sky.addColorStop(0,'#071e32');sky.addColorStop(.6,'#176271');sky.addColorStop(1,'#0a344e');c.fillStyle=sky;c.fillRect(0,0,1000,600);
 // Distant shore, then a clear foreground waterline for the fall and emergence.
 c.fillStyle='#0c3c50';c.beginPath();c.moveTo(0,350);for(let i=0;i<=10;i++)c.lineTo(i*100,310+Math.sin(i*2.1)*24);c.lineTo(1000,600);c.lineTo(0,600);c.fill();
 const sea=c.createLinearGradient(0,350,0,600);sea.addColorStop(0,'#257784');sea.addColorStop(.5,'#0e566b');sea.addColorStop(1,'#062b45');c.fillStyle=sea;c.fillRect(0,350,1000,250);
 for(let i=0;i<16;i++){c.save();c.globalAlpha=.15+i%3*.06;c.strokeStyle='#c4f4e8';c.lineWidth=1.5;c.beginPath();const x=(i*83+23)%970,y=363+(i*37)%205;c.ellipse(x,y,20+i%5*13,2,0,0,TAU);c.stroke();c.restore();}
 const light=smooth((t-2.9)/1.6);
 if(light>0){const glow=c.createRadialGradient(690,water,2,690,water,240);glow.addColorStop(0,`rgba(150,255,232,${light*.65})`);glow.addColorStop(.5,`rgba(80,217,220,${light*.15})`);glow.addColorStop(1,'#5fe6e900');c.fillStyle=glow;c.fillRect(400,150,590,450);}
 // Keep the goddess wholly beneath the water until after the splash settles.
 if(t>=AXE_INTRO_TIMING.rise){
  c.save();c.beginPath();c.rect(420,125,560,water-125);c.clip();
  const h=315,bottom=water+h+24-(h+4)*rise;
  goddess(c,assets,690,reduced?water+20:bottom,h,reduced?rise:1);c.restore();
  for(let i=0;i<(reduced?5:18);i++){const p=(i/18+(reduced?0:t*.1))%1,a=i*2.399;c.save();c.globalAlpha=rise*.6*(1-p);star(c,690+Math.cos(a)*(80+p*80),water-p*250,2+i%3,'#d1fff0');c.restore();}
 }
 // The equipped player receives the axe first. The boat and hand sell the slip.
 c.save();c.translate(230,448);c.rotate(reduced?0:Math.sin(t*2)*.012+(stage==='falling'?Math.sin(fall*Math.PI)*-.055:0));c.translate(-230,-448);
 drawAvatar(c,assets,data.equipment||{},230,520,360);
 c.fillStyle='#95603c';c.strokeStyle='#102e3c';c.lineWidth=5;c.beginPath();c.moveTo(88,449);c.quadraticCurveTo(215,469,379,445);c.lineTo(351,485);c.quadraticCurveTo(221,520,113,479);c.closePath();c.fill();c.stroke();
 c.strokeStyle='#e7b46d';c.lineWidth=7;c.beginPath();c.moveTo(93,451);c.quadraticCurveTo(225,473,374,448);c.stroke();
 if(stage==='held'){
  drawAxe(c,heldX,heldY,.74,data.axeIndex??0,heldAngle);
  c.strokeStyle='#4f342d';c.lineWidth=2;oval(c,265,361,9,8,'#f2c79e');c.stroke();
  if(!reduced)for(let i=0;i<5;i++){const a=i*TAU/5+t*.45;star(c,heldX+Math.cos(a)*64,278+Math.sin(a)*40,3+i%3,'#ffe8a0');}
 }
 c.restore();
 if(stage==='falling'){
  c.save();c.beginPath();c.rect(0,0,1000,water);c.clip();drawAxe(c,heldX+(dropX-heldX)*fall,heldY+(water-heldY)*fall*fall,.74,data.axeIndex??0,heldAngle+(reduced?0:fall*3.6));c.restore();
  c.fillStyle='#fff2cc';c.font='bold 30px system-ui';c.textAlign='center';c.fillText('啊！',350,217);
 }
 if(splashAge>=0&&splashAge<1.2){
  const p=splashAge/1.2;c.save();c.beginPath();c.rect(0,water,1000,165);c.clip();c.globalAlpha=(1-p)*.4;drawAxe(c,dropX,water+p*140,.74*(1-p*.2),data.axeIndex??0,heldAngle+(reduced?0:3.6+p));c.restore();
 }
 if(splashAge>=0){
  const age=Math.min(splashAge,4),fade=clamp(1-age/4);
  for(let i=0;i<3;i++){c.save();c.globalAlpha=fade*.7;c.strokeStyle=i?'#91e6ef':'#e4ffff';c.lineWidth=3-i*.6;c.beginPath();c.ellipse(dropX,water,20+age*91+i*18,4+age*13+i*4,0,0,TAU);c.stroke();c.restore();}
  if(splashAge<1.2){
   const p=clamp(splashAge/1.2),lift=Math.sin(p*Math.PI),spread=25+p*115;
   c.save();c.globalAlpha=1-p;c.fillStyle='#98edf2';c.strokeStyle='#e4ffff';c.lineWidth=3;
   c.beginPath();c.moveTo(dropX-spread,water);for(let i=0;i<=8;i++){const x=dropX-spread+2*spread*i/8;c.lineTo(x,water-(i%2?42:90)*lift*(.8+Math.sin(i)*.2));}c.lineTo(dropX+spread,water);c.closePath();c.fill();c.stroke();c.restore();
   for(let i=0;i<(reduced?8:28);i++){const side=i%2?-1:1,v=46+(i*31)%160,vy=90+(i*43)%170;const x=dropX+side*(12+v*splashAge),y=water-vy*splashAge+190*splashAge*splashAge;if(y>water+7)continue;c.save();c.globalAlpha=1-p;oval(c,x,y,2+i%3,5+i%5,'#defcff');c.restore();}
   c.save();c.globalAlpha=clamp((1.1-splashAge)*2);c.translate(dropX,water-105-Math.sin(p*Math.PI)*15);c.rotate(reduced?0:-.07);c.textAlign='center';c.font='900 42px system-ui';c.lineWidth=7;c.strokeStyle='#17485a';c.strokeText('撲通！',0,0);c.fillStyle='#e6ffff';c.fillText('撲通！',0,0);c.restore();
  }
 }
 if(light>0)for(let i=0;i<5;i++){c.save();c.globalAlpha=light*(.45-i*.06);c.strokeStyle='#bdfdf0';c.lineWidth=2;c.beginPath();c.ellipse(690,water+4,50+i*27+(reduced?0:Math.sin(t*2+i)*4),7+i*5,0,0,TAU);c.stroke();c.restore();}
 c.textAlign='center';c.fillStyle='#b2e8e2';c.font='600 13px system-ui';c.fillText('ANGUS BAY  /  海底奇遇',500,30);c.fillStyle='#fff0bd';c.font='bold 31px system-ui';
 c.fillText({held:`釣到了！${AXES[data.axeIndex??0].name}`,falling:'糟糕，手滑了！',splash:'斧頭又掉進海裡了…',rising:'海底有一道光，正慢慢升起',ready:'海中女神 · 浮出水面'}[stage],500,73,940);
 c.fillStyle='#dff5f0';c.font='18px system-ui';c.fillText(axeIntroCaption(t,data.axeIndex??0),500,110,920);
}
export function drawAxeCinematic(c,assets,kind,time,data={},reduced=false){
 if(kind==='axe-intro'){drawAxeIntro(c,assets,time,data,reduced);return;}
 const t=reduced?4:data.pending?Math.min(time,1.3):time;
 c.clearRect(0,0,1000,600);const bg=c.createLinearGradient(0,0,0,600);bg.addColorStop(0,'#081c33');bg.addColorStop(.7,'#126c79');bg.addColorStop(1,'#062e44');c.fillStyle=bg;c.fillRect(0,0,1000,600);
 const glow=c.createRadialGradient(650,330,1,650,330,330);glow.addColorStop(0,'#83efe88a');glow.addColorStop(.5,'#65c5d426');glow.addColorStop(1,'#65c5d400');c.fillStyle=glow;c.fillRect(0,90,1000,510);
 for(let i=0;i<24;i++){const x=30+(i*137)%950,y=140+(i*73)%380;star(c,x,y,2+(i%3),'#bdf7e862');}
 c.save();c.strokeStyle='#9cf6e6';c.lineWidth=2;c.globalAlpha=.3;
 for(let i=0;i<6;i++){c.beginPath();c.ellipse(650,492,60+i*38+Math.sin(t*2)*4,8+i*8,0,0,TAU);c.stroke();}c.restore();
 goddess(c,assets,690,490+Math.sin(t*1.6)*3,348);
 const gift=kind==='axe-gift',honest=data.honest||gift,hit=clamp((t-1.45)/.4);
 drawAvatar(c,assets,gift?data.targetEquipment||{}:data.equipment||{},230+(honest||reduced?0:Math.sin(t*40)*11*(1-hit)*(t>1.45?1:0)),535,295);
 if(data.pending){drawAxe(c,490,260+Math.sin(t*2)*10,.75,data.axeIndex??0);title(c,'女神凝視著你…','你的回答已送出，命運即將揭曉。');return;}
 if(!honest){
  const swing=clamp((t-.8)/.8);if(t<2.1)drawAxe(c,650-390*swing,225+90*swing,1.1,data.axeIndex??0,-1.5+swing*3);
  if(t>1.45)for(let i=0;i<8;i++){const a=i*TAU/8+t;star(c,220+Math.cos(a)*95,345+Math.sin(a)*65,7+i%3,'#ffe181');}
  title(c,'女神：你說謊！','「這根本不是你掉下去的那一把！」');
  if(t>1.7){c.fillStyle='#ffd5b5';c.font='bold 42px system-ui';c.textAlign='center';c.fillText('−10,000 Token',500,565);}return;
 }
 if(!gift)drawAxe(c,370,330+Math.sin(t*2)*9,.8,data.axeIndex??0,.25);
 const amount=gift?Number(data.amount||0):Number(data.total||0),flow=clamp((t-1.1)/1.9);
 for(let i=0;i<36;i++){
  const p=((i/36+(reduced?.45:t*.32))%1),x=gift?660-p*425:245+p*650,y=290-Math.sin(p*Math.PI)*(70+(i%5)*21)+(i%4)*23;
  c.save();c.globalAlpha=flow*(.45+.5*Math.sin(p*Math.PI));oval(c,x,y,7+Math.sin(i)*2,10,'#e7ab35');oval(c,x-1,y-1,4,7,'#ffe8a0');c.restore();
 }
 if(!gift)for(let i=0;i<4;i++){oval(c,825+(i%2)*95,365+Math.floor(i/2)*80,22,22,'#b5dbe2');oval(c,825+(i%2)*95,401+Math.floor(i/2)*80,31,22,'#528f9f');}
 title(c,gift?'海中女神 · 意外的分紅':'斧頭歸你，財產歸大家',gift?`因為 ${data.name||'釣友'} 貪心的結果，女神將他的財產平均分給其他人。`:AXE_REBUKE);
 c.fillStyle='#ffe7a3';c.font='bold 38px system-ui';c.textAlign='center';
 c.fillText(gift?`+${amount.toLocaleString()} Token`:`${amount.toLocaleString()} Token · 分給 ${data.recipientCount||0} 位玩家`,500,558,930);
}

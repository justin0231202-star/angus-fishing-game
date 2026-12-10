const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-(1-clamp(x))**3;
function art(c,img,x,y,w,alpha=1){if(!img)return;const h=w*img.height/img.width;c.save();c.globalAlpha*=alpha;c.drawImage(img,x-w/2,y-h/2,w,h);c.restore();}
function cover(c,img,x,y,w,h){if(!img)return;const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,k=Math.max(w/iw,h/ih);c.drawImage(img,x+(w-iw*k)/2,y+(h-ih*k)/2,iw*k,ih*k);}
function sparkle(c,x,y,size,color){c.fillStyle=color;c.beginPath();c.moveTo(x,y-size);c.quadraticCurveTo(x+size*.2,y-size*.15,x+size,y);c.quadraticCurveTo(x+size*.15,y+size*.2,x,y+size);c.quadraticCurveTo(x-size*.2,y+size*.15,x-size,y);c.quadraticCurveTo(x-size*.15,y-size*.2,x,y-size);c.fill();}
function ring(c,x,y,r,t,color,alpha=1){c.save();c.translate(x,y);c.rotate(t);c.globalAlpha*=alpha;c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();c.beginPath();c.arc(0,0,r*.89,0,Math.PI*2);c.stroke();for(let i=0;i<20;i++){const a=i*Math.PI/10;c.beginPath();c.moveTo(Math.cos(a)*r*.94,Math.sin(a)*r*.94);c.lineTo(Math.cos(a)*(r+8),Math.sin(a)*(r+8));c.stroke();}c.restore();}
function title(c,eyebrow,text,sub){c.textAlign='center';c.fillStyle='#a7c9ce';c.font='600 13px system-ui';c.fillText(eyebrow,500,50);c.fillStyle='#fff0cb';c.font='700 32px system-ui';c.fillText(text,500,94);if(sub){c.font='500 17px system-ui';c.fillStyle='#cfdfdd';c.fillText(sub,500,554,900);}}
export const chestLabel=data=>data.outcome==='rick'?'你的分紅跟Token 被Rick藏起來了':data.outcome==='coins'?`+${Number(data.points||5000).toLocaleString()} Token`:data.outcome==='map'?'異世界地圖':data.outcome==='pistol'?'獲得手槍':'獲得第三隻手';
export function drawRewardCinematic(c,a,kind,time,data={},reduced=false){
 const t=reduced?(kind==='travel'?2.05:data.pending?.8:2.8):time;
 c.clearRect(0,0,1000,600);const bg=c.createLinearGradient(0,0,1000,600);bg.addColorStop(0,'#132d3e');bg.addColorStop(.6,'#071925');bg.addColorStop(1,'#21434d');c.fillStyle=bg;c.fillRect(0,0,1000,600);
 const travel=kind==='travel',color=travel?'#9de8f0':'#ffe2a4';
 const glow=c.createRadialGradient(500,330,10,500,330,400);glow.addColorStop(0,travel?'#55c5d947':'#b47d294d');glow.addColorStop(1,'#00000000');c.fillStyle=glow;c.fillRect(0,0,1000,600);
 for(let i=0;i<(reduced?12:42);i++){const angle=i*2.399+t*.04,r=90+(i*37+t*12)%390;c.globalAlpha=.25+Math.sin(t*1.3+i)**2*.5;sparkle(c,500+Math.cos(angle)*r,325+Math.sin(angle)*r*.61,2+i%3,color);}c.globalAlpha=1;
 if(travel){
  const p=ease(t/1.6),zoom=1+ease((t-1.5)/1.5)*.35,r=190*p;
  const dest=a.scenes?.[data.to]||(data.to==='hell'?a.hellBackground:a.background);
  c.save();c.beginPath();c.arc(500,324,r,0,7);c.clip();cover(c,dest,500-240*zoom,324-170*zoom,480*zoom,340*zoom);c.restore();
  ring(c,500,324,r+9,t*.3,color,p);ring(c,500,324,r+25,-t*.15,'#e7d5a1',p*.7);
  if(!reduced){for(let i=0;i<16;i++){const an=i*Math.PI/8+t*.4,rad=r+30+((t*75+i*19)%100);c.globalAlpha=.4*(1-(rad-r-30)/100);c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(500+Math.cos(an)*(r+30),324+Math.sin(an)*(r+30));c.lineTo(500+Math.cos(an)*rad,324+Math.sin(an)*rad);c.stroke();}c.globalAlpha=1;}
  art(c,a.map,500-(1-p)*230,324,110*(1-p),1-p);
  title(c,'A NEW WORLD AWAITS',t<1.4?'地圖展開 · 傳送門啟動':data.name||'抵達新釣場',data.motto||'帶著你的魚竿，繼續下一段冒險。');
  c.font='14px system-ui';c.fillStyle='#cbe9e5';c.fillText(`${data.fromName||'海灣'}  →  ${data.name||'新釣場'}`,500,582);
 }else{
  const stolen=data.outcome==='rick',open=!data.pending&&t>1.15,reveal=ease((t-1.1)/.7),steal=ease((t-1.4)/.6),escape=ease((t-3.25)/1),chestX=500+(stolen?escape*590:0);
  ring(c,500,360,220,t*.12,color,.25);ring(c,500,360,205,-t*.1,color,.35);
  c.save();c.globalAlpha=.10+reveal*.18;c.fillStyle=color;
  if(open&&!stolen)for(let i=0;i<12;i++){const an=i*Math.PI/6+t*.07;c.beginPath();c.moveTo(500,365);c.lineTo(500+Math.cos(an-.025)*650,365+Math.sin(an-.025)*650);c.lineTo(500+Math.cos(an+.025)*650,365+Math.sin(an+.025)*650);c.closePath();c.fill();}c.restore();
  const shake=reduced||open?0:Math.sin(t*25)*3;
  if(!stolen||!open){c.save();c.translate(chestX,355);c.rotate(shake*.003);art(c,a.chests[open?1:0],0,0,310+reveal*15);c.restore();}
  if(open&&stolen){
   // Rick travels in from the side, scoops the chest, then vanishes into a portal.
   const portalX=900;ring(c,portalX,340,135*ease((t-2.7)/.7),-t,'#bfacff',escape*.8);
   if(t<1.95)art(c,a.chests[0],500,355,310,1-steal);
   const rx=880-steal*360+escape*600;
   art(c,a.rick,rx,335+Math.sin(t*5)*7,365*(1-escape*.3));
   for(let i=0;i<8&&!reduced;i++){const q=(t*.6+i*.13)%1;c.globalAlpha=(1-q)*.7;sparkle(c,rx-30-q*160,410+Math.sin(i*3)*70,6,'#b0c1ff');}c.globalAlpha=1;
   if(t>2.05){c.font='700 34px system-ui';c.fillStyle='#ffb9a9';c.textAlign='center';c.fillText('−500 Token',500,494);}
  }else if(open){
   if(data.outcome==='coins'&&!reduced)for(let i=0;i<22;i++){const q=clamp((t-1.2-i*.018)/1.5),an=i*2.399,dx=Math.cos(an)*q*330,dy=-Math.sin(q*Math.PI)*210+q*100;c.save();c.translate(500+dx,325+dy);c.scale(.4+Math.abs(Math.sin(t*4+i))*.6,1);c.fillStyle=i%2?'#f5c765':'#fff0a6';c.beginPath();c.arc(0,0,6+i%4,0,7);c.fill();c.strokeStyle='#a66c22';c.stroke();c.restore();}
   if(data.outcome==='map')art(c,a.map,500,242,115*reveal);
   if(data.outcome==='pistol'){c.save();c.translate(500,240);c.rotate(-.3);c.fillStyle='#d4e5ed';c.strokeStyle='#57777e';c.lineWidth=4;c.beginPath();c.roundRect(-63,-25,115,33,8);c.fill();c.stroke();c.fillStyle='#88795d';c.fillRect(-47,7,27,43);c.restore();}
   if(data.outcome==='hand'){c.textAlign='center';c.font='75px system-ui';c.fillText('✋',500,267);}
  }
  title(c,'THE BAY’S HIDDEN TREASURES',!open?'海底秘藏 · 金光甦醒':stolen?'等等！Rick 出現了！':'神祕寶箱已開啟',!open?(data.pending?'封印正在解開，驚喜即將揭曉…':'金光正在聚集…'):chestLabel(data));
 }
 c.strokeStyle='#d4d9ba55';c.lineWidth=1;c.strokeRect(16,16,968,568);for(const x of [16,984])for(const y of [16,584])sparkle(c,x,y,5,color);
}

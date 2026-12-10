import {drawAvatar} from './wardrobe.mjs';
const clamp=v=>Math.max(0,Math.min(1,v));
const TAU=Math.PI*2;
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);c.fill();}
export function drawNuke(c,x,y,scale=1,angle=0){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
 const metal=c.createLinearGradient(-22,0,22,0);metal.addColorStop(0,'#455864');metal.addColorStop(.38,'#f0e9ce');metal.addColorStop(.7,'#b9c3bd');metal.addColorStop(1,'#33464d');
 c.fillStyle='#ae433b';c.beginPath();c.moveTo(-18,19);c.lineTo(-37,52);c.lineTo(-15,45);c.lineTo(0,30);c.lineTo(15,45);c.lineTo(37,52);c.lineTo(18,19);c.fill();
 c.fillStyle=metal;c.beginPath();c.moveTo(0,-75);c.bezierCurveTo(30,-48,23,16,19,44);c.lineTo(-19,44);c.bezierCurveTo(-23,16,-30,-48,0,-75);c.fill();
 c.fillStyle='#ca5143';c.beginPath();c.moveTo(0,-75);c.quadraticCurveTo(16,-59,20,-41);c.lineTo(-20,-41);c.quadraticCurveTo(-16,-59,0,-75);c.fill();
 c.fillStyle='#e4b64d';c.fillRect(-20,-12,40,37);c.fillStyle='#182e35';c.font='bold 32px sans-serif';c.textAlign='center';c.fillText('☢',0,17);
 c.strokeStyle='#ffffff60';c.lineWidth=3;c.beginPath();c.moveTo(-11,-36);c.lineTo(-12,-18);c.stroke();c.restore();
}
export function drawNukeCinematic(c,assets,time,data={},reduced=false){
 const W=1000,H=600,t=reduced?4.25:data.pending?Math.min(time,1.45):time;
 const impact=clamp((t-2.45)/.45),bloom=clamp((t-2.6)/1.7),fade=clamp((t-5.1)/1.1);
 c.clearRect(0,0,W,H);const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#081421');sky.addColorStop(.65,impact?'#5c2c30':'#183c50');sky.addColorStop(1,'#082b39');c.fillStyle=sky;c.fillRect(0,0,W,H);
 // A fixed, small set of rays and wave contours keeps the scene smooth.
 c.save();c.globalAlpha=.12;c.strokeStyle='#81dae2';c.lineWidth=1;
 for(let i=0;i<15;i++){c.beginPath();c.moveTo(0,358+i*16);c.quadraticCurveTo(500,334+i*18,1000,358+i*16);c.stroke();}c.restore();
 const shake=reduced?0:Math.sin(t*38)*6*(1-clamp((t-2.45)/1.2))*(t>2.45?1:0);
 c.save();c.translate(shake,shake*.4);
 if(t<2.5){
  c.save();c.globalAlpha=1-clamp((t-1.7)/.7);drawAvatar(c,assets,data.equipment||{},155,570,220);c.restore();
  const phase=clamp(t/1.6),y=450-phase*610;
  if(t<1.8){const flame=c.createLinearGradient(0,y+40,0,y+180);flame.addColorStop(0,'#fff8c7');flame.addColorStop(.28,'#ffcb66');flame.addColorStop(1,'#f16b2b00');c.fillStyle=flame;c.beginPath();c.moveTo(330,y+40);c.lineTo(355+Math.sin(t*26)*6,y+175);c.lineTo(300,y+40);c.fill();drawNuke(c,315,y,.9,-.16);}
  if(t>1.65){const fall=clamp((t-1.65)/.8);c.strokeStyle='#ffdd8577';c.lineWidth=5;c.beginPath();c.moveTo(750,-30);c.lineTo(620,fall*460-45);c.stroke();drawNuke(c,620,fall*460-45,.65,Math.PI+.28);}
  // The constellation of target rings hints at an attack across all maps.
  for(let i=0;i<4;i++){const x=520+i*115;c.strokeStyle='#f8b76c77';c.lineWidth=1.5;c.beginPath();c.ellipse(x,465+(i%2)*30,28+Math.sin(t*2+i)*4,9,0,0,TAU);c.stroke();}
 }
 if(t>2.45){
  const glow=c.createRadialGradient(610,405,8,610,405,430);glow.addColorStop(0,'#fff1abdd');glow.addColorStop(.25,'#ff8c38aa');glow.addColorStop(1,'#ff634000');c.fillStyle=glow;c.fillRect(0,30,W,570);
  // Broad expanding water shockwaves, with no strobe or rapid white flashes.
  for(let i=0;i<4;i++){const p=clamp((t-2.45-i*.12)/1.6);c.save();c.globalAlpha=(1-p)*.9;c.strokeStyle=i%2?'#fff1b3':'#85f4f0';c.lineWidth=9*(1-p)+1;c.beginPath();c.ellipse(610,477,25+p*760,8+p*190,0,0,TAU);c.stroke();c.restore();}
  c.save();c.globalAlpha=1-fade*.35;
  const top=460-bloom*270;
  for(let i=0;i<8;i++){const p=i/7,x=610+Math.sin(i*2.1+t)*13*bloom,y=459-p*(459-top);ellipse(c,x,y,27+(1-p)*24+p*38*bloom,22,'#703b37');ellipse(c,x-9,y-5,18+p*18,21,'#df793a');}
  const cloud=c.createRadialGradient(610,top+12,9,610,top+12,195*bloom+10);cloud.addColorStop(0,'#fff6c3');cloud.addColorStop(.32,'#ffba58');cloud.addColorStop(.7,'#dc6a35');cloud.addColorStop(1,'#4c3037');
  for(let i=0;i<13;i++){const a=Math.PI+i/12*Math.PI,x=610+Math.cos(a)*143*bloom,y=top+Math.sin(a)*60*bloom;ellipse(c,x,y,46*bloom+8,37*bloom+8,cloud);}
  ellipse(c,610,top+19,181*bloom,24*bloom,'#f7b56b55');c.restore();
  if(!reduced)for(let i=0;i<42;i++){const age=t-2.45,a=i*2.399,s=85+(i%7)*19,x=610+Math.cos(a)*age*s,y=440+Math.sin(a)*age*s*.7+age*age*32;c.save();c.globalAlpha=clamp(1-age/3.5);ellipse(c,x,y,2+i%3,3+i%3,i%2?'#a9f5ee':'#ffd789');c.restore();}
  // Incoming view uses the recipient's actual outfit, hair and expression.
  if(data.incoming){drawAvatar(c,assets,data.targetEquipment||{},210,570,245);c.save();c.globalAlpha=.5*(1-fade);ellipse(c,210,383,64,55,'#61454c88');c.restore();}
 }
 c.restore();
 c.textAlign='center';c.font='600 13px system-ui';c.fillStyle='#b6ced4';c.fillText('ANGUS BAY  /  GLOBAL STRIKE',500,30);
 c.font='bold 31px system-ui';c.fillStyle='#ffe6ba';c.fillText(data.pending?'核彈升空 · 確認發射中':t<2.45?'核彈升空 · 全海域鎖定':data.incoming?'核彈命中！':'全服衝擊 · 核彈引爆',500,73);
 c.font='20px system-ui';c.fillStyle='#e1f2f0';c.fillText(`${data.name||'釣友'} ${data.incoming?'對全體玩家發射核彈':'發動全服核彈攻擊'}`,500,110,900);
 if(t>2.8&&!data.pending){c.fillStyle='#ffe6b0';c.font='bold 42px system-ui';c.fillText(data.incoming?'−50,000 Token':'每位玩家 −50,000 Token',500,560);}
}

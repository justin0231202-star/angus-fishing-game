import {drawCachedLabel} from './render-cache.mjs';
// Skill, choreography, light, shadow, and a hand-drawn emblem in 20-unit space.
// Separate strokes with a slash. The same design is used in the field and in PvP.
const designs = [
 ['珊瑚旋甲衝','pulse','82ffde','227b79','0,-9 8,-4 8,4 0,9 -8,4 -8,-4 0,-9 / -4,0 4,0'],
 ['幽電八爪陣','coil','b0eaff','663da9','-8,-7 0,-10 8,-7 8,-1 -8,-1 -8,-7 / -6,0 -8,8 / -2,0 -2,9 / 2,0 4,9 / 6,0 9,7'],
 ['裂顎鉗殺','cross','ffae9c','a92f54','-10,-8 -2,-3 -4,5 0,9 4,5 2,-3 10,-8 / -5,2 5,2'],
 ['雷棘散射','burst','f2ff95','6861c9','0,-10 2,-3 9,-6 5,0 9,6 2,3 0,10 -2,3 -9,6 -5,0 -9,-6 -2,-3 0,-10'],
 ['彩蝶幻光','orbit','ffe3a6','ac4385','0,0 -9,-9 -8,3 0,0 9,-9 8,3 0,0 / -8,3 -3,9 0,3 3,9 8,3'],
 ['熔燈焚潮','coil','ffb65d','9b3058','-9,5 -4,0 0,2 3,-4 8,-3 9,-9 4,-9 3,-4 / -4,0 -6,-6'],
 ['雙刃破浪','dash','bcf5ff','3b6fc4','-10,0 10,-6 3,0 10,6 -10,0 / -8,5 0,8 7,3'],
 ['蒸汽環流','pulse','ceffff','598ea7','-9,3 -7,-5 0,-8 7,-5 9,3 -9,3 / -5,4 -7,9 / 0,4 0,9 / 5,4 7,9'],
 ['鬼面渦流','orbit','e6d4ff','664487','-8,-8 8,-8 7,3 0,9 -7,3 -8,-8 / -5,-2 -2,0 / 2,0 5,-2 / -3,4 3,4'],
 ['晶甲龍光','circuit','baffb1','88703d','-7,-5 3,-5 3,5 -7,5 -7,-5 / 3,-2 9,-7 7,0 10,4 3,2 / -3,-9 -3,-5 / -3,5 -3,9'],
 ['珊瑚火花','burst','ff9379','af334f','0,9 0,-8 / 0,4 -6,-1 -6,-6 / 0,0 6,-4 6,-9'],
 ['銀潮連射','volley','d6faff','508ca8','-10,0 3,-3 9,0 3,3 -10,0 / -7,-4 -2,0 -7,4'],
 ['蝶翼幻刃','orbit','ffc9fc','aa58dd','0,2 -9,-8 -7,1 -2,4 -5,8 0,5 5,8 2,4 7,1 9,-8 0,2'],
 ['疾流突刺','dash','8ffff4','167ca9','-10,-4 0,-4 9,0 -6,5 0,0 -10,-4'],
 ['赤鱗爆炎','burst','ff9b42','bc2547','-8,-4 0,-8 8,-4 5,3 0,8 -5,3 -8,-4 / -4,-1 0,3 4,-1'],
 ['巨口震波','pulse','a4edab','346d64','-9,1 -5,-7 8,-6 0,-1 9,5 -5,7 -9,1'],
 ['毒針風暴','orbit','dafa57','7d3da8','-9,7 5,-7 8,-8 7,-4 -9,7 / 1,-2 -2,-6'],
 ['破浪重擊','dash','afffff','2165ae','-10,5 -4,-3 2,-7 8,-5 2,-2 4,2 10,5'],
 ['紫羽聖光','rain','efd2ff','8c59bb','-7,8 -4,-1 7,-9 6,-1 1,5 -7,8 / -6,6 4,-5'],
 ['錦運水炮','beam','ffca95','d34440','-9,0 -3,-5 0,0 5,-6 9,0 2,5 -3,2 -9,0'],
 ['蒼藍穿刺','beam','91deff','2152b9','-10,2 10,-4 4,2 -6,4 -10,2'],
 ['黃金龍息','coil','ffdf75','ce7827','-9,4 -3,-4 -5,-9 0,-5 4,-8 5,-3 10,0 4,3 0,2 -9,4'],
 ['玄甲反震','pulse','abffdc','287768','0,-9 8,-5 8,4 0,9 -8,4 -8,-5 0,-9 / -4,-2 0,-5 4,-2 3,3 -3,3 -4,-2'],
 ['怒濤鐵拳','dash','afdeff','3b5a88','-8,-1 -6,-6 5,-6 8,-3 7,3 2,8 -6,5 -8,-1 / -3,-5 -3,0 1,0 1,-5'],
 ['流光尾刃','volley','ffdd9e','ba8257','-10,4 0,1 8,-8 5,0 0,4 -10,4'],
 ['千棘爆射','burst','dba8ff','633d95','-9,0 -3,-2 -5,-8 1,-4 5,-9 4,-2 9,1 3,3 1,9 -1,3 -9,0'],
 ['深淵誘光','orbit','c5ff88','315f8d','-7,5 -6,-4 -1,-8 5,-7 7,-1 / 4,2 7,-1 10,2 7,5 4,2'],
 ['雙鉗斷浪','cross','ffa773','bf4545','-8,-8 -2,-3 1,3 5,-6 9,-8 7,3 0,8 -6,3 -8,-8'],
 ['熔岩雷蛇','coil','ffab30','c22e47','-9,6 -5,-1 0,1 2,-6 8,-7 6,-2 3,-3 1,5 -5,3 -9,6'],
 ['白骨啃噬','cross','ffebcd','806e82','-8,-7 -3,-4 1,4 5,-4 9,-7 5,5 0,9 -5,3 -8,-7'],
 ['魔鉗斷魂','cross','ff728d','66285d','-8,-9 0,1 3,-6 9,-9 5,4 -2,8 -7,3 -8,-9'],
 ['地獄三重奏','pulse','ffa4d2','813b99','-7,6 -7,-4 0,-7 7,-8 7,2 / 0,-6 0,5 / -10,7 -6,6 / 4,4 7,2'],
 ['刷卡突進','dash','9af8ff','3686a2','-9,-5 9,-5 9,5 -9,5 -9,-5 / -9,-1 9,-1 / 3,2 6,2'],
 ['晶片過載','circuit','9cffc1','278573','-5,-5 5,-5 5,5 -5,5 -5,-5 / -9,-2 -5,-2 / 5,2 9,2 / 1,-9 1,-5 / -1,5 -1,9'],
 ['通宵狂潮','pulse','cdaaff','584e96','0,-8 7,-4 8,3 2,8 -5,6 -8,0 -5,-6 0,-8 / 0,-5 0,0 5,1'],
 ['分紅金雨','rain','ffdf65','b76a20','-7,-7 7,-7 9,0 6,7 -6,7 -9,0 -7,-7 / -2,-2 2,-2 2,2 -2,2 -2,-2'],
 ['飛雷苦無','volley','fff88e','4a659b','-8,8 -2,2 -3,-2 9,-9 4,1 0,3 -2,2 / -9,6 -6,9'],
 ['幻瞳水牢','cage','ff8499','5a3988','-10,0 -5,-5 0,-6 6,-4 10,0 5,5 0,6 -6,4 -10,0 / 0,-3 3,0 0,3 -3,0 0,-3'],
 ['千影連擊','cross','bdc3ff','525290','-9,4 -2,-6 4,-6 -2,4 -9,4 / -2,7 4,-3 9,-3 3,7 -2,7'],
 ['九尾尾獸彈','orb','ffaf69','852f80','-9,-7 -4,2 -3,-9 0,1 4,-9 3,2 9,-6 6,5 0,8 -6,5 -9,-7'],
 ['星航泡彈','orb','95eaff','3665b7','-8,5 -5,-2 7,-8 5,3 -2,7 -1,2 -8,5 / -6,7 -9,9'],
 ['隕石墜擊','rain','ffc376','c34e40','-7,1 7,-9 2,-2 9,-5 4,4 -1,8 -7,6 -7,1'],
 ['重力封鎖','cage','d4aaff','714fb7','-8,-7 -3,-7 -3,-2 / 8,-7 3,-7 3,-2 / -8,7 -3,7 -3,2 / 8,7 3,7 3,2'],
 ['月隕鯨歌','pulse','d6deff','7665ac','4,-8 -2,-5 -4,0 -1,5 6,6 1,9 -5,7 -8,2 -7,-4 -2,-8 4,-8'],
 ['草裙旋舞','orbit','cbff95','6daa43','-8,7 -3,-5 1,-8 0,5 / 1,-8 5,-4 8,6 / -4,6 0,-4'],
 ['巨浪滑翔','dash','9dffee','2785b6','-9,4 -3,-2 5,-5 9,-3 5,1 -3,5 -9,4 / -3,7 5,5'],
 ['椰核爆裂','burst','ffe5ab','997149','-8,0 -5,-6 1,-8 7,-5 9,1 4,7 -3,8 -8,0 / 1,-7 -2,-2 2,1 -1,6'],
 ['火山日輪','orbit','ffd24c','ce4639','-9,6 -2,-7 3,-7 9,6 -9,6 / -3,-3 0,0 3,-3'],
 ['泡泡連環','volley','baffff','58a8d1','-8,0 -6,-5 0,-8 6,-5 8,0 6,5 0,8 -6,5 -8,0 / -4,-3 -1,-5'],
 ['毛巾旋封','cage','ffdfbf','a97498','-9,-4 -3,-7 7,-5 9,3 3,6 -7,4 -9,-4 / -5,-2 4,-1'],
 ['蒸汽噴流','beam','ffffff','78b7be','-6,8 -8,3 -4,-2 -5,-7 / 0,8 -1,2 3,-3 2,-8 / 6,6 8,1'],
 ['搓澡龍捲','coil','bbfffc','53a3bf','-9,-6 7,-6 9,-2 -6,1 5,2 3,5 -2,8'],
 ['閘極脈衝','circuit','a8ff70','308a89','-10,3 -5,3 -5,-5 1,-5 1,4 6,4 6,-2 10,-2'],
 ['極寒散熱','rain','d9ffff','508fd3','0,-9 0,9 / -8,-5 8,5 / -8,5 8,-5 / -3,-7 0,-4 3,-7'],
 ['晶圓光切','orbit','eabfff','6886ce','-8,-3 -3,-8 5,-8 9,-3 8,4 3,8 -5,7 -9,1 -8,-3 / -4,-3 5,3 / -3,4 4,-3'],
 ['滿良率龍炮','beam','ffef70','43a67b','-9,4 -3,-5 3,-3 5,-7 9,-4 6,3 2,2 -3,6 -9,4'],
 ['貢丸彈射','volley','ffe3bf','b27f5e','-7,-3 -2,-7 4,-6 8,-1 6,5 0,8 -6,5 -7,-3 / -3,-2 -1,-4'],
 ['金針穿心','volley','fff1ad','d4a633','-8,8 4,-5 / 1,-6 4,-9 7,-7 6,-4 3,-4 1,-6'],
 ['千層水刃','cross','dcffff','77bec3','-9,-2 3,-7 9,-4 -3,1 -9,-2 / -9,2 -3,5 9,0 / -7,6 -2,8 8,4'],
 ['麻辣煉獄','burst','ff9168','ac2635','-8,6 -1,4 2,-2 4,-6 7,-5 6,0 1,6 -6,8 -8,6 / 5,-6 9,-9'],
 ['逗貓閃鞭','coil','ffd2fa','9c65bf','-9,8 0,-1 4,-6 9,-8 8,-2 2,0 -1,-1'],
 ['肉泥誘惑','orb','ffd3b6','ce8299','-8,-4 5,-5 8,-2 5,3 -7,5 -8,-4 / -3,-4 -2,4'],
 ['罐罐重砲','orb','ffb38e','846f99','-7,-6 6,-6 8,-3 7,6 -6,7 -8,3 -7,-6 / -5,-3 5,-3 / -3,-8 2,-9'],
 ['Oreo 星河喵鳴','pulse','dbbcff','4667b0','-8,3 -7,-7 -2,-3 3,-3 8,-7 9,2 5,7 -3,8 -8,3 / -2,2 1,4 4,1'],
 ['忘憂魂霧','orb','c7ffd9','628e9e','-9,-2 9,-2 6,4 0,7 -6,4 -9,-2 / -3,-5 -2,-9 / 2,-5 4,-8'],
 ['冥蝶紙刃','volley','ffd573','ab4b75','-8,-7 0,-2 8,-8 6,1 1,5 0,8 -2,3 -8,1 -8,-7'],
 ['幽魂穿梭','dash','a4ecff','6166b7','-7,7 -6,-1 -2,-7 3,-8 7,-3 8,6 3,3 0,7 -3,4 -7,7'],
 ['忘川渡魂曲','pulse','9df5fe','52559e','-10,1 -5,5 5,5 10,0 -10,1 / -2,0 -2,-7 5,-5 6,0'],
 ['紙卷束縛','cage','fff3cf','bd9479','-8,-6 6,-6 8,-3 6,0 -3,0 -2,6 -7,7 -8,-6'],
 ['刷棘風暴','orbit','e4da99','678187','-9,8 0,-1 / -3,-3 2,-8 8,-3 3,2 -3,-3 / 0,-4 4,0'],
 ['鴨鳴衝波','pulse','fff171','e39a31','-9,3 -4,2 -4,-4 0,-7 5,-4 5,-1 9,0 5,2 3,7 -5,7 -9,3'],
 ['黃金通天流','coil','fff39c','ca8c3a','-8,8 -3,3 -6,0 3,-4 0,-7 8,-9 4,-3 7,0 -2,5 -8,8'],
 ['吉米水拳','dash','9ceeff','467fcd','-9,0 -4,-5 2,-5 6,-1 9,0 7,5 -2,7 -9,0'],
 ['加溶鐵掌','pulse','e9dfbb','798792','-7,1 -8,-3 -6,-4 -4,0 -4,-7 -2,-7 0,-1 1,-8 3,-8 4,-2 6,-5 8,-4 6,4 1,8 -4,6 -7,1'],
 ['超賽龍拳','coil','ffec67','d57a20','-9,5 -4,-1 -4,-8 1,-4 5,-7 4,-3 9,-1 6,2 2,2 -3,7 -9,5'],
 ['金焰衝擊','burst','fff09b','e4792a','-7,5 -7,-2 -3,1 -1,-9 4,-2 6,-5 8,1 5,7 -2,8 -7,5'],
 ['蒼藍龜派氣功','beam','adffff','176ede','-9,0 -3,-6 4,-5 9,0 3,6 -4,5 -9,0 / -4,0 4,0'],
 ['蒼藍終極閃光','beam','fff5ab','287be1','-9,5 -2,-2 -5,-4 5,-8 1,-2 8,-4 0,5 1,1 -9,5'],
 ['無心連舞','cross','ffffff','86b0de','-9,5 0,-7 4,-6 -4,5 / -4,8 5,-3 9,-2 3,7'],
 ['極意瞬擊','dash','effbff','927bc5','-9,4 -1,-1 -5,-2 9,-7 3,-1 6,0 -9,4'],
 ['天羅地網','cage','ffebae','449da9','-9,-6 9,-6 7,6 -7,6 -9,-6 / -5,-6 4,6 / 1,-6 8,2 / -8,2 -1,-6 / -4,6 5,-6'],
 ['暴走衝撞','dash','ffaf8b','ba3739','-10,1 2,1 8,-3 9,1 5,6 -6,6 -10,1 / -5,0 -3,-5 2,-5 4,0'],
 ['神羅天征','pulse','fff2e3','a64a96','0,-9 3,-4 8,-4 6,1 9,5 3,6 0,9 -3,5 -9,4 -6,0 -8,-5 -2,-5 0,-9'],
 ['天照黑焰','burst','d794ff','230e31','-8,6 -8,-3 -4,1 -4,-6 -1,-2 2,-10 4,-2 8,-5 7,3 3,8 -3,9 -8,6'],
 ['幽燈引魂','orb','b6ffed','497f99','-5,-7 5,-7 8,0 4,6 -4,6 -8,0 -5,-7 / -3,6 -5,10 / 1,6 2,10 / -2,-3 2,-3 2,2 -2,2 -2,-3'],
 ['偽面幻牢','cage','cdb8ff','536d9d','-8,-6 8,-6 7,3 0,8 -7,3 -8,-6 / -5,-2 -2,-1 / 2,-1 5,-2 / -3,3 0,5 3,3'],
 ['棺甲斷潮','cross','afffd0','496c83','-3,-9 3,-9 6,-4 5,8 -5,8 -6,-4 -3,-9 / -9,4 -6,0 / 6,0 9,4 / 0,-4 0,4'],
 ['幽港沉船曲','pulse','b1faff','405a8e','-10,3 10,3 5,8 -5,8 -10,3 / -1,3 -1,-9 7,-3 -1,-3 / -8,0 -3,-6 -3,0 -8,0'],
];
export const signatures=new Map(designs.map(([name,motion,light,shadow,shape])=>[name,{motion,light:'#'+light,shadow:'#'+shadow,strokes:shape.split(' / ').map(s=>s.split(' ').map(p=>p.split(',').map(Number)))}]));

const tau=Math.PI*2;
function path(ctx,points){
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
}
function ring(ctx,x,y,r,aspect=1){
 ctx.beginPath();ctx.ellipse(x,y,r,r*aspect,0,0,tau);ctx.stroke();
}
function emblem(ctx,design,x,y,size,angle=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(size/10,size/10);
 ctx.strokeStyle=design.shadow;ctx.lineWidth=4;for(const line of design.strokes)path(ctx,line);
 ctx.strokeStyle=design.light;ctx.lineWidth=1.6;for(const line of design.strokes)path(ctx,line);
 ctx.restore();
}
function ribbon(ctx,points,design,width){
 ctx.strokeStyle=design.shadow;ctx.lineWidth=width;path(ctx,points);
 ctx.strokeStyle=design.light;ctx.lineWidth=Math.max(1,width*.45);path(ctx,points);
}
function cast(ctx,d,x,y,dx,dy,p,reduced){
 const q=Math.min(1,p*1.55),a=Math.atan2(dy,dx),X=x+dx,Y=y+dy;
 const head=[x+dx*q,y+dy*q],n=reduced?3:6;
 ctx.strokeStyle=d.light;ctx.lineWidth=2;
 switch(d.motion){
 case 'beam':
  ribbon(ctx,[[x,y],head],d,4+8*Math.sin(Math.PI*p));
  for(let i=1;i<=3;i++)ring(ctx,x+dx*q*i/4,y+dy*q*i/4,4+5*p,.72);
  emblem(ctx,d,...head,12,a);break;
 case 'circuit':{
  const points=[[x,y],[x+dx*q*.36,y],[x+dx*q*.36,y+dy*q*.66],[x+dx*q*.8,y+dy*q*.66],head];
  ribbon(ctx,points,d,4);for(const point of points.slice(1))emblem(ctx,d,...point,5);break;}
 case 'dash':
  for(let i=2;i>=0;i--){const t=Math.max(0,q-i*.13);emblem(ctx,d,x+dx*t,y+dy*t,14-i*3,a);}
  ribbon(ctx,[[x+dx*q*.45,y+dy*q*.45],head],d,3);break;
 case 'volley':
  for(let i=0;i<n;i++){const t=Math.max(0,Math.min(1,p*1.8-i*.12)),spread=Math.sin(t*Math.PI)*(i-(n-1)/2)*8;
   emblem(ctx,d,x+dx*t-Math.sin(a)*spread,y+dy*t+Math.cos(a)*spread,8,a);}break;
 case 'coil':{
  const points=[];for(let i=0;i<=20;i++){const t=i/20*q,v=Math.sin(t*17-p*5)*Math.sin(Math.PI*t)*13;
   points.push([x+dx*t-v*Math.sin(a),y+dy*t+v*Math.cos(a)]);}
  ribbon(ctx,points,d,5);emblem(ctx,d,...points.at(-1),12,a);break;}
 case 'orb':
  ring(ctx,...head,6+11*Math.sin(p*Math.PI));emblem(ctx,d,...head,13);
  for(let i=0;i<n;i++){const b=i*tau/n+p*3;ring(ctx,head[0]+Math.cos(b)*17,head[1]+Math.sin(b)*12,2.5);}break;
 case 'rain':
  for(let i=0;i<n;i++){const t=Math.min(1,Math.max(0,p*1.7-i*.11));const px=X+(i-(n-1)/2)*9;
   ribbon(ctx,[[px+6,Y-47+t*42],[px,Y-34+t*42]],d,3);emblem(ctx,d,px,Y-34+t*42,7);}break;
 case 'cross':
  for(let i=0;i<(reduced?2:4);i++){const b=(i%2?-.7:.7)+i*.1,r=9+20*q;
   ribbon(ctx,[[X-Math.cos(b)*r,Y-Math.sin(b)*r+i-2],[X+Math.cos(b)*r,Y+Math.sin(b)*r+i-2]],d,3+i);}
  emblem(ctx,d,X,Y,10);break;
 case 'cage':
  for(let i=0;i<3;i++){ctx.save();ctx.translate(X,Y);ctx.rotate(i*Math.PI/3+p*.35);ring(ctx,0,0,32-11*q,.45);ctx.restore();}
  emblem(ctx,d,X,Y,12);break;
 case 'pulse':
  for(let i=0;i<3;i++)ring(ctx,X,Y,4+((p+i/3)%1)*38,.65);emblem(ctx,d,X,Y,13);break;
 case 'orbit':case 'burst':
  for(let i=0;i<n;i++){const orbit=d.motion==='orbit',b=tau*i/n+(orbit?p*2.3:0),r=orbit?30-17*q:5+30*q;
   emblem(ctx,d,X+Math.cos(b)*r,Y+Math.sin(b)*r*.7,orbit?8:6,b);}
  emblem(ctx,d,X,Y,11);break;
 }
}
export function drawSignature(ctx,skill,origin,targets,w,h,progress,reduced){
 const design=signatures.get(skill);if(!design)return false;
 const p=Math.min(1,Math.max(0,progress)),x=origin.x*w,y=origin.y*h;
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.globalAlpha=reduced?.9:Math.min(1,(1-p)*5);
 {
  ctx.strokeStyle=design.light;ctx.lineWidth=2;
  if(p<.3){ring(ctx,x,y,6+16*(1-p/.3));emblem(ctx,design,x,y,7+6*p/.3);}
  if(p>=.15)for(const target of targets){const t=reduced?.72:Math.min(1,(p-.15)/.85);
   cast(ctx,design,x,y,target.x*w-x,target.y*h-y,t,reduced);}
 }
 ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#14232e';ctx.fillStyle=design.light;
 const tx=Math.max(65,Math.min(w-65,x)),ty=Math.max(18,y-59);drawCachedLabel(ctx,skill,tx,ty,'bold 14px system-ui',design.light,'#14232e');ctx.restore();return true;
}

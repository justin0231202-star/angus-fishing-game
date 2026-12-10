const TAU=2*Math.PI;
export const PROFESSION_MOTIFS={
 thunder:['bolt','chain','runes','capacitor','stormDragon'],
 hunter:['harpoon','sight','tether','hunterDash','abyss'],
 tamer:['claws','bloom','contract','pack','spirit'],
 guardian:['shield','curtain','anchor','bond','citadel'],
 phantom:['sickle','shadowDash','mirrors','threads','manyHooks'],
 pirate:['pickpocket','smoke','boarding','parrot','ghostShip'],
 beggar:['staff','coins','bowl','rest','goldDragon']
};
const smooth=t=>1-(1-t)**3;
const clamp=t=>Math.max(0,Math.min(1,t));

function ring(c,x,y,rx,ry,angle=0,from=0,to=TAU){
 c.beginPath();c.ellipse(x,y,rx,ry,angle,from,to);c.stroke();
}
function star(c,x,y,r){
 c.beginPath();c.moveTo(x-r,y);c.lineTo(x-r*.24,y-r*.24);c.lineTo(x,y-r);
 c.lineTo(x+r*.24,y-r*.24);c.lineTo(x+r,y);c.lineTo(x+r*.24,y+r*.24);
 c.lineTo(x,y+r);c.lineTo(x-r*.24,y+r*.24);c.closePath();c.fill();
}
function line(c,...points){
 c.beginPath();c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 c.stroke();
}
function mark(c,shape,p){
 const angle=p*1.9;
 switch(shape){
 case 'runes':
 case 'contract':
 case 'capacitor': {
  ring(c,0,0,39,31,angle);ring(c,0,0,28,23,-angle,0,TAU*.84);
  const count=shape==='runes'?8:shape==='contract'?6:4;
  for(let i=0;i<count;i++){
   c.save();c.rotate(angle+i*TAU/count);c.translate(35,0);
   if(shape==='contract')ring(c,0,0,6,4);
   else line(c,-4,-5,4,0,-4,5,0,0,-4,-5);
   c.restore();
  }
  if(shape==='capacitor')line(c,6,-18,-8,2,4,2,-6,18);
  if(shape==='contract'){ring(c,0,6,10,8);for(let i=-1;i<=1;i++)ring(c,i*8,-7+Math.abs(i)*2,3,4);}
  break;
 }
 case 'sight':
  ring(c,0,0,32,32);ring(c,0,0,21,21,angle,0,TAU*.74);
  for(let i=0;i<4;i++){c.save();c.rotate(i*TAU/4);line(c,0,-40,0,-23);c.restore();}
  star(c,0,0,5);break;
 case 'shield':
 case 'citadel':
  c.beginPath();c.moveTo(-35,-25);c.quadraticCurveTo(0,-17,35,-25);
  c.quadraticCurveTo(37,14,0,35);c.quadraticCurveTo(-37,14,-35,-25);c.fill();c.stroke();
  line(c,-23,-13,0,-8,23,-13,18,9,0,24,-18,9,-23,-13);
  if(shape==='citadel'){ring(c,0,-3,48,42,0,Math.PI,TAU);line(c,-26,6,-26,-4,-16,-4,-16,3,-6,3,-6,-12,6,-12,6,3,16,3,16,-4,26,-4,26,6);}
  else line(c,0,-7,0,16,-9,4,9,4);
  break;
 case 'curtain':
  for(let i=0;i<4;i++){
   c.beginPath();c.moveTo(-41,12-i*8);
   c.quadraticCurveTo(-15,-35-i*4,4,-12-i*7);
   c.quadraticCurveTo(25,13-i*9,43,-3-i*7);c.stroke();
  }
  break;
 case 'anchor':
  ring(c,0,-24,7,7);line(c,0,-17,0,26);line(c,-16,-10,16,-10);
  c.beginPath();c.moveTo(-28,4);c.quadraticCurveTo(-28,27,0,27);c.quadraticCurveTo(28,27,28,4);c.stroke();
  line(c,-36,13,-28,4,-21,13);line(c,21,13,28,4,36,13);break;
 case 'bond':
  ring(c,-12,0,24,13,-.5);ring(c,12,0,24,13,-.5);star(c,0,0,7);break;
 case 'bloom':
  for(let i=0;i<5;i++){
   const a=i*TAU/5+angle;ring(c,19*Math.cos(a),19*Math.sin(a),15,8,a);
  }
  line(c,-8,0,8,0);line(c,0,-8,0,8);break;
 case 'pack':
 case 'spirit':
  for(let i=0;i<3;i++){
   c.save();c.translate((i-1)*25,Math.abs(i-1)*15);
   if(shape==='spirit'){
    line(c,-13,-7,-14,-26,-4,-18,4,-18,14,-26,13,-7,0,7,-13,-7);
    line(c,-9,-9,-4,-6);line(c,4,-6,9,-9);
   }else{ring(c,0,2,10,7);for(let j=-1;j<=1;j++)ring(c,j*8,-10+Math.abs(j)*3,3,4);}
   c.restore();
  }
  break;
 case 'mirrors':
  for(let i=-1;i<=1;i++){
   c.save();c.translate(i*24,Math.abs(i)*9);ring(c,0,0,14,24,i*.38);
   line(c,-6,-7,0,-13,6,-7,6,5,0,13,-6,5,-6,-7);c.restore();
  }
  break;
 case 'smoke':
  for(let i=0;i<6;i++){const a=i*2.4;ring(c,Math.cos(a)*22,Math.sin(a)*15,13+i*2,10+i,angle+a,0,TAU*.8);}
  line(c,-16,5,-8,-5,14,-5,25,-13,25,3,14,-5,6,6,-16,5);break;
 case 'parrot':
  c.beginPath();c.moveTo(-33,10);c.quadraticCurveTo(-28,-18,-10,-15);
  c.quadraticCurveTo(3,-36,18,-23);c.quadraticCurveTo(29,-20,30,-10);
  c.quadraticCurveTo(21,-15,16,-9);c.quadraticCurveTo(12,16,-10,17);
  c.lineTo(-35,27);c.lineTo(-24,11);c.closePath();c.fill();c.stroke();
  ring(c,14,-21,2,2);ring(c,-9,2,11,7,-.5);break;
 case 'ghostShip':
  line(c,-52,13,53,13,39,30,-30,30,-52,13);line(c,0,-36,0,13);
  line(c,-4,-30,-28,-3,-4,-3,-4,-30);line(c,5,-24,33,1,5,1,5,-24);
  line(c,0,-36,22,-32,0,-26);
  ring(c,17,-7,5,4);break;
 case 'coins':
  for(let i=0;i<3;i++){
   const x=(i-1)*21,y=-4+(i%2)*15;
   ring(c,x,y,10,14,-.4);ring(c,x,y,6,10,-.4);line(c,x,y-5,x,y+5);
  }
  break;
 case 'bowl':
  ring(c,0,-6,30,8);
  c.beginPath();c.moveTo(-30,-6);c.quadraticCurveTo(-25,26,0,26);
  c.quadraticCurveTo(25,26,30,-6);c.stroke();line(c,7,0,1,10,11,16,4,24);break;
 case 'rest':
  ring(c,0,18,40,10);
  c.beginPath();c.arc(-8,-5,17,.2,TAU*.77);c.quadraticCurveTo(-15,4,8,-2);c.stroke();
  star(c,14,-16,6);star(c,27,-26,4);break;
 }
}

function directed(c,shape,length,p,r,detail){
 const head=length*smooth(p),wide=detail?1:.65;
 if(['bolt','chain','stormDragon','goldDragon'].includes(shape)){
  const dragon=shape.endsWith('Dragon'),gold=shape==='goldDragon',steps=detail?(dragon?18:9):6;
  const offset=(i,phase=0)=>Math.sin(i*(dragon ? .9 : 4.7)+p*(dragon?8:15)+phase)*Math.sin(i/steps*Math.PI)*r*(dragon ? .65 : .4);
  c.beginPath();c.moveTo(0,0);
  for(let i=1;i<=steps;i++)c.lineTo(length*i/steps,offset(i));
  c.stroke();
  if(dragon){
   const x=length,y=offset(steps);
   line(c,x-24,y-13,x-9,y-8,x-13,y-20,x+3,y-10,x+16,y-4,x+8,y+8,x-10,y+10,x-20,y+18);
   ring(c,x+1,y-5,2,2);
   if(gold)for(let i=0;i<4;i++)ring(c,length*(.28+i*.18),offset((.28+i*.18)*steps),8+p*12,12+p*11);
  }else if(detail){
   const count=shape==='chain'?4:2;
   for(let i=1;i<=count;i++){const k=Math.round(i*steps/(count+1)),x=length*k/steps,y=offset(k);line(c,x,y,x-5,y+13*(i%2?1:-1),x+10,y+20*(i%2?1:-1));}
  }
  return;
 }
 if(['harpoon','tether','abyss','pickpocket','boarding'].includes(shape)){
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(length*.55,shape==='tether'?r*Math.sin(p*5):0,head,0);c.stroke();
  const size=shape==='abyss'?33:shape==='boarding'?24:16;
  line(c,head-size,-size*.65,head,0,head-size,size*.65);
  if(shape==='pickpocket'||shape==='tether'){
   c.beginPath();c.moveTo(head,0);c.quadraticCurveTo(head+20,10,head+3,18);c.quadraticCurveTo(head-9,21,head-8,11);c.stroke();
  }
  if(shape==='abyss'||shape==='boarding')for(const sign of [-1,1])line(c,head-size*2,sign*size*.88,head-size*.5,sign*size*.5,head,0);
  return;
 }
 if(shape==='hunterDash'||shape==='shadowDash'){
  for(let i=0;i<(detail?4:2);i++){
   const x=Math.max(0,head-i*length*.16);
   ring(c,x,0,17-i*2,22-i*2,-.48,0,TAU*.8);
   line(c,x-19,9,x-34,17-i*3);
  }
  return;
 }
 if(shape==='threads'||shape==='manyHooks'){
  const n=detail?(shape==='threads'?4:6):2;
  for(let i=0;i<n;i++){
   const swing=(i-(n-1)/2)*r*.5;
   c.beginPath();c.moveTo(0,swing*.45);c.bezierCurveTo(length*.32,swing,length*.72,-swing,length,swing*.22);c.quadraticCurveTo(length+18,swing*.22+12,length+1,swing*.22+16);c.stroke();
  }
  return;
 }
 if(shape==='claws'||shape==='staff'||shape==='sickle'){
  const count=shape==='sickle'?1:3;
  for(let i=0;i<count;i++){
   const angle=(i-1)*.47-p*1.1;
   ring(c,length-10,(i-1)*r*.31,22+r*.48*wide,shape==='staff'?12:22,angle,-1.6,1.6);
   if(shape==='staff')line(c,length-27,-28+(i*19),length+17,-7+i*15);
  }
 }
}

const PROJECTILES=new Set(['bolt','chain','stormDragon','goldDragon','harpoon','tether','abyss','pickpocket','boarding','hunterDash','shadowDash','threads','manyHooks','claws','staff','sickle']);

export function drawProfessionSkillFx(r,event,skill,age){
 const {ctx:c,w:W,h:H}=r,shape=PROFESSION_MOTIFS[skill.profession]?.[skill.index];
 if(!shape||age<0||age>=2.5)return;
 const reduced=r.reduced,simple=r.simpleEffect?.(event.ownerId,event.x)||reduced;
 const detail=!simple,ultimate=skill.index===4,scale=Math.min(1.35,Math.max(.65,Math.min(W,H)/610));
 const p=reduced ? .72 : clamp(age/(ultimate ? .94 : .67)),fade=Math.min(1,1.3*(1-age/2.5));
 const x=event.x*W,y=.35*H;
 const targets=event.targets?.length?event.targets:[{x:event.moveX??event.x,y:event.moveX===undefined?.48:.35}];
 c.save();c.lineCap='round';c.lineJoin='round';
 if(detail){
  c.globalAlpha=fade*.42;c.strokeStyle=skill.color;c.lineWidth=2;
  ring(c,x,y,scale*(17+p*25),scale*(8+p*8),0,-.3,TAU-.6);
 }
 let fromX=x,fromY=y;
 for(const [i,target] of targets.entries()){
  const tx=target.x*W,ty=target.y*H,radius=(ultimate?57:36)*scale;
  const progress=reduced?p:clamp(p-i*.065);
  c.save();
  if(PROJECTILES.has(shape)){
   const angle=Math.atan2(ty-fromY,tx-fromX),distance=Math.hypot(ty-fromY,tx-fromX)/scale;
   c.save();c.translate(fromX,fromY);c.rotate(angle);c.scale(scale,scale);
   c.strokeStyle=skill.color;c.globalAlpha=fade*.62;c.lineWidth=ultimate?9:6;
   directed(c,shape,distance,progress,radius/scale,detail);
   c.strokeStyle='#fff6de';c.globalAlpha=fade*.95;c.lineWidth=ultimate?3.4:2.25;
   directed(c,shape,distance,progress,radius/scale,detail);
   c.restore();
  }
  c.translate(tx,ty);c.scale(scale,scale);
  c.globalAlpha=fade*(.34+progress*.6);c.strokeStyle=skill.color;c.fillStyle=skill.color+'3f';c.lineWidth=3.2;
  mark(c,shape,progress);
  c.strokeStyle='#fff6de';c.lineWidth=1.5;
  ring(c,0,0,8+progress*(ultimate?61:40),5+progress*(ultimate?37:25),-.18,.12,TAU-.24);
  if(detail){
   c.strokeStyle=skill.color;c.lineWidth=1.5;c.globalAlpha=fade*.58;
   ring(c,0,0,16+progress*(ultimate?73:51),10+progress*32,.18,.35,TAU-.45);
   for(let j=0;j<(ultimate?13:8);j++){
    const a=j*2.4+skill.index,r=(12+progress*(42+j%4*7))*(ultimate?1.35:1);
    c.fillStyle=j%3===0?'#fff6de':skill.color;
    star(c,Math.cos(a)*r,Math.sin(a)*r*.72,1.6+(j%4)*.75);
   }
  }else{c.fillStyle='#fff6de';star(c,0,0,4);}
  c.restore();
  if(shape==='chain'){fromX=tx;fromY=ty;}
 }
 c.restore();
}

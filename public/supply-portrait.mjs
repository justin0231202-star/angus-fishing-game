import {drawCaptureBall} from './capture-art.mjs';
import {drawNuke} from './nuke-effects.mjs';
import {drawPistol} from './pistol-art.mjs';
import {drawDepthCharge} from './bomb-effects.mjs';

const pictures={
 'red-potion':['./red-potion.svg',75,8,170,192],
 'pet-red-potion':['./pet-red-potion.svg',75,8,170,192],
 'dead-branch':['./dead-branch.svg',45,0,230,210],
 'pet-candy':['./assets/pet-candy.jpeg',55,0,210,210],
 'rebirth-card':['./rebirth-card.svg',85,1,150,208]
};
const inks={
 'fake-news':'#386b78', 'robbery-card':'#6a435e', 'challenge-letter':'#9d4035',
 'pet-sale-card':'#337668', 'profession-change-card':'#525b9c', 'rename-card':'#935d31'
};

function drawCard(c,item){
 c.save();c.translate(160,106);c.rotate(-.07);
 c.fillStyle='#584c36';c.fillRect(-62,-86,124,172);
 c.fillStyle='#fbebc7';c.fillRect(-59,-83,118,166);
 c.strokeStyle=inks[item.id];c.lineWidth=2;c.strokeRect(-54,-78,108,156);
 c.fillStyle=inks[item.id];c.fillRect(-50,-73,100,15);c.fillRect(-50,53,100,19);
 c.strokeStyle='#c1a36f';c.beginPath();c.arc(0,-4,38,0,2*Math.PI);c.stroke();
 c.fillStyle=inks[item.id];c.textAlign='center';c.textBaseline='middle';
 c.font='bold 42px sans-serif';c.fillText(item.icon,0,-3);
 c.fillStyle='#fffae8';c.font='bold 13px sans-serif';c.fillText(item.name,0,63);
 c.restore();
}

function drawGlove(c,sticky){
 c.save();c.translate(160,104);c.rotate(sticky?.28:-.2);c.lineJoin='round';
 c.beginPath();c.moveTo(-24,51);c.quadraticCurveTo(-31,36,-40,23);
 c.bezierCurveTo(-62,-7,-53,-18,-44,-11);c.lineTo(-25,7);c.lineTo(-35,-43);
 c.bezierCurveTo(-39,-61,-25,-64,-21,-47);c.lineTo(-12,-19);c.lineTo(-17,-61);
 c.bezierCurveTo(-18,-79,-3,-80,-2,-62);c.lineTo(4,-22);c.lineTo(9,-58);
 c.bezierCurveTo(12,-74,25,-68,23,-54);c.lineTo(19,-16);c.lineTo(31,-41);
 c.bezierCurveTo(39,-55,49,-46,44,-34);c.lineTo(35,10);c.quadraticCurveTo(31,38,19,48);
 c.lineTo(20,60);c.lineTo(-23,60);c.closePath();
 const color=c.createLinearGradient(-34,-50,36,58);
 color.addColorStop(0,sticky?'#ffc1c9':'#ffebaa');color.addColorStop(.5,sticky?'#fc72a3':'#edb343');color.addColorStop(1,sticky?'#b53072':'#af701e');
 c.fillStyle=color;c.strokeStyle=sticky?'#90325e':'#805c24';c.lineWidth=3;c.fill();c.stroke();
 c.beginPath();c.moveTo(-20,9);c.quadraticCurveTo(-4,6,8,21);c.stroke();
 c.fillStyle=sticky?'#a72966':'#197c7b';c.fillRect(-24,50,45,13);
 if(sticky){c.lineWidth=5;c.beginPath();c.moveTo(0,62);c.bezierCurveTo(-4,91,74,71,78,38);c.stroke();}
 c.restore();
}

export function paintSupplyPortrait(canvas,item){
 const c=canvas.getContext('2d');if(!c||!item)return;
 const picture=pictures[item.id];
 if(picture){
  const [src,...bounds]=picture,image=new Image();
  image.onload=()=>c.drawImage(image,...bounds);
  image.onerror=()=>{c.fillStyle='#28565d';c.font='64px sans-serif';c.textAlign='center';c.fillText(item.icon||item.name,160,130);};
  image.src=src;
 }else if(item.category==='capture')drawCaptureBall(c,160,102,78,item.style,0,.6);
 else if(item.id==='nuke')drawNuke(c,160,105,1.15,.4);
 else if(item.id==='pistol')drawPistol(c,115,90,1.7);
 else if(item.id==='depth-bomb'){c.save();c.translate(160,106);c.rotate(.24);c.scale(3,3);drawDepthCharge(c);c.restore();}
 else if(item.id==='sticky-hand'||item.id==='third-hand')drawGlove(c,item.id==='sticky-hand');
 else if(inks[item.id])drawCard(c,item);
 else{c.fillStyle='#28565d';c.font='bold 70px sans-serif';c.textAlign='center';c.fillText(item.icon||item.name,160,135);}
}

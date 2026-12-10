const cache=new Map();
export function nuclearSprite(mode='standard'){
 if(cache.has(mode))return cache.get(mode);const c=document.createElement('canvas');c.width=400;c.height=260;const x=c.getContext('2d'),glow=mode==='radiation'?'#a9ff3c':mode==='emp'?'#7af4ff':'#ff9e49';
 x.fillStyle='#172e37';x.strokeStyle=glow;x.lineWidth=3;x.beginPath();x.moveTo(38,135);x.lineTo(8,205);x.quadraticCurveTo(115,220,162,160);x.bezierCurveTo(165,96,220,64,271,94);x.lineTo(292,53);x.lineTo(342,61);x.lineTo(375,91);x.lineTo(342,112);x.lineTo(312,104);x.lineTo(300,143);x.lineTo(347,164);x.lineTo(320,181);x.lineTo(277,156);x.lineTo(266,212);x.lineTo(295,231);x.lineTo(245,235);x.lineTo(216,182);x.lineTo(193,223);x.lineTo(150,233);x.lineTo(158,209);x.lineTo(160,158);x.quadraticCurveTo(80,218,38,135);x.closePath();x.fill();x.stroke();
 x.fillStyle=glow;for(let i=0;i<7;i++){const a=105+i*24,b=161-i*12;x.beginPath();x.moveTo(a,b);x.lineTo(a-11,b-35);x.lineTo(a+18,b-5);x.fill();}x.fillStyle='#ff5353';x.fillRect(326,73,13,6);x.fillStyle='#fff4c8';for(let i=0;i<5;i++){x.beginPath();x.moveTo(339+i*6,94);x.lineTo(343+i*6,103);x.lineTo(346+i*6,94);x.fill();}cache.set(mode,c);return c;
}

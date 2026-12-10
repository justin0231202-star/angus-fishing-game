// Code-native artwork matching the supplied black metal, open-slide pistol.
// Local origin is the grip, muzzle points right. Shared by shop and both shot views.
export function drawPistol(c,x,y,scale=1,recoil=0){
 c.save();c.translate(x,y);c.scale(scale,scale);c.lineJoin='round';c.lineCap='round';
 const shape=(points,fill,stroke='#080c12',width=2)=>{c.beginPath();points.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle=stroke;c.lineWidth=width;c.stroke();};
 const steel=c.createLinearGradient(0,-23,0,13);steel.addColorStop(0,'#69717a');steel.addColorStop(.2,'#30353e');steel.addColorStop(.65,'#11151d');steel.addColorStop(1,'#49505a');
 shape([[-31,2],[25,2],[28,18],[15,21],[9,15],[-2,14],[-6,58],[-34,58],[-42,48],[-25,12]],steel);
 // Curved trigger guard and visible trigger.
 c.strokeStyle='#0a0f16';c.lineWidth=6;c.beginPath();c.moveTo(0,8);c.bezierCurveTo(48,6,43,41,8,34);c.lineTo(-2,18);c.stroke();c.strokeStyle='#747d88';c.lineWidth=1.4;c.stroke();
 c.strokeStyle='#949ca5';c.lineWidth=3;c.beginPath();c.moveTo(16,10);c.quadraticCurveTo(10,21,20,25);c.stroke();
 shape([[-30,13],[-9,17],[-13,51],[-32,51],[-36,43]],'#20252c');
 c.save();c.beginPath();c.moveTo(-30,17);c.lineTo(-12,20);c.lineTo(-16,47);c.lineTo(-30,47);c.clip();c.strokeStyle='#4b515b';c.lineWidth=.65;for(let k=-50;k<40;k+=4){c.beginPath();c.moveTo(k,15);c.lineTo(k+35,53);c.moveTo(k+35,15);c.lineTo(k,53);c.stroke();}c.restore();
 c.fillStyle='#777e85';for(const yy of [21,46]){c.beginPath();c.arc(-23,yy,2.4,0,7);c.fill();c.fillStyle='#15191f';c.fillRect(-24.5,yy-.4,3,.8);c.fillStyle='#777e85';}
 // Exposed barrel, slide, sights and rear hammer.
 c.fillStyle='#6e7780';c.fillRect(-28,-23,119,7);c.fillStyle='#242b34';c.fillRect(-23,-20,117,8);
 c.save();c.translate(-recoil,0);shape([[-39,-19],[-26,-27],[12,-26],[17,-20],[87,-20],[89,-5],[29,1],[-34,0]],steel);
 c.fillStyle='#0c1017';c.fillRect(18,-20,61,5);c.fillStyle='#717983';c.fillRect(23,-20,54,2);
 c.strokeStyle='#89939b';c.lineWidth=1;for(let n=0;n<10;n++){c.beginPath();c.moveTo(-30+n*3,-16);c.lineTo(-34+n*3,-3);c.stroke();}
 shape([[-29,-26],[-29,-31],[-24,-31],[-21,-26]],'#292e36');shape([[78,-21],[80,-27],[85,-27],[86,-21]],'#292e36');
 c.fillStyle='#b84a42';c.beginPath();c.arc(-22,-6,2.2,0,7);c.fill();c.restore();
 shape([[-38,-19],[-45,-23],[-48,-19],[-40,-10]],'#272d35');c.fillStyle='#03070b';c.fillRect(89,-19,5,13);c.strokeStyle='#9299a0';c.lineWidth=1;c.strokeRect(89,-19,5,13);
 c.restore();
}

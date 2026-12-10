export function drawStockBottle(ctx,x,y,size=48){
 ctx.save();ctx.translate(x,y);ctx.rotate(-.22);ctx.scale(size/48,size/48);
 ctx.fillStyle='#80e8d8';ctx.strokeStyle='#164b58';ctx.lineWidth=2;
 ctx.beginPath();ctx.moveTo(-6,-23);ctx.lineTo(6,-23);ctx.lineTo(6,-12);ctx.quadraticCurveTo(17,-8,16,2);ctx.lineTo(16,20);ctx.quadraticCurveTo(0,28,-16,20);ctx.lineTo(-16,2);ctx.quadraticCurveTo(-17,-8,-6,-12);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#bd8453';ctx.fillRect(-7,-28,14,7);ctx.fillStyle='#fff3ce';ctx.fillRect(-10,-5,19,23);ctx.strokeStyle='#946a50';ctx.lineWidth=1;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-6,i*5);ctx.lineTo(6,i*5);ctx.stroke();}ctx.fillStyle='#e75d63';ctx.beginPath();ctx.arc(0,13,3,0,Math.PI*2);ctx.fill();ctx.restore();
}

// Resolution-independent glossy sphere art shared by the shop, inventory and throw animation.
export function drawCaptureBall(ctx,x,y,r,style='basic',rotation=0,glow=0,detail={}){
 ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
 if(glow){ctx.shadowColor={basic:'#ff8d87',great:'#68bbff',ultra:'#ffe47a',master:'#d9a2ff'}[style];ctx.shadowBlur=r*.5*glow;}
 const disc=(cx,cy,size,fill,stroke,width=1)=>{ctx.beginPath();ctx.arc(cx,cy,size,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}};
 const shell=ctx.createLinearGradient(-r,-r,r*.6,r);shell.addColorStop(0,'#ffffff');shell.addColorStop(.5,'#edf4fa');shell.addColorStop(1,'#8a9cab');disc(0,0,r,shell,'#182836',r*.035);ctx.shadowBlur=0;
 ctx.save();ctx.beginPath();ctx.arc(0,0,r*.98,Math.PI,Math.PI*2);ctx.closePath();ctx.clip();
 const top=ctx.createLinearGradient(-r,-r,r,r*.4);
 const colors={basic:detail.cel?['#ef8194','#cf4561','#a22c50']:['#ff8a80','#e52b35','#9d1124'],great:['#75b9ff','#2473d3','#123873'],ultra:['#626674','#1c2632','#090f18'],master:['#d596ff','#8441cc','#3c196f']}[style]||['#ff8a80','#e52b35','#9d1124'];
 colors.forEach((c,i)=>top.addColorStop(i/2,c));ctx.fillStyle=top;ctx.fillRect(-r,-r,r*2,r*2);
 if(style==='great'||style==='ultra'){
  ctx.fillStyle=style==='great'?'#f3525a':'#f7d551';
  for(const side of [-1,1]){ctx.save();ctx.translate(side*r*.57,-r*.5);ctx.rotate(side*.18);ctx.fillRect(-r*.16,-r*.5,r*.32,r*.85);ctx.fillStyle='rgba(255,255,255,.24)';ctx.fillRect(-r*.16,-r*.5,r*.07,r*.85);ctx.restore();ctx.fillStyle=style==='great'?'#f3525a':'#f7d551';}
 }
 if(style==='master'){
  disc(-r*.68,-r*.6,r*.35,'#df5cbb');disc(r*.68,-r*.6,r*.35,'#df5cbb');
  ctx.fillStyle='#fff8ff';ctx.font=`900 ${r*.55}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('M',0,-r*.52);
 }
 ctx.restore();ctx.strokeStyle='#17232f';ctx.lineWidth=r*.13;ctx.beginPath();ctx.moveTo(-r*.96,-r*.045);ctx.quadraticCurveTo(0,r*.17,r*.96,-r*.045);ctx.stroke();
 disc(0,r*.05,r*.275,'#18242f');disc(0,r*.05,r*.205,shell,'#9facb7',r*.025);disc(0,r*.05,r*.135,'#f5fafc','#afbdc9',r*.018);
 if(detail.led>0){
  ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,detail.led));ctx.shadowColor=detail.success?'#a9ffc0':'#ff4964';ctx.shadowBlur=r*.45;
  disc(0,r*.05,r*.21,detail.success?'#9eedb0':'#f64c6a','#ffd7ca',r*.018);disc(0,r*.05,r*.155,detail.success?'#ceffd9':'#ff8988','#ffdbc6',r*.02);ctx.restore();
 }
 const shine=ctx.createRadialGradient(-r*.35,-r*.56,0,-r*.35,-r*.56,r*.58);shine.addColorStop(0,'rgba(255,255,255,.6)');shine.addColorStop(.5,'rgba(255,255,255,.12)');shine.addColorStop(1,'rgba(255,255,255,0)');disc(0,0,r*.97,shine);
 if(detail.cel){ctx.save();ctx.rotate(-.2);ctx.fillStyle='#fff2f0';ctx.globalAlpha=.9;ctx.beginPath();ctx.ellipse(-r*.28,-r*.69,r*.27,r*.10,-.15,0,Math.PI*2);ctx.fill();disc(r*.20,-r*.76,r*.045,'#fff6ef');ctx.restore();}
 ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=r*.025;ctx.beginPath();ctx.arc(0,0,r*.94,Math.PI*1.08,Math.PI*1.65);ctx.stroke();ctx.restore();
}

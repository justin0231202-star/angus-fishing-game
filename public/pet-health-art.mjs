import {drawCachedLabel} from './render-cache.mjs';
export function drawPetHealth(ctx,x,y,hp,maxHp,own=false){
 if(!Number.isFinite(hp)||!Number.isFinite(maxHp)||maxHp<=0)return;
 const max=Math.max(1,Math.ceil(maxHp)),current=Math.max(0,Math.min(max,Math.ceil(hp))),width=86,left=x-width/2;
 ctx.save();ctx.fillStyle='#102328';ctx.fillRect(left-2,y-2,width+4,17);ctx.fillStyle='#344954';ctx.fillRect(left,y,width,13);
 ctx.fillStyle=own?'#5de4de':'#fb6877';ctx.fillRect(left,y,width*Math.max(0,Math.min(1,hp/maxHp)),13);
 ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.strokeStyle='#102328';ctx.lineWidth=3;
 drawCachedLabel(ctx,`${current} / ${max}`,x,y+10,'bold 10px system-ui','#fff','#102328');ctx.restore();
}

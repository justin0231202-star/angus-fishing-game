import {JOURNEY_LOOKS} from './journey-gear.mjs';
export {JOURNEY_COSTUMES,JOURNEY_HAIR,JOURNEY_RODS,JOURNEY_ITEMS} from './journey-gear.mjs';
export const journeySprite=(assets,item)=>assets?.journey?.[item?.id]||null;
export function drawJourneyClothes(ctx,assets,item,x,y,width){const sprite=journeySprite(assets,item);if(!sprite)return;if(item.dragon){
 const h=width*.43,w=h*sprite.width/sprite.height;
 ctx.drawImage(sprite,x-w*.5,y-width*.48,w,h);return;
 }const w=width*.72,h=width*.72;ctx.drawImage(sprite,x-width*.02-w/2,y-width*.73,w,h);}
export function drawJourneyHair(ctx,assets,item,cx,cy,faceWidth,portrait){
 const sprite=portrait||journeySprite(assets,item);if(!sprite)return;const anchor=assets.journeyAnchors?.[item.id]||{x:.5,y:.58,w:.25,h:.35},scale=faceWidth/(sprite.width*anchor.w);
 const w=sprite.width*scale,h=sprite.height*scale;ctx.drawImage(sprite,cx-w*anchor.x,cy-h*anchor.y,w,h);
}
export function drawJourneyRod(ctx,assets,item,handX,handY,tipX,tipY){
 const art=journeySprite(assets,item);if(!art)return;const hx=art.width*.18,hy=art.height*.80,tx=art.width*.97,ty=art.height*.03;
 const dx=tx-hx,dy=ty-hy,scale=Math.hypot(tipX-handX,tipY-handY)/Math.hypot(dx,dy);
 ctx.save();ctx.translate(handX,handY);ctx.rotate(Math.atan2(tipY-handY,tipX-handX)-Math.atan2(dy,dx));ctx.scale(scale,scale);ctx.drawImage(art,-hx,-hy,art.width,art.height);ctx.restore();
}
export function drawJourneyCostume(ctx,item,x,y,width,time=0,assets){drawJourneyClothes(ctx,assets,item,x,y,width);}
export function drawJourneyPortrait(ctx,item,w=320,h=210,assets){
 ctx.clearRect(0,0,w,h);const look=JOURNEY_LOOKS.find(l=>l.slug===item.look)||item.portrait;if(!look)return;
 const bg=ctx.createRadialGradient(w*.5,h*.5,1,w*.5,h*.5,w*.6);bg.addColorStop(0,look.accent+'30');bg.addColorStop(1,'#142e4400');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const sprite=journeySprite(assets,item);if(!sprite){ctx.fillStyle='#65838c';ctx.font='14px sans-serif';ctx.textAlign='center';ctx.fillText('載入造型中…',w/2,h/2);return;}
 const scale=Math.min(w*.91/sprite.width,h*.91/sprite.height),dw=sprite.width*scale,dh=sprite.height*scale;ctx.drawImage(sprite,(w-dw)/2,(h-dh)/2,dw,dh);
}

import {dragonExpression} from './dragon-expressions.mjs';
import {drawTrollFace} from './face-art.mjs';
import {drawJourneyClothes,drawJourneyHair} from './journey-costumes.mjs';
import {shopItem} from './catalog.mjs';
export const hasWardrobe=equipment=>['outfit','hair','face','eyewear'].some(k=>!!shopItem(equipment[k]));
export function drawAvatar(ctx,assets,equipment,x,y,width){
 const outfit=shopItem(equipment.outfit),hair=shopItem(equipment.hair),faceItem=shopItem(equipment.face);
 const body=outfit&&!outfit.journey?assets.wardrobe?.[outfit.art]:assets.wardrobeDefaults?.[0],head=hair&&!hair.journey?assets.wardrobe?.[hair.art]:assets.wardrobeDefaults?.[1],face=faceItem?assets.wardrobe?.[faceItem.art]:assets.wardrobeDefaults?.[2];
 const bx=x-width*.02,by=y-width*.17,bw=width*.40,bh=body?bw*body.height/body.width:width*.45;
 if(outfit?.journey)drawJourneyClothes(ctx,assets,outfit,x,y,width);else if(body)ctx.drawImage(body,bx-bw/2,by-bh,bw,bh);
 const custom=(hair?.art??0)>=12,hw=width*.37,hh=head?hw*head.height/head.width:width*.4,hx=bx-width*.075,hy=by-bh+width*(custom?.05:.025);
 const cx=outfit?.dragon?x-width*.06:outfit?.journey?bx:hx+hw*(custom?.12:.13),cy=outfit?.dragon?y-width*.574:outfit?.journey?y-width*.84:hy-hh*(custom?.31:.30);
 if(hair?.journey){
  ctx.save();ctx.fillStyle='#edc6a0';ctx.strokeStyle='#443d38';ctx.lineWidth=Math.max(.7,width*.009);ctx.beginPath();ctx.ellipse(cx,cy,width*.09,width*.125,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore();
  drawJourneyHair(ctx,assets,hair,cx,cy,width*.18,dragonExpression(assets,hair,faceItem));
 }else if(head){const left=outfit?.journey?cx-hw*(custom?.12:.13)-hw/2:hx-hw/2,top=outfit?.journey?cy-hh*(1-(custom?.31:.30)):hy-hh;ctx.drawImage(head,left,top,hw,hh);}
 const fw=hw*(custom?.44:.53),fh=face?fw*face.height/face.width:width*.12;
 if(!hair?.dragon){
 if(faceItem?.faceStyle)drawTrollFace(ctx,faceItem.faceStyle,cx,cy,fw);
 else if(face)ctx.drawImage(face,cx-fw/2,cy-fh/2,fw,fh);
 else{ctx.save();ctx.strokeStyle='#302b35';ctx.lineWidth=Math.max(.7,width*.008);for(const dx of [-.035,.035]){ctx.beginPath();ctx.moveTo(cx+width*dx-width*.012,cy-width*.02);ctx.lineTo(cx+width*dx+width*.012,cy-width*.02);ctx.stroke();}ctx.beginPath();ctx.moveTo(cx-width*.025,cy+width*.04);ctx.quadraticCurveTo(cx,cy+width*.055,cx+width*.025,cy+width*.04);ctx.stroke();ctx.restore();}
 }
 const scouter=assets.journey?.[equipment.eyewear];
 if(scouter){
  const w=width*.25,h=w*scouter.height/scouter.width;
  ctx.drawImage(scouter,cx-w*.78,cy-h*.60,w,h);
 }
}

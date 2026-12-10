import {drawAvatar,hasWardrobe} from './wardrobe.mjs';
export function boatArt(assets,item,pose=0,empty=false){
 return item?.premium?(empty?assets.premiumHulls[item.id]:assets.premium[item.id]):item?(empty?assets.emptyShopBoats[item.art]:assets.shopBoats[item.art]):(empty?assets.emptyBoats[pose]:assets.boat[pose]);
}
export function drawPremiumBoat(ctx,assets,item,equipment,width){
 const height=width*2/3,offset=width*.045;
 if(!hasWardrobe(equipment)){ctx.drawImage(assets.premium[item.id],-width/2,-height+offset,width,height);return;}
 const hull=assets.premiumHulls[item.id];
 ctx.drawImage(hull,-width/2,-height+offset,width,height);
 drawAvatar(ctx,assets,equipment,0,width*.02,width*.72);
 // The front gunwale occludes the character's lower body, keeping clothes in
 // the boat rather than painting them across its pearl / crystal ornament.
 ctx.save();ctx.beginPath();ctx.rect(-width/2,-width*.18,width,width*.23);ctx.clip();
 ctx.drawImage(hull,-width/2,-height+offset,width,height);ctx.restore();
}
export function drawPremiumRod(ctx,art,handX,handY,tipX,tipY){
 const dx=216,dy=-100,scale=Math.hypot(tipX-handX,tipY-handY)/Math.hypot(dx,dy);
 ctx.save();ctx.translate(handX,handY);ctx.rotate(Math.atan2(tipY-handY,tipX-handX)-Math.atan2(dy,dx));ctx.scale(scale,scale);ctx.drawImage(art,-82,-175,360,240);ctx.restore();
}
export function drawPremiumHook(ctx,assets,item,x,y,scale){
 const [ax,ay]=[[171,27],[174,23],[184,25]][item.tier-1],s=scale*(.13+item.tier*.018);
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.drawImage(assets.premium[item.id],-ax,-ay,360,240);ctx.restore();
}

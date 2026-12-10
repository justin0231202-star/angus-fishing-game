import {PET_SPRITES} from './pet-sprite-data.mjs';
import {captureKey} from './capture-rules.mjs';
const caches=new WeakMap();
function cache(assets){let c=caches.get(assets);if(!c){c=new Map();caches.set(assets,c);}return c;}
export function petSprite(assets,target,stage){
 if(!assets||stage<1)return null;
 const item=PET_SPRITES[captureKey(target)],rect=item?.rects?.[stage-1];if(!rect)return null;
 const states=cache(assets);let state=states.get(item.file);
 if(!state&&typeof Image!=='undefined'){
  const image=new Image();state={image,ready:false};states.set(item.file,state);
  image.onload=()=>{state.ready=true;assets.petArtVersion=(assets.petArtVersion||0)+1;window.dispatchEvent(new Event('pet-art-ready'));};
  image.onerror=()=>{state.failed=true;};image.src='./assets/pets/'+item.file;
 }
 return state?.ready?{image:state.image,rect,flip:!!item.flip?.[stage-1]}:null;
}
export function drawEvolvedPet(ctx,assets,target,x,y,size,stage,time,dir,reduced){
 const sprite=petSprite(assets,target,stage);if(!sprite)return false;
 const [sx,sy,sw,sh]=sprite.rect,scale=Math.min(size/sw,size*.8/sh);
 ctx.save();ctx.translate(x,y);ctx.scale((dir===1?-1:1)*(sprite.flip?-1:1),1);ctx.rotate(reduced?0:Math.sin(time*1.7)*.035);
 ctx.drawImage(sprite.image,sx,sy,sw,sh,-sw*scale/2,-sh*scale/2,sw*scale,sh*scale);ctx.restore();return true;
}
export function petArtPending(assets,target,stage){
 if(!assets||stage<1||typeof Image==='undefined')return false;
 const item=PET_SPRITES[captureKey(target)];if(!item)return false;
 petSprite(assets,target,stage);const state=cache(assets).get(item.file);
 return !!state&&!state.ready&&!state.failed;
}

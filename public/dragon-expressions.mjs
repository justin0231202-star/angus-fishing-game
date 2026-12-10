import {drawTrollFace} from './face-art.mjs';

// Eye line positions in each trimmed, neutral three-quarter portrait.
const placements = {
 'majin-vegeta':[0,.79,.72,.38], 'future-trunks':[1,.77,.69,.39],
 'goku-black':[2,.78,.68,.37], roshi:[3,.74,.34,.48],
 'goku-spikes':[4,.66,.73,.32], 'white-turban':[5,.73,.70,.41],
};
const caches = new WeakMap();
function layer(base) {
 const c=document.createElement('canvas');c.width=base.width;c.height=base.height;return c;
}
function skinMask(base) {
 const c=layer(base),ctx=c.getContext('2d');ctx.drawImage(base,0,0);
 const data=ctx.getImageData(0,0,c.width,c.height);
 for(let i=0;i<data.data.length;i+=4){
   const [r,g,b]=data.data.subarray(i,i+3);
   // Only the peach skin receives ink. Preserve glasses, beard, bangs and tattoo.
   if(r<180 || g<120 || r-g<15 || g-b<8)data.data[i+3]=0;
 }
 ctx.putImageData(data,0,0);return c;
}
export function dragonExpression(assets,hair,face) {
 if(!hair?.dragon || !face)return null;
 const [index,x,y,width]=placements[hair.look],base=assets.dragonBases?.[index];
 if(!base)return null;
 let cache=caches.get(base);
 if(!cache){cache={mask:skinMask(base),faces:new Map()};caches.set(base,cache);}
 if(cache.faces.has(face.id))return cache.faces.get(face.id);
 const ink=layer(base),ctx=ink.getContext('2d'),w=base.width*width;
 ctx.translate(x*base.width,y*base.height);ctx.rotate(-.09);
 if(face.faceStyle)drawTrollFace(ctx,face.faceStyle,0,0,w);
 else {
   const sprite=assets.wardrobe[face.art],h=w*sprite.height/sprite.width;
   ctx.drawImage(sprite,-w/2,-h*.42,w,h);
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='destination-in';ctx.drawImage(cache.mask,0,0);
 ctx.globalCompositeOperation='destination-over';ctx.drawImage(base,0,0);
 cache.faces.set(face.id,ink);return ink;
}

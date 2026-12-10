const caches=new WeakMap();
// Fusion art is loaded only when displayed and rasterized once to a small
// texture. It adds no network or decoding cost to an ordinary fishing session.
export function fusionSprite(assets,species,index){
 if(assets.fish?.[index])return assets.fish[index];
 if(typeof Image==='undefined'||typeof document==='undefined')return null;
 let cache=caches.get(assets);if(!cache){cache=new Map();caches.set(assets,cache);}
 if(cache.has(index))return null;
 const image=new Image();cache.set(index,true);
 image.onload=()=>{const c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(image,0,0,512,512);assets.fish??=[];assets.fish[index]=c;assets.petArtVersion=(assets.petArtVersion||0)+1;window.dispatchEvent(new Event('pet-art-ready'));};
 image.onerror=()=>{cache.delete(index);};image.src='./assets/fusion/'+species.id+'.png';return null;
}

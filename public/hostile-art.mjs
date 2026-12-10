import {SPECIES} from './engine.mjs';
const caches=new WeakMap();
export function hostileArt(assets,index){
 if(typeof Image==='undefined')return null;
 let cache=caches.get(assets);if(!cache){cache=new Map();caches.set(assets,cache);}let state=cache.get(index);
 if(!state){const image=new Image();state={image,ready:false};cache.set(index,state);image.onload=()=>{state.ready=true;window.dispatchEvent(new Event('player-health-change'));};image.src='./assets/hostiles/'+SPECIES[index].id+'.webp';}
 return state.ready?state.image:null;
}

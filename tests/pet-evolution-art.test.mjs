import test from 'node:test';
import assert from 'node:assert/strict';
import {evolutionVisual,paintPetEvolution,EVOLUTION_INTRO} from '../public/pet-evolution-art.mjs';
const before={id:'pet',key:'fish:clownfish',name:'小丑魚',target:{kind:'fish',index:0},stage:0},after={...before,stage:1};
test('evolution starts with the requested line and never reveals a future form without the server result',()=>{
 assert.equal(evolutionVisual(0,{before}).label,'咦! 該不會進化了吧?');assert.equal(EVOLUTION_INTRO,'咦! 該不會進化了吧?');
 for(const reduced of [false,true])for(const elapsed of [0,1,3,8,60,100000])for(const state of [{before},{before,after},{before,confirmed:true}]){const v=evolutionVisual(elapsed,state,reduced);assert.equal(v.showNew,false);assert.equal(v.done,false);assert.notEqual(v.phase,'reveal');}
});
test('confirmed evolution alternates silhouettes then reveals the saved stage, with late confirmations getting their full animation',()=>{
 const normal={before,after,confirmed:true};assert.equal(evolutionVisual(2.5,normal).phase,'transform');assert.equal(evolutionVisual(6,normal).phase,'reveal');assert.equal(evolutionVisual(7.99,normal).done,false);assert.equal(evolutionVisual(8,normal).done,true);
 const late={...normal,confirmedAt:60};assert.equal(evolutionVisual(60,late).phase,'transform');assert.equal(evolutionVisual(65.99,late).done,false);assert.equal(evolutionVisual(66,late).done,true);
 assert.equal(evolutionVisual(4,normal,true).done,true);assert.equal(evolutionVisual(2,normal,true).silhouette,false);
 const error=evolutionVisual(9,{before,after,confirmed:true,error:'尚待確認',errorAt:9});assert.equal(error.showNew,false);assert.equal(error.done,false);assert.equal(evolutionVisual(10,{before,error:'稍後重試',errorAt:9}).done,true);
});
function context(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),measureText:s=>({width:s.length*23})},{get(o,k){return k in o?o[k]:(...args)=>{for(const value of args)if(typeof value==='number')assert(Number.isFinite(value),String(k));};}});}
test('cinematic artwork remains finite at mobile/desktop sizes, long waits, every phase and reduced motion',()=>{
 const assets={fish:[{width:100,height:60}]};for(const size of [[960,600],[600,780],[360,500]])for(const reduced of [false,true])for(const time of [0,.5,1.3,2,2.4,3.9,5.9,6,7.5,8,60,10000])for(const confirmed of [false,true])paintPetEvolution(context(),...size,time,{before,after,confirmed},assets,reduced);
});

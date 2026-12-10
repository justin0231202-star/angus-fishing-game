import test from 'node:test';import assert from 'node:assert/strict';import {initPetEvolution} from '../public/pet-evolution.mjs';
const wait=()=>new Promise(r=>setImmediate(r));
test('uncertain and confirmed evolution scenes survive reload without creating a second transaction or exposing an unconfirmed form',async t=>{
 const original=Object.fromEntries(['document','localStorage','matchMedia','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]));t.after(()=>Object.assign(globalThis,original));
 const storage=new Map(),nodes=new Map(),frames=new Map();let nextFrame=1,sent=[],opened=[];
 const context=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:text=>({width:text.length*15})},{get:(o,k)=>k in o?o[k]:(()=>{})});
 const node=()=>({open:false,hidden:true,width:960,height:600,clientWidth:960,events:{},addEventListener(k,f){this.events[k]=f;},getContext:()=>context,close(){this.open=false;}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 globalThis.document={hidden:false,getElementById:get,createElement:node};globalThis.matchMedia=()=>({matches:false});globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};globalThis.requestAnimationFrame=fn=>{frames.set(nextFrame,fn);return nextFrame++;};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 const opts={owner:()=> 'player',enabled:()=>true,assets:()=>({fish:[{width:100,height:50}]}),open:id=>{opened.push(id);get(id).open=true;},retry:p=>sent.push(structuredClone(p))};
 const before={id:'pet',name:'小丑魚',key:'fish:clownfish',target:{kind:'fish',index:0},stage:0},after={...before,stage:1},payload={action:'evolve',id:'fixed-transaction',petId:'pet',stage:1,materialIds:['food']};
 let scene=initPetEvolution(opts);scene.begin(before,payload);scene.wait('連線逾時');assert(scene.active);assert.equal(JSON.parse(storage.values().next().value).scene.confirmed,false);
 scene=initPetEvolution(opts);const restored=scene.restore('player');assert.deepEqual(restored.payload,payload);assert.equal(restored.confirmed,false);scene.tick();get('petEvolutionRetry').onclick();assert.deepEqual(sent,[payload]);assert.equal(scene.before.stage,0);
 scene.confirm(after);assert.equal(JSON.parse(storage.values().next().value).scene.after.stage,1);
 scene=initPetEvolution(opts);assert.equal(scene.restore('player').confirmed,true);assert.equal(sent.length,1);scene.tick();get('petEvolutionContinue').onclick();assert.equal(storage.size,0);assert.equal(scene.active,false);
 assert.equal(scene.restore('other-player'),null);assert(opened.includes('petEvolutionDialog'));await wait();
});

test('confirmed evolution waits for its atlas before revealing and finishing the animation',t=>{
 const keys=['document','localStorage','matchMedia','requestAnimationFrame','cancelAnimationFrame','Image','window'],original=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));t.after(()=>Object.assign(globalThis,original));
 const nodes=new Map(),frames=new Map(),images=[];let next=1,time=0;
 const context=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:text=>({width:text.length*15})},{get:(o,k)=>k in o?o[k]:(()=>{})});
 const node=()=>({open:false,hidden:true,width:960,height:600,clientWidth:960,addEventListener(){},getContext:()=>context,close(){this.open=false;}}),get=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 globalThis.document={hidden:false,getElementById:get,createElement:node};globalThis.matchMedia=()=>({matches:false});globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};globalThis.requestAnimationFrame=fn=>{frames.set(next,fn);return next++;};globalThis.cancelAnimationFrame=id=>frames.delete(id);globalThis.window={dispatchEvent(){}};globalThis.Image=class{set src(value){images.push(this);}};
 const assets={fish:[{width:100,height:50}]},options={owner:()=> 'player',enabled:()=>true,assets:()=>assets,open:id=>get(id).open=true};
 const scene=initPetEvolution(options),before={name:'小丑魚',key:'fish:clownfish',target:{kind:'fish',index:0},stage:0};scene.begin(before,{id:'only-request',action:'evolve'});scene.confirm({...before,stage:1});
 function advance(seconds){for(let i=0;i<seconds*30;i++){time+=1000/30;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(fn=>fn(time));}}
 advance(12);assert.equal(images.length,1);assert.equal(get('petEvolutionContinue').hidden,true);assert.equal(get('petEvolutionStatus').textContent,'神秘的力量正在聚集…');
 images[0].onload();advance(8);assert.equal(get('petEvolutionContinue').hidden,false);assert.match(get('petEvolutionStatus').textContent,/恭喜/);
});

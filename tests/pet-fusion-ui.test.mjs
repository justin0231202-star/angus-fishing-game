import test from 'node:test';
import assert from 'node:assert/strict';
import {initPets} from '../public/pets-ui.mjs';
import {initPetFusion} from '../public/pet-fusion-ui.mjs';
import {SPECIES} from '../public/engine.mjs';
import {publicPet,petRequiredXp} from '../public/pet-rules.mjs';
import {fusionSprite} from '../public/fusion-art.mjs';
const flush=()=>new Promise(r=>setImmediate(r));
function dom(t){
 const keys=['document','localStorage','matchMedia','confirm','requestAnimationFrame','cancelAnimationFrame','Image','window'],old=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));t.after(()=>Object.assign(globalThis,old));
 const storage=new Map(),nodes=new Map(),draws=[];const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),drawImage:(...args)=>draws.push(args)},{get:(o,k)=>o[k]||(()=>{})});
 const element=(tag='div')=>({tag,children:[],value:'',open:false,width:800,height:440,attributes:{},classList:{add(){}},append(...v){this.children.push(...v);},replaceChildren(...v){this.children=v;},get firstChild(){return this.children[0];},setAttribute(k,v){this.attributes[k]=v;},getContext:()=>ctx,scrollIntoView(){},addEventListener(){},close(){this.open=false;}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 globalThis.document={getElementById:get,createElement:element,hidden:false};globalThis.matchMedia=()=>({matches:true});globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};globalThis.confirm=()=>true;globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};globalThis.Image=undefined;
 const assets={fish:SPECIES.map(()=>({width:100,height:80}))};
 return {get,storage,assets,element,draws,options:{enabled:()=>true,assets:()=>assets,open:id=>get(id).open=true,notice(){}}};
}
const all=n=>[n,...n.children.flatMap(all)];
const pets=()=>[{id:'a',target:{kind:'fish',index:0}},{id:'b',target:{kind:'fish',index:12}}].map(p=>publicPet({...p,xp:petRequiredXp(20),stage:0,loyalty:50}));
test('fusion tab selects exact individuals, requires confirmation and retries persisted payload after response loss',async t=>{
 const d=dom(t),materials=pets();let sent=[],fail=true;
 const cloud={player:{id:'owner',name:'Angus'},request:async()=>({pets:materials}),mutate:async(route,payload)=>{sent.push(structuredClone(payload));if(fail)throw new Error('network lost');return {pets:[],event:{fused:true,success:false,parents:materials,name:'珊瑚甲魚',level:20}};}};
 const engine={pets:[],boat:{x:.5},realm:'sunny'},room={poll(){}};let ui=initPets(cloud,engine,room,d.options);ui.open();await flush();d.get('petsFusion').onclick();
 assert.equal(d.get('petsRoster').hidden,true);assert.equal(d.get('petFusionWorkshop').hidden,false);
 let els=all(d.get('petFusionWorkshop')),pickers=els.filter(n=>n.tag==='select');assert.equal(pickers[0].children.length,11);pickers[1].value='a';pickers[1].onchange();pickers[2].value='b';pickers[2].onchange();
 const button=els.find(n=>n.textContent==='確認材料並合成');assert.equal(button.disabled,false);globalThis.confirm=()=>false;button.onclick();assert.equal(sent.length,0);
 globalThis.confirm=()=>true;button.onclick();await flush();assert.equal(sent.length,1);assert.deepEqual(sent[0].materialIds,['a','b']);assert.equal(sent[0].action,'fuse');assert(d.storage.has('angus-pet-action:owner'));
 // Reload the UI: retry uses the saved ID and materials, never a new roll.
 fail=false;ui=initPets(cloud,engine,room,d.options);ui.open();await flush();d.get('petsRefresh').onclick();await flush();assert.equal(sent.length,2);assert.deepEqual(sent[1],sent[0]);assert(!d.storage.has('angus-pet-action:owner'));assert.equal(d.get('petFusionScene').open,true);assert.match(d.get('petFusionStatus').textContent,/合成失敗/);
});
test('fusion preview excludes dead and low-level pets and animation stops drawing after completion',t=>{
 const d=dom(t),fusion=initPetFusion(d.options),root=d.element(),materials=pets();materials[0].dead=true;materials[1].level=19;
 fusion.paint(root,{pets:materials,equipped:null,busy:false,pending:null,art:()=>d.element('canvas'),send(){throw Error('invalid');}});const els=all(root);assert.equal(els.find(n=>n.textContent==='確認材料並合成').disabled,true);assert.equal(els.filter(n=>n.tag==='select')[1].children.length,1);
 const target={kind:'fish',index:SPECIES.findIndex(s=>s.id==='fusion-coral-shell')};fusion.play({success:true,name:'珊瑚甲魚',level:20,target,parents:pets()});assert.match(d.get('petFusionStatus').textContent,/合成成功/);assert.equal(d.get('petFusionDone').hidden,false);const count=d.draws.length;fusion.tick();assert.equal(d.draws.length,count);d.get('petFusionDone').onclick();assert.equal(d.get('petFusionScene').open,false);
});
test('fusion textures load once on demand at bounded resolution and invalidate zombie/preview caches',t=>{
 const d=dom(t),images=[],events=[];globalThis.Image=class{set src(v){this.path=v;images.push(this);}};globalThis.window={dispatchEvent:e=>events.push(e.type)};
 const assets={fish:[]},index=SPECIES.findIndex(s=>s.id==='fusion-coral-shell'),species=SPECIES[index];assert.equal(fusionSprite(assets,species,index),null);assert.equal(fusionSprite(assets,species,index),null);assert.equal(images.length,1);assert.match(images[0].path,/fusion-coral-shell.png$/);images[0].onload();
 assert.equal(fusionSprite(assets,species,index).width,512);assert.equal(images.length,1);assert.equal(assets.petArtVersion,1);assert.deepEqual(events,['pet-art-ready']);
});

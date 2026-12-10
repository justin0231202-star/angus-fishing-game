import test from 'node:test';
import assert from 'node:assert/strict';
import {initPets} from '../public/pets-ui.mjs';
import {PET_STAGES,petProgress,petRequiredXp} from '../public/pet-rules.mjs';
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function element(tag='div'){return {tag,children:[],value:'',open:false,attributes:{},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},setAttribute(k,v){this.attributes[k]=v;},getContext:()=>ctx,scrollIntoView(){},addEventListener(){},close(){this.open=false;}};}
const descendants=e=>[e,...e.children.flatMap(descendants)];
test('every evolution threshold hides all future artwork in both personal collection and species catalog',async t=>{
 const originals={document:globalThis.document,matchMedia:globalThis.matchMedia,localStorage:globalThis.localStorage,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};t.after(()=>Object.assign(globalThis,originals));
 for(const isGm of [false,true])for(const level of [1,19,20,49,50,99,100]){
  const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};globalThis.document={getElementById:get,createElement:element};globalThis.matchMedia=()=>({matches:true});globalThis.localStorage={getItem:()=>null};
  const pet={id:'own-pet',key:'fish:clownfish',target:{kind:'fish',index:0},name:'小丑魚',...petProgress(petRequiredXp(level),level>=100?3:level>=50?2:level>=20?1:0)};
  const cloud={player:{id:'owner',name:'Angus',isGm},request:async()=>({pets:[pet],equipped:null})};
  const ui=initPets(cloud,{pets:[],boat:{x:.5},realm:'sunny'},{},{enabled:()=>true,assets:()=>({fish:[{width:100,height:80}]}),open:id=>{get(id).open=true;}});
  ui.open();await new Promise(resolve=>setImmediate(resolve));
  function verify(){const cards=get('petDetail').children.find(n=>n.className==='pet-evolutions').children;
   assert.equal(cards.length,4);for(let i=0;i<4;i++){const all=descendants(cards[i]),unlocked=isGm||i<=pet.stage;assert.equal(all.filter(n=>n.tag==='canvas').length,unlocked?1:0,`Lv${level} stage ${i}`);if(!unlocked){assert(!all.some(n=>n.textContent===PET_STAGES[i].title));assert(all.some(n=>n.textContent==='🔒'));}}}
  get('petsRoster').children[0].onclick();verify();get('petsAll').onclick();get('petsRoster').children[0].onclick();verify();
  // An unowned species never inherits another species' evolution unlock.
  get('petsRoster').children[1].onclick();const cards=get('petDetail').children.find(n=>n.className==='pet-evolutions').children;assert.equal(cards.flatMap(descendants).filter(n=>n.tag==='canvas').length,isGm?4:1);
 }
});

test('evolution UI requires a material review and explicit confirmation before sending the exact chosen individuals',async t=>{
 const originals={document:globalThis.document,matchMedia:globalThis.matchMedia,localStorage:globalThis.localStorage,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};t.after(()=>Object.assign(globalThis,originals));
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},values=new Map();
 globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};globalThis.document={getElementById:get,createElement:element};globalThis.matchMedia=()=>({matches:true});globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const target={kind:'fish',index:0},main={id:'main',key:'fish:clownfish',target,name:'小丑魚',...petProgress(petRequiredXp(20))},material={...main,id:'food',...petProgress(0)};let sent=[];
 const cloud={player:{id:'owner',name:'Angus'},request:async()=>({pets:[main,material],equipped:null}),mutate:async(route,payload)=>{sent.push({route,payload});return {pets:[{...main,stage:1}],equipped:null,event:{evolved:true,stage:1}};}};
 const ui=initPets(cloud,{pets:[],boat:{x:.5},realm:'sunny'},{},{enabled:()=>true,assets:()=>({fish:[{width:100,height:80}]}),open:id=>{get(id).open=true;},notice(){}});
 ui.open();await new Promise(r=>setImmediate(r));get('petsRoster').children[0].onclick();let detail=descendants(get('petDetail'));const prepare=detail.find(e=>e.textContent==='選擇養分並進化');assert.equal(prepare.disabled,false);prepare.onclick();assert.equal(sent.length,0);
 detail=descendants(get('petDetail'));assert(detail.some(e=>e.textContent?.includes('從水族箱移除')));const confirm=detail.find(e=>e.textContent==='確認消耗 1 隻並進化');assert.equal(confirm.disabled,false);confirm.onclick();await new Promise(r=>setImmediate(r));assert.equal(sent.length,1);assert.equal(sent[0].route,'pets');assert.equal(sent[0].payload.action,'evolve');assert.deepEqual(sent[0].payload.materialIds,['food']);assert.equal(sent[0].payload.stage,1);assert.equal(get('petsRoster').children.length,1);
});

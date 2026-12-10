import test from 'node:test';
import assert from 'node:assert/strict';
import {initNukeWeapon} from '../public/nuke-weapon.mjs';
import {quantityPicker} from '../public/quantity-picker.mjs';
import {drawNukeCinematic,drawNuke} from '../public/nuke-effects.mjs';
const image={width:100,height:140};const assets={wardrobeDefaults:[image,image,image],wardrobe:Array(15).fill(image)};
function context(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{if(k==='ellipse')assert(args.length>=7);for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k));};}});}
function dom(){const nodes=new Map();const element=()=>({value:'',children:[],events:{},disabled:false,setAttribute(){},append(...children){this.children.push(...children);},addEventListener(k,fn){this.events[k]=fn;},emit(k){return this.events[k]?.();},close(){this.open=false;}});return {get(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},document:{createElement:element}};}
test('quantity selector supports +, -, direct entry and clamps to safe batch limits',()=>{
 const {document}=dom(),values=[];const group=quantityPicker({name:'核彈',document,onChange:n=>values.push(n)}),[minus,input,plus]=group.children;
 assert.equal(input.value,'1');assert(minus.disabled);plus.emit('click');plus.emit('click');assert.equal(input.value,'3');minus.emit('click');assert.equal(input.value,'2');input.value='5000';input.emit('change');assert.equal(input.value,'999');assert(plus.disabled);input.value='-10';input.emit('change');assert.equal(input.value,'1');assert.equal(values.at(-1),1);
});
test('nuke animation uses finite bounded geometry at launch, waiting, impact and incoming views',()=>{
 for(const incoming of [false,true])for(const reduced of [false,true])for(const pending of [false,true])for(const t of [0,.5,1.45,1.8,2.5,3.2,4.2,5.8,60])drawNukeCinematic(context(),assets,t,{incoming,pending,name:'釣友',equipment:{outfit:'outfit-lab'},targetEquipment:{hair:'hair-silver'}},reduced);
 drawNuke(context(),160,100,1.15,.4);
});
test('launch UI starts animation immediately, preserves the same missile on timeout/reload, and blocks double firing',async()=>{
 const original=globalThis.localStorage,values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let fail=true,resolve,sends=0,plays=0,skips=0,announcements=0,cinematicResult;const requests=[];
 const cloud={player:{id:'actor',name:'釣友',nukes:2},mutate:async(route,payload)=>{sends++;requests.push(payload);if(fail)throw new Error('timeout');return new Promise(r=>resolve=r);}};
 const options={enabled:()=>true,open(){},equipment:()=>({}),notice(){},broadcast(){announcements++;},cinematics:{play(kind,data){assert.equal(kind,'nuke');assert(data.pending);plays++;return {skip(){skips++;},resolve(result){cinematicResult=result;}};}}};
 try{
  let {get}=dom(),weapon=initNukeWeapon(cloud,{...options,get});weapon.paint();await get('nukeConfirm').emit('click');assert.equal(sends,1);assert.equal(plays,1);assert.equal(skips,1);assert(weapon.pending);assert.match(get('nukeStatus').textContent,/重試/);
  ({get}=dom());weapon=initNukeWeapon(cloud,{...options,get});weapon.paint();assert.match(get('nukeConfirm').textContent,/同一枚/);
  fail=false;const firing=get('nukeConfirm').emit('click');get('nukeConfirm').emit('click');assert.equal(sends,2);assert.equal(plays,2);assert.deepEqual(requests[0],requests[1]);resolve({nuke:{victimCount:12,id:requests[1].id}});await firing;assert.equal(cinematicResult.victimCount,12);assert.equal(announcements,1);assert.equal(values.size,0);assert.equal(weapon.pending,null);assert.equal(weapon.busy,false);
 }finally{globalThis.localStorage=original;}
});

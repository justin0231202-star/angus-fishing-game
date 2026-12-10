import test from 'node:test';
import assert from 'node:assert/strict';
import {initGmGifts} from '../public/gm-gifts.mjs';
const settle=()=>new Promise(r=>setImmediate(r));
function fixture(){const nodes=new Map();const element=()=>({children:[],events:{},value:'',textContent:'',disabled:false,focus(){},append(n){this.children.push(n);},replaceChildren(){this.children=[];},addEventListener(k,f){this.events[k]=f;},emit(k,extra={}){return this.events[k]({preventDefault(){},...extra});}});const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};return {get,document:{createElement:element}};}
test('GM gifting retains exact target/amount on timeout and reload; retry cannot double-send',async()=>{
 const oldDocument=globalThis.document,oldStorage=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let fail=true,sends=0,resolve;const requests=[],entries=[{id:'recipient-a',name:'同名',score:0},{id:'recipient-b',name:'同名',score:0}];
 const cloud={player:{id:'gm',isGm:true},request:async()=>({entries,hasMore:false}),mutate:async(route,payload)=>{sends++;requests.push(payload);if(fail)throw new Error('timeout');return new Promise(r=>resolve=r);}};
 try{
  let {get,document}=fixture();globalThis.document=document;let busy=false;
  const options={enabled:()=>!busy,setBusy:v=>busy=v};let gifts=initGmGifts(cloud,{...options,get});gifts.open();await settle();
  get('gmGiftTarget').value='recipient-b';get('gmGiftAmount').value='50000';await get('gmGiftForm').emit('submit');assert.equal(sends,1);assert(get('gmGiftTarget').disabled);assert.match(get('gmGiftStatus').textContent,/重試/);
  ({get,document}=fixture());globalThis.document=document;gifts=initGmGifts(cloud,{...options,get});gifts.open();await settle();assert.equal(get('gmGiftTarget').value,'recipient-b');assert.equal(get('gmGiftAmount').value,'50000');
  fail=false;const pending=get('gmGiftForm').emit('submit');get('gmGiftForm').emit('submit');assert.equal(sends,2);assert.deepEqual(requests[0],requests[1]);
  resolve({gift:{targetId:'recipient-b',targetName:'同名',amount:50000}});await pending;assert.equal(values.size,0);assert.equal(busy,false);assert.match(get('gmGiftStatus').textContent,/50,000/);assert(!get('gmGiftTarget').disabled);
 }finally{globalThis.document=oldDocument;globalThis.localStorage=oldStorage;}
});

test('GM reclamation requires confirmation, cancels without sending, and retries the same deduction after reload',async()=>{
 const oldDocument=globalThis.document,oldStorage=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let sends=0,resolve,busy=false;const requests=[],entries=[{id:'recipient-a',name:'同名',score:10000},{id:'recipient-b',name:'同名',score:10000}];
 const cloud={player:{id:'gm',isGm:true},request:async()=>({entries,hasMore:false}),mutate:async(route,payload)=>{requests.push(payload);sends++;if(sends===1)throw new Error('timeout');return new Promise(r=>resolve=r);}};
 const reclaim={submitter:{id:'gmReclaimSubmit'}};
 try{
  let {get,document}=fixture();globalThis.document=document;const options={enabled:()=>!busy,setBusy:v=>busy=v};let manager=initGmGifts(cloud,{...options,get});manager.open();await settle();
  get('gmGiftTarget').value='recipient-b';get('gmGiftAmount').value='3000';await get('gmGiftForm').emit('submit',reclaim);
  assert.equal(sends,0);assert.equal(get('gmReclaimConfirm').hidden,false);assert.match(get('gmReclaimTarget').textContent,/recipien/);assert.match(get('gmReclaimBalance').textContent,/7,000/);assert(get('gmGiftTarget').disabled);
  get('gmReclaimCancel').emit('click');assert.equal(sends,0);assert.equal(get('gmReclaimConfirm').hidden,true);assert(!get('gmGiftTarget').disabled);assert.equal(values.size,0);
  await get('gmGiftForm').emit('submit',reclaim);await get('gmReclaimConfirmButton').emit('click');assert.equal(sends,1);assert(get('gmGiftSubmit').disabled);assert.match(get('gmGiftStatus').textContent,/不會重複扣除/);
  ({get,document}=fixture());globalThis.document=document;manager=initGmGifts(cloud,{...options,get});manager.open();await settle();assert.equal(get('gmGiftTarget').value,'recipient-b');assert.equal(get('gmGiftAmount').value,'3000');
  const retry=get('gmGiftForm').emit('submit',reclaim);get('gmGiftForm').emit('submit',reclaim);assert.equal(sends,2);assert.deepEqual(requests[0],requests[1]);assert.equal(requests[1].action,'reclaim');
  resolve({reclaim:{targetId:'recipient-b',targetName:'同名',amount:3000},balance:7000});await retry;
  assert.equal(values.size,0);assert.equal(busy,false);assert(!get('gmGiftTarget').disabled);assert.match(get('gmGiftStatus').textContent,/已收回.*3,000.*7,000/);assert.equal(entries[1].score,7000);
 }finally{globalThis.document=oldDocument;globalThis.localStorage=oldStorage;}
});

test('GM confirmation is discarded when closed, and a changed server balance cannot cause a silent partial deduction',async()=>{
 const oldDocument=globalThis.document,oldStorage=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let sends=0;const {get,document}=fixture();globalThis.document=document;
 const cloud={player:{id:'gm',isGm:true},request:async()=>({entries:[{id:'target',name:'釣友',score:5000}],hasMore:false}),mutate:async()=>{sends++;throw Object.assign(new Error('玩家 Token 不足'),{status:409});}};
 try{
  const manager=initGmGifts(cloud,{enabled:()=>true,setBusy(){},get});manager.open();await settle();get('gmGiftTarget').value='target';get('gmGiftAmount').value='6000';
  await get('gmGiftForm').emit('submit',{submitter:{id:'gmReclaimSubmit'}});assert.equal(sends,0);assert.match(get('gmGiftStatus').textContent,/超過/);
  get('gmGiftAmount').value='5000';await get('gmGiftForm').emit('submit',{submitter:{id:'gmReclaimSubmit'}});get('gmDialog').emit('close');await get('gmReclaimConfirmButton').emit('click');assert.equal(sends,0);
  await get('gmGiftForm').emit('submit',{submitter:{id:'gmReclaimSubmit'}});await get('gmReclaimConfirmButton').emit('click');assert.equal(sends,1);assert.equal(values.size,0);assert(!get('gmGiftTarget').disabled);assert.match(get('gmGiftStatus').textContent,/不足/);
 }finally{globalThis.document=oldDocument;globalThis.localStorage=oldStorage;}
});

test('GM item gifts lock target, item and quantity across timeout and reload',async()=>{
 const oldDocument=globalThis.document,oldStorage=globalThis.localStorage,values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 let sends=0,resolve,busy=false;const requests=[],cloud={player:{id:'gm',isGm:true},request:async()=>({entries:[{id:'recipient',name:'釣友',score:10}],hasMore:false}),mutate:async(route,payload)=>{requests.push(payload);sends++;if(sends===1)throw new Error('timeout');return new Promise(r=>resolve=r);}};
 try{
  let {get,document}=fixture();globalThis.document=document;const options={enabled:()=>!busy,setBusy:v=>busy=v};let manager=initGmGifts(cloud,{...options,get});manager.open();await settle();
  get('gmGiftTarget').value='recipient';get('gmItemSelect').value='nuke';get('gmItemQuantity').value='4';await get('gmItemGiftForm').emit('submit');assert.equal(sends,1);assert.equal(requests[0].quantity,4);assert(get('gmItemSelect').disabled);assert(get('gmGiftSubmit').disabled);assert.match(get('gmGiftStatus').textContent,/不會重複贈送道具/);
  ({get,document}=fixture());globalThis.document=document;manager=initGmGifts(cloud,{...options,get});manager.open();await settle();assert.equal(get('gmItemQuantity').value,'4');assert.equal(get('gmItemSelect').value,'nuke');assert.equal(get('gmGiftTarget').value,'recipient');
  const pending=get('gmItemGiftForm').emit('submit');get('gmItemGiftForm').emit('submit');assert.equal(sends,2);assert.deepEqual(requests[0],requests[1]);resolve({itemGift:{targetId:'recipient',targetName:'釣友',itemName:'核彈',quantity:4}});await pending;assert.equal(values.size,0);assert.match(get('gmGiftStatus').textContent,/核彈 × 4/);
 }finally{globalThis.document=oldDocument;globalThis.localStorage=oldStorage;}
});

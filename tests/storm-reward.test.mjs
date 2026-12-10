import test from 'node:test';
import assert from 'node:assert/strict';
import {GameCloud} from '../public/cloud.mjs';
import {applyCatchToRecord} from '../public/engine.mjs';
import {stormCharges} from '../public/catalog.mjs';
test('thunder awards balance but cannot recharge; ordinary catches still recharge',()=>{
  const record={score:0,earned:1000,stormUses:1};
  applyCatchToRecord(record,{kind:'swimmer',index:0,points:3000,lightning:true});
  assert.equal(record.score,3000);assert.equal(record.earned,1000);assert.equal(stormCharges(record),0);
  applyCatchToRecord(record,{kind:'swimmer',index:0,points:1000});
  assert.equal(stormCharges(record),1);
});
test('durable outbox removes thunder rewards and never resubmits them as normal catches',()=>{
  const original=globalThis.localStorage,values=new Map();
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  try{
    const manual={playerId:'p',event:{id:'manual'},result:{kind:'swimmer',index:0,points:100}};
    values.set('angus-pending-catches-v1',JSON.stringify([manual,{playerId:'p',event:{id:'storm'},result:{lightning:true}}]));
    const cloud=new GameCloud({});cloud.player={id:'p'};let flushes=0;cloud.flush=()=>{flushes++;};cloud.onStatus=()=>{};
    assert.deepEqual(cloud.queue,[manual]);assert.deepEqual(JSON.parse(values.get('angus-pending-catches-v1')),[manual]);
    for(const result of [{lightning:true},{source:'storm'},{source:'lightning'}])cloud.enqueue(result);
    assert.equal(flushes,0);assert.equal(cloud.queue.length,1);
    cloud.enqueue({kind:'swimmer',index:0,points:10});assert.equal(flushes,1);assert.equal(cloud.queue.length,2);
  }finally{globalThis.localStorage=original;}
});

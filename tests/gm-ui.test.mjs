import test from 'node:test';
import assert from 'node:assert/strict';
import {initGm,resourceLabel} from '../public/gm.mjs';
import {GameCloud} from '../public/cloud.mjs';

function dom(){
 const nodes=new Map();
 const element=()=>({hidden:false,disabled:false,value:'',textContent:'',children:[],listeners:{},append(child){this.children.push(child);},focus(){},addEventListener(type,fn){this.listeners[type]=fn;},emit(type){return this.listeners[type]?.({preventDefault(){}});}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 return {get,document:{getElementById:get,querySelector:get,createElement:element}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('GM login preserves spaces, rejects failed authentication, and never activates privileges before the server accepts',async()=>{
 const oldDocument=globalThis.document,oldLocation=globalThis.location,{document,get}=dom();globalThis.document=document;
 let reloads=0,busy=false,accept=false;globalThis.location={reload(){reloads++;}};
 const calls=[],cloud={player:{id:'ordinary',realm:'sunny'},queue:[],flush:async()=>{},request:async(path,options)=>{calls.push({path,payload:JSON.parse(options.body)});if(!accept)throw new Error('帳號或密碼不正確。');return {ok:true};}};
 try{
  const gm=initGm(cloud,{open(){},enabled:()=>!busy,beforeSwitch(){},onRealm(){},notice(){},setBusy:v=>busy=v});gm.paint();
  assert(get('gmToolbar').hidden);get('gmAccount').value='fixture-gm';get('gmPassword').value='fixture pass';
  get('gmLoginForm').emit('submit');get('gmLoginForm').emit('submit');await settle();
  assert.equal(calls.length,1);assert.equal(calls[0].payload.password,'fixture pass');assert.equal(reloads,0);assert(get('gmToolbar').hidden);assert.equal(get('gmError').textContent,'帳號或密碼不正確。');assert.equal(busy,false);
  accept=true;get('gmLoginForm').emit('submit');await settle();assert.equal(reloads,1);assert.equal(get('gmPassword').value,'');assert.equal(cloud.player.id,'ordinary');
 }finally{globalThis.document=oldDocument;globalThis.location=oldLocation;}
});

test('GM map selection survives repeated UI refreshes and submits exactly the chosen destination',async()=>{
 const oldDocument=globalThis.document,{document,get}=dom();globalThis.document=document;
 let busy=false,arrivals=0;const calls=[],cloud={player:{id:'gm',isGm:true,realm:'sunny'},mutate:async(route,payload)=>{calls.push({route,...payload});cloud.player.realm=payload.realm;return {player:cloud.player};}};
 try{
  const gm=initGm(cloud,{open(){},enabled:()=>!busy,beforeSwitch(){},onRealm(){arrivals++;},notice(){},setBusy:v=>busy=v});gm.paint();
  assert.equal(get('gmRealm').children.length,13);assert(!get('gmToolbar').hidden);assert(get('.offline-panel').hidden);
  get('gmRealm').value='moon';gm.paint();gm.paint();assert.equal(get('gmRealm').value,'moon');
  get('gmSwitchRealm').emit('click');get('gmSwitchRealm').emit('click');await settle();
  assert.deepEqual(calls,[{route:'gm',action:'realm',realm:'moon'}]);assert.equal(arrivals,1);assert.equal(busy,false);assert.equal(get('gmRealm').value,'moon');
 }finally{globalThis.document=oldDocument;}
});

test('switching to GM keeps ordinary local preferences and pending catches separate; authenticated requests carry the expected identity',async()=>{
 const oldStorage=globalThis.localStorage,oldFetch=globalThis.fetch;
 const preference=JSON.stringify({id:'ordinary',name:'原本玩家'}),queue=JSON.stringify([{playerId:'ordinary',event:{id:'pending'},result:{kind:'fish'}}]);
 const values=new Map([['angus-player-v1',preference],['angus-pending-catches-v1',queue]]);
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 const gm={id:'gm',name:'GM',isGm:true,realm:'sunny',score:1000000000,fish:{}},calls=[];
 globalThis.fetch=async(url,options)=>{calls.push({url,headers:options.headers});return Response.json(url==='/api/leaderboard'?{entries:[],me:null}:{player:gm});};
 try{
  const cloud=new GameCloud({onRecord(){},onStatus(){},onRanking(){},onIdentity(){}});await cloud.load();await cloud.join('GM');
  assert.equal(values.get('angus-player-v1'),preference);assert.equal(values.get('angus-pending-catches-v1'),queue);assert(!calls.some(c=>c.url==='/api/catches'));
  assert.equal(calls.find(c=>c.url==='/api/player'&&c.headers['X-Angus-Player']).headers['X-Angus-Player'],'gm');
  assert.equal(resourceLabel(cloud.player,'score'),'∞');assert.equal(resourceLabel({score:20000},'score'),'20,000');
 }finally{globalThis.localStorage=oldStorage;globalThis.fetch=oldFetch;}
});

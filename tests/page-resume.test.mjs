import test from 'node:test';
import assert from 'node:assert/strict';
import {bindPageLifecycle} from '../public/page-lifecycle.mjs';
import {FrameClock} from '../public/performance.mjs';
import {FishingEngine} from '../public/engine.mjs';
import {Multiplayer} from '../public/multiplayer.mjs';
import {GameCloud} from '../public/cloud.mjs';

const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function globals(t,values){for(const [key,value] of Object.entries(values)){const old=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key]);}}
function lifecycle(){
 const doc=new EventTarget(),win=new EventTarget(),engine=new FishingEngine(),clock=new FrameClock();doc.hidden=false;
 let manual=false,modal=false,entry=false,resumes=0,suspends=0;
 const refresh=()=>{clock.reset();engine.paused=doc.hidden||manual||modal||entry;};
 const remove=bindPageLifecycle({document:doc,window:win,clearInputs:()=>engine.clearInputs(),refresh,onSuspend(){suspends++;},onResume(){assert.equal(engine.paused,manual||modal||entry);resumes++;}});
 return {doc,win,engine,clock,remove,get resumes(){return resumes;},get suspends(){return suspends;},set manual(v){manual=v;refresh();},set modal(v){modal=v;refresh();},set entry(v){entry=v;refresh();},hide(){doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));},show(){doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));}};
}

test('tab/App return resumes immediately without manual pause, stuck inputs, or elapsed-time jumps',()=>{
 const p=lifecycle();p.manual=false;p.engine.keys.add('KeyD');p.engine.boatInputs.add('right');p.clock.step(0);p.clock.step(17);
 p.win.dispatchEvent(new Event('blur'));assert.equal(p.engine.paused,false);assert.equal(p.engine.keys.size,0);assert.equal(p.engine.boatInputs.size,0);
 p.hide();assert.equal(p.engine.paused,true);assert.equal(p.suspends,1);
 p.win.dispatchEvent(new Event('focus'));assert.equal(p.resumes,0); // Mobile focus can precede visibility.
 p.show();assert.equal(p.engine.paused,false);assert.equal(p.resumes,1);assert.equal(p.clock.step(180000).dt,0);
 p.win.dispatchEvent(new Event('focus'));assert.equal(p.resumes,1);assert.equal(p.suspends,1);
 p.remove();p.hide();assert.equal(p.suspends,1);
});
test('intentional pause, entry and open dialogs stay paused after returning',()=>{
 for(const key of ['manual','modal','entry']){const p=lifecycle();p[key]=true;p.hide();p.show();assert.equal(p.engine.paused,true);assert.equal(p.resumes,1);p[key]=false;assert.equal(p.engine.paused,false);p.remove();}
});
test('window focus, bfcache restoration and restored connectivity recover without duplicate resume loops',()=>{
 const p=lifecycle();p.win.dispatchEvent(new Event('blur'));p.win.dispatchEvent(new Event('focus'));assert.equal(p.resumes,1);
 p.hide();p.win.dispatchEvent(new Event('pagehide'));assert.equal(p.suspends,1);
 p.doc.hidden=false;const show=new Event('pageshow');show.persisted=true;p.win.dispatchEvent(show);p.doc.dispatchEvent(new Event('visibilitychange'));p.win.dispatchEvent(new Event('focus'));assert.equal(p.resumes,2);
 p.win.dispatchEvent(new Event('online'));assert.equal(p.resumes,3);p.hide();p.win.dispatchEvent(new Event('online'));assert.equal(p.resumes,3);p.remove();
});

function roomFixture(t){
 const nodes=new Map(),doc={hidden:false,getElementById(id){if(!nodes.has(id))nodes.set(id,{textContent:'',replaceChildren(){},append(){}});return nodes.get(id);},createElement(){return {};}};
 const beacons=[];globals(t,{document:doc,navigator:{sendBeacon:(url,body)=>{beacons.push(body);return true;}}});t.mock.method(globalThis,'setInterval',()=>0);
 const engine=new FishingEngine(),profile=deferred(),requests=[];
 const cloud={player:{id:'self'},queue:[],recoverRequests(){},resume:()=>profile.promise,request(path,options){const wait=deferred();requests.push({...wait,payload:JSON.parse(options.body),signal:options.signal});return wait.promise;}};
 let enabled=true;const room=new Multiplayer(engine,cloud,{enabled:()=>enabled,notice(){}});
 const data=fish=>({now:Date.now(),realm:'sunny',fish,players:[],bots:[],impacts:[]});
 return {room,engine,doc,cloud,profile,requests,beacons,data,enable:v=>enabled=v};
}
test('fish reconnect before profile loading; stale responses cannot replace new fish or clear the new busy flag',async t=>{
 const {room,profile,requests,beacons,data}=roomFixture(t);
 const old=room.poll(),oldClient=room.client;room.leave();assert(requests[0].signal.aborted);assert.notEqual(room.client,oldClient);
 room.leave();assert.equal(beacons.length,1);
 const returning=room.resume();assert.equal(requests.length,2);assert(room.busy);
 requests[0].resolve(data([{uid:'stale'}]));await old;assert(room.busy);assert.equal(room.rows.length,0);
 requests[1].resolve(data([{uid:'fresh',index:0}]));await settle();assert.equal(room.rows[0].uid,'fresh');assert.equal(room.busy,false);
 assert.equal(JSON.parse(await beacons[0].text()).client,oldClient);assert.notEqual(requests[1].payload.client,oldClient);
 profile.resolve();await returning;
});
test('returning before login does not leave the room permanently suspended',async t=>{
 const {room,enable,requests,data}=roomFixture(t);enable(false);room.leave();await room.resume();assert.equal(room.suspended,false);enable(true);
 const next=room.poll();assert.equal(requests.length,1);requests[0].resolve(data([]));await next;
});
test('brief App switches preserve the scene, session and fish claim while reconnecting in the background',async t=>{
 const {room,engine,profile,requests,data,beacons}=roomFixture(t),client=room.client,now=Date.now();
 room.realm=engine.realm;room.lastSync=now;room.claim={uid:'hooked',claim:'held',acquired:now-10};
 const fish={kind:'fish',index:0,uid:'hooked',born:now,start:.2,speed:.04,depth:.6,phase:0,claim:'held',shared:{claim:'held'}};
 room.rows=[fish];engine.target=fish;engine.state='fight';engine.paused=false;engine.fish=[fish];
 room.suspend();assert.equal(beacons.length,0);assert.equal(room.client,client);assert.equal(room.claim.claim,'held');assert.equal(room.rows.length,1);
 const returning=room.resume();assert.equal(requests[0].payload.claim,'held');assert.equal(engine.state,'fight');
 requests[0].resolve(data([fish]));profile.resolve();await returning;assert.equal(engine.state,'fight');assert.equal(room.claim.claim,'held');
});
test('slow or failed reconnect keeps cached fish animated without authorizing stale catches',async t=>{
 const {room,engine}=roomFixture(t),now=Date.now();room.realm=engine.realm;room.lastSync=now-60000;engine.paused=false;room.nextRam=Infinity;
 room.rows=[{kind:'fish',uid:'cached',index:0,born:now-60000,start:.2,speed:.04,depth:.6,phase:0}];
 room.tick(1/60);assert.equal(engine.fish.length,1);const x=engine.fish[0].x;room.offset+=1000;room.tick(1/60);assert.notEqual(engine.fish[0].x,x);
 await room.take(engine.fish[0]);assert.equal(room.claim,null);
});
test('a late claim from a previous tab session cannot hook fish in the resumed session',async t=>{
 const {room,engine,requests}=roomFixture(t);room.lastSync=Date.now();engine.paused=false;engine.state='sinking';
 const fish={uid:'old-fish'},take=room.take(fish);room.leave();engine.state='sinking';
 requests[0].resolve({claim:'old-claim',uid:fish.uid,realm:'sunny'});await take;
 assert.equal(room.claim,null);assert.equal(engine.target,null);assert.equal(room.claiming,false);assert.equal(requests.length,1);
});

function cloudFixture(t){
 const memory=new Map(),records=[],statuses=[],identities=[];
 globals(t,{localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
 const cloud=new GameCloud({onRecord:r=>records.push(r),onStatus:s=>statuses.push(s),onIdentity:p=>identities.push(p),onRanking(){}});
 cloud.player={id:'self',name:'Angus',score:0,fish:{}};
 return {cloud,records,statuses,memory};
}
test('external cancellation and expired suspended requests release their network resources',async t=>{
 const {cloud}=cloudFixture(t);let now=1000;t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',(_url,options)=>new Promise((_resolve,reject)=>{options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});}));
 const controller=new AbortController(),a=cloud.request('room',{signal:controller.signal}),aRejected=assert.rejects(a,/連線不穩/);controller.abort();await aRejected;assert.equal(cloud.requests.size,0);
 const b=cloud.request('player'),bRejected=assert.rejects(b,/連線不穩/);now+=12001;cloud.recoverRequests();await bRejected;assert.equal(cloud.requests.size,0);
});
test('resume retries an interrupted catch with the same event ID and no duplicate award',async t=>{
 const {cloud,records}=cloudFixture(t);let now=1000;t.mock.method(Date,'now',()=>now);const ids=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.endsWith('/catches')){ids.push(JSON.parse(options.body).id);if(ids.length===1)return new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true}));return Response.json({player:{...cloud.player,score:100}});}
  if(url.endsWith('/player'))return Response.json({player:{...cloud.player,score:100}});
  return Response.json({entries:[]});
 });
 cloud.queue=[{playerId:'self',event:{id:'same-catch-id',kind:'fish',index:0},result:{kind:'fish',index:0}}];const first=cloud.flush();now+=20000;
 await cloud.resume();await first;await settle();assert.deepEqual(ids,['same-catch-id','same-catch-id']);assert.equal(cloud.queue.length,0);assert.equal(cloud.player.score,100);assert(records.every(r=>r.score===100));assert.equal(cloud.flushing,null);
});
test('slow resume profile cannot overwrite a purchase or other newer transaction',async t=>{
 const {cloud,records}=cloudFixture(t),profile=deferred();let profiles=0;
 t.mock.method(globalThis,'fetch',async url=>{if(url.endsWith('/player')){profiles++;return profile.promise;}if(url.endsWith('/shop'))return Response.json({player:{...cloud.player,score:900,equipment:{rod:'new-rod'}}});return Response.json({entries:[]});});
 const a=cloud.resume(),b=cloud.resume();await settle();assert.equal(profiles,1);
 await cloud.mutate('shop',{id:'purchase'});profile.resolve(Response.json({player:{...cloud.player,score:1000,equipment:{}}}));await Promise.all([a,b]);
 assert.equal(cloud.player.score,900);assert.equal(cloud.player.equipment.rod,'new-rod');assert.equal(records.length,1);assert.equal(cloud.mutating,0);
});

test('room sync tells the enslaved online player once, animates remote catches once and clears on expiry',async t=>{
 const {room,engine,requests,data}=roomFixture(t),notices=[];room.notice=m=>notices.push(m);
 const now=Date.now(),binding={id:'contract',casterId:'other',casterName:'施術者',targetId:'self',targetName:'目標',realm:'sunny',until:now+10000,lastEvent:'pulse-1',lastAt:now,results:[{uid:'fish1',index:0,x:.4,y:.6}],points:200,totalPoints:200};
 const snapshot={...data([]),skillBindings:[binding],players:[{id:'other',name:'施術者',realm:'sunny',x:.7,equipment:{}}]};
 let run=room.poll();requests.at(-1).resolve(snapshot);await run;assert.equal(notices.length,1);assert.match(notices[0],/施術者.*奴役/);assert.equal(engine.skillBindings[0].targetId,'self');assert.equal(engine.skillEffects.length,1);assert.equal(engine.skillEffects[0].recipient,'施術者');
 run=room.poll();requests.at(-1).resolve(snapshot);await run;assert.equal(notices.length,1);assert.equal(engine.skillEffects.length,1);
 run=room.poll();requests.at(-1).resolve(data([]));await run;assert.equal(notices.length,2);assert.match(notices[1],/解除/);assert.equal(engine.skillBindings.length,0);
});

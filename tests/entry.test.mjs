import test from 'node:test';
import assert from 'node:assert/strict';
import {EntryProgress,initEntry} from '../public/entry.mjs';
function dom(){const nodes=new Map();return id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,value:'',disabled:false,textContent:'',events:{},addEventListener(k,f){this.events[k]=f;},focus(){this.focused=true;},emit(k){return this.events[k]({preventDefault(){}});}});return nodes.get(id);};}
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {resolve,reject,promise};};

test('entry shows the name first; successful login reveals notes but cannot start before assets finish',async()=>{
 const get=dom(),network=deferred();let starts=0,requests=0;
 const entry=initEntry({get,join:()=>{requests++;return network.promise;},onStart(){starts++;}}),progress=new EntryProgress(s=>entry.progress(s));
 get('nameInput').value='Angus';progress.start(4);progress.complete();
 assert(get('entryWelcome').hidden);assert(!get('entryForm').hidden);assert.equal(get('entryPercent').textContent,'20%');
 const login=get('entryForm').emit('submit');get('entryForm').emit('submit');assert.equal(requests,1);
 network.resolve({name:'已保存名稱'});await login;
 assert(!get('entryWelcome').hidden);assert(get('entryForm').hidden);assert.match(get('entryTitle').textContent,/已保存名稱/);
 get('startGameButton').emit('click');assert.equal(starts,0);
 for(let i=0;i<3;i++)progress.complete();assert.equal(get('entryPercent').textContent,'80%');assert(get('startGameButton').disabled);
 progress.finish();assert.equal(get('entryPercent').textContent,'100%');assert(!get('startGameButton').disabled);
 get('startGameButton').emit('click');get('startGameButton').emit('click');assert.equal(starts,1);
});
test('fast cached assets still require login, and login failures keep release notes hidden',async()=>{
 const get=dom();let accept=false,starts=0;
 const entry=initEntry({get,join:async()=>{if(!accept)throw new Error('連線失敗');return {name:'Angus'};},onStart(){starts++;}}),progress=new EntryProgress(s=>entry.progress(s));
 progress.start(1);assert.throws(()=>progress.finish());progress.complete();progress.finish();
 assert(get('entryWelcome').hidden);get('startGameButton').emit('click');assert.equal(starts,0);
 get('nameInput').value='Angus';await get('entryForm').emit('submit');assert(get('entryWelcome').hidden);assert.equal(get('entryError').textContent,'連線失敗');
 accept=true;await get('entryForm').emit('submit');assert(!get('startGameButton').disabled);
});
test('asset failures retain truthful progress, expose retry after login and never permit starting',async()=>{
 const get=dom();let reloads=0;
 const entry=initEntry({get,join:async()=>({name:'Angus'}),onStart(){assert.fail('not ready');},reload(){reloads++;}}),progress=new EntryProgress(s=>entry.progress(s));
 progress.start(3);progress.complete();progress.fail();progress.complete();assert.throws(()=>progress.finish());
 get('nameInput').value='Angus';await get('entryForm').emit('submit');assert.equal(get('entryPercent').textContent,'25%');assert(!get('entryRetry').hidden);assert(get('startGameButton').disabled);get('entryRetry').emit('click');assert.equal(reloads,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {initAccountEntry} from '../public/account-entry.mjs';
import {initEntry,EntryProgress} from '../public/entry.mjs';
function dom(){const nodes=new Map();return id=>{if(!nodes.has(id))nodes.set(id,{dataset:{},events:{},value:'',hidden:false,disabled:false,textContent:'',type:'password',attributes:{},setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,fn){this.events[k]=fn;},focus(){},emit(k){return this.events[k]?.({preventDefault(){}});}});return nodes.get(id);};}
const secret='test1234';
function form(get){get('accountUsername').value='angler_demo';get('accountPassword').value=secret;get('accountConfirm').value=secret;get('nameInput').value='測試釣手';get('accountQuestion').value='第一隻寵物名字？';get('accountAnswer').value='Oreo';}
test('new players register; notes only appear after real login and asset readiness still gates play',async()=>{
 const get=dom(),calls=[];let started=0;
 const entry=initEntry({managed:true,get,onStart(){started++;}}),progress=new EntryProgress(s=>entry.progress(s));
 const ui=initAccountEntry({get,request:async(path,options)=>{calls.push({path,input:options&&JSON.parse(options.body)});return options?{player:{id:'new',name:'測試釣手'},account:{username:'angler_demo'}}:{mode:'register'};},accept:async p=>p,enter:p=>entry.login(p)});
 await ui.load();assert(!get('nameGroup').hidden);assert(get('entryWelcome').hidden);form(get);
 await get('entryForm').emit('submit');assert.equal(calls[1].input.action,'register');assert.equal(get('accountPassword').value,'');assert.equal(get('accountConfirm').value,'');assert(!get('entryWelcome').hidden);assert(get('startGameButton').disabled);
 progress.start(1);progress.complete();progress.finish();get('startGameButton').emit('click');assert.equal(started,1);
});
test('an existing cookie shows the exact old character and binding sends its server-provided ID',async()=>{
 const get=dom(),player={id:'legacy-1234',name:'老玩家',score:12345,fishingXp:6200,dragonMask:21,inventory:['rod']};let payload;
 const ui=initAccountEntry({get,request:async(path,options)=>options?(payload=JSON.parse(options.body),{player,account:{username:'angler_demo'}}):{mode:'bind',player},accept:async p=>p,enter(){}});
 await ui.load();assert(!get('legacyPreview').hidden);assert(get('nameGroup').hidden);assert.match(get('legacyStats').textContent,/12,345 Token · Lv.11/);assert.match(get('legacyDragons').textContent,/1 星、3 星、5 星/);
 form(get);await get('entryForm').emit('submit');assert.equal(payload.action,'bind');assert.equal(payload.playerId,player.id);assert.equal(payload.name,undefined);
});
test('failed login re-enables editing and switching; mismatched confirmation makes no request',async()=>{
 const get=dom();let posts=0;
 const ui=initAccountEntry({get,request:async(path,options)=>{if(options){posts++;throw new Error('帳號或密碼不正確。');}return {mode:'register'};},accept:async p=>p,enter(){assert.fail('must not enter');}});
 await ui.load();form(get);get('accountConfirm').value='mismatch';await get('entryForm').emit('submit');assert.equal(posts,0);assert.match(get('entryError').textContent,/不一致/);
 await get('accountLoginTab').emit('click');form(get);await get('entryForm').emit('submit');assert.equal(posts,1);assert.equal(get('accountUsername').disabled,false);assert.equal(get('accountPassword').disabled,false);assert.equal(get('accountRegisterTab').disabled,false);assert.match(get('entryError').textContent,/不正確/);
 await get('accountRegisterTab').emit('click');assert.equal(get('entryForm').dataset.mode,'register');assert.equal(get('accountPassword').value,'');
});
test('loading failure has a working retry, and logout waits for pending catches instead of dropping them',async()=>{
 const get=dom();let loads=0,logout=0,reloads=0;
 const ui=initAccountEntry({get,request:async(path,options)=>{if(options){logout++;return{ok:true};}if(++loads===1)throw new Error('暫時離線');return{mode:'login',username:'angler_demo',player:{id:'one'}};},accept:async p=>p,enter(){},beforeLogout:async()=>{throw new Error('漁獲尚未同步');},reload(){reloads++;}});
 await ui.load();assert(!get('accountRetry').hidden);await get('accountRetry').emit('click');assert(get('accountRetry').hidden);assert.equal(get('accountUsername').value,'angler_demo');
 await get('accountLogout').emit('click');assert.equal(logout,0);assert.equal(reloads,0);assert.match(get('accountStatus').textContent,/尚未同步/);
});

test('new account validation enforces 4–12 characters and requires the security question before sending',async()=>{
 const get=dom();let posts=0;
 const ui=initAccountEntry({get,request:async(path,options)=>{if(options){posts++;return{player:{id:'one',name:'釣手'},account:{username:'demo'}};}return{mode:'register'};},accept:async p=>p,enter(){}});
 await ui.load();form(get);get('accountUsername').value='thirteenchars';await get('entryForm').emit('submit');assert.equal(posts,0);assert.match(get('entryError').textContent,/4～12/);
 form(get);get('accountPassword').value='123';await get('entryForm').emit('submit');assert.equal(posts,0);
 form(get);get('accountAnswer').value='';await get('entryForm').emit('submit');assert.equal(posts,0);assert.match(get('entryError').textContent,/安全問題/);
 form(get);get('accountUsername').value='demo';get('accountPassword').value='1234';get('accountConfirm').value='1234';await get('entryForm').emit('submit');assert.equal(posts,1);assert.equal(get('accountAnswer').value,'');assert.equal(get('securitySubmit').disabled,false);
});

test('forgot-password keeps login hidden while assets load, verifies the displayed question and returns to login after reset',async()=>{
 const get=dom(),calls=[];const entry=initEntry({managed:true,get,onStart(){}});
 const ui=initAccountEntry({get,request:async(path,options)=>{if(!options)return{mode:'register'};const p=JSON.parse(options.body);calls.push(p);return p.action==='recovery-question'?{question:'我的第一隻貓？'}:{ok:true};},accept:async p=>p,enter(){assert.fail('reset must not automatically login');}});
 await ui.load();get('accountUsername').value='demo';await get('accountForgot').emit('click');assert(!get('recoveryForm').hidden);assert(get('entryForm').hidden);
 entry.progress({percent:77,ready:false,error:false});assert(get('entryForm').hidden);assert(get('entryWelcome').hidden);
 await get('recoveryForm').emit('submit');assert.equal(get('recoveryQuestion').textContent,'我的第一隻貓？');assert(!get('recoveryDetails').hidden);assert(get('recoveryUsername').readOnly);
 get('recoveryAnswer').value='Oreo';get('recoveryPassword').value='1234';get('recoveryConfirm').value='1234';await get('recoveryForm').emit('submit');
 assert.deepEqual(calls.map(p=>p.action),['recovery-question','recover']);assert.equal(calls[1].username,'demo');assert.equal(calls[1].newPassword,'1234');
 assert(get('recoveryForm').hidden);assert(!get('entryForm').hidden);assert.equal(get('accountUsername').value,'demo');assert.equal(get('entryForm').dataset.mode,'login');assert.equal(get('recoveryAnswer').value,'');assert.equal(get('recoveryPassword').value,'');assert.match(get('entryError').textContent,/密碼已重設/);assert(!get('joinButton').disabled);
});

test('wrong recovery answer stays editable; mismatched new passwords and missing questions never trigger reset',async()=>{
 const get=dom();let queries=0,resets=0;
 const ui=initAccountEntry({get,request:async(path,options)=>{if(!options)return{mode:'register'};const p=JSON.parse(options.body);if(p.action==='recovery-question'){if(++queries===1)throw new Error('尚未設定安全問題');return{question:'自訂問題'};}resets++;throw new Error('帳號或安全答案不正確。');},accept:async p=>p,enter(){}});
 await ui.load();await get('accountForgot').emit('click');get('recoveryUsername').value='demo';await get('recoveryForm').emit('submit');assert.equal(resets,0);assert(get('recoveryDetails').hidden);assert(!get('recoverySubmit').disabled);
 await get('recoveryForm').emit('submit');get('recoveryAnswer').value='錯誤';get('recoveryPassword').value='1234';get('recoveryConfirm').value='different';await get('recoveryForm').emit('submit');assert.equal(resets,0);
 get('recoveryConfirm').value='1234';await get('recoveryForm').emit('submit');assert.equal(resets,1);assert(!get('recoveryAnswer').disabled);assert(!get('recoveryBack').disabled);assert.match(get('recoveryError').textContent,/不正確/);
 await get('recoveryBack').emit('click');assert(get('recoveryForm').hidden);assert.equal(get('recoveryAnswer').value,'');assert(!get('entryForm').hidden);
});

test('existing users can set a security question with current-password verification and retry a failed save',async()=>{
 const get=dom(),calls=[];
 const ui=initAccountEntry({get,request:async(path,options)=>{if(!options)return{mode:'login',username:'legacy_long_name',recoveryConfigured:false,player:{id:'old'}};const p=JSON.parse(options.body);calls.push(p);if(calls.length===1)throw new Error('目前密碼不正確。');return{recoveryConfigured:true,recoveryQuestion:p.recoveryQuestion};},accept:async p=>p,enter(){}});
 await ui.load();assert.match(get('securitySummary').textContent,/尚未設定/);get('securityQuestion').value='自訂問題';get('securityAnswer').value='自訂答案';get('securityPassword').value='wrong';await get('securityForm').emit('submit');assert(!get('securitySubmit').disabled);assert.match(get('securityStatus').textContent,/不正確/);
 get('securityPassword').value='legacy long password';await get('securityForm').emit('submit');assert.equal(calls[1].action,'set-recovery');assert.equal(calls[1].currentPassword,'legacy long password');assert.match(get('securitySummary').textContent,/已設定/);assert.equal(get('securityAnswer').value,'');assert.equal(get('securityPassword').value,'');
});

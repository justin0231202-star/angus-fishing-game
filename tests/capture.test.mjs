import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {captureApi,aquariumApi} from '../lib/capture-api.mjs';
import {purchaseSupply} from '../lib/commerce-api.mjs';
import {CAPTURE_BALLS,captureKey,captureName,visibleCaptureTargets} from '../public/capture-rules.mjs';
import {giftItems} from '../lib/commerce-api.mjs';
import {shopItem} from '../public/catalog.mjs';
import {aquariumPage,initCapture} from '../public/capture-ui.mjs';
import {paintTank,paintCapture} from '../public/aquarium-art.mjs';
import {drawCaptureBall} from '../public/capture-art.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
const publicPlayer=p=>({id:p.id,score:p.score,ballBasic:p.ball_basic,ballGreat:p.ball_great,ballUltra:p.ball_ultra,caught:JSON.parse(p.caught||'{}')});
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const name of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
 class Statement{constructor(text,values=[]){this.text=text;this.values=values;}bind(...values){return new Statement(this.text,values);}async first(){return sql.prepare(this.text).get(...this.values)||null;}async all(){return {results:sql.prepare(this.text).all(...this.values)};}async run(){return sql.prepare(this.text).run(...this.values);}}
 const database={prepare:text=>new Statement(text),async batch(statements){sql.exec('BEGIN');try{const out=statements.map(s=>sql.prepare(s.text).run(...s.values));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 const get=pid=>sql.prepare('SELECT * FROM players WHERE id=?').get(pid);
 function player(name='釣友'){
  const pid=id(),client=id(),now=Date.now();sql.prepare("INSERT INTO players(id,session_hash,name,score,ball_basic,ball_great,ball_ultra,created_at,updated_at) VALUES(?,?,?,2000000,5,5,5,?,?)").run(pid,id(),name,now,now);
  sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.8','idle',?)").run(pid,client,now);return {id:pid,client};
 }
 let slot=0;
 function target(overrides={}){const uid=id(),now=Date.now(),f={kind:'fish',index:0,uid,weight:.2,born:now,start:.5,depth:.6,speed:.03,phase:1,...overrides};sql.prepare('INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?)').run('sunny',slot++,uid,JSON.stringify(f));return f;}
 const attempt=(p,f,ballId='capture-basic')=>({id:id(),uid:f.uid,client:p.client,ballId});
 const run=(p,input,random=()=>0)=>captureApi({database,player:get(p.id),input,random,publicPlayer,InputError});
 const buy=(p,ball,quantity=1,event=id())=>purchaseSupply({database,player:get(p.id),input:{id:event,quantity},item:shopItem(ball),publicPlayer,InputError});
 return {sql,database,get,player,target,attempt,run,buy};
}
test('capture-ball shop charges exact totals, supports quantities, persists stock and rejects the master ball server-side',async t=>{
 const f=fixture(t),p=f.player();
 let balance=2000000;
 for(const b of CAPTURE_BALLS.filter(b=>!b.locked&&!b.purchaseLocked)){
  const event=id(),r=await f.buy(p,b.id,2,event);balance-=b.price*2;assert.equal(r.player.score,balance);assert.equal(f.get(p.id)[b.column],7);
  assert.equal((await f.buy(p,b.id,2,event)).player.score,balance);
  await assert.rejects(f.buy(p,b.id,3,event),e=>e.status===409);
 }
 await assert.rejects(f.buy(p,'capture-master'),e=>e.status===409);
 assert.equal(f.get(p.id).score,balance);
 await assert.rejects(f.buy(p,'capture-ultra',999),e=>e.status===409);
 assert.equal(f.get(p.id).ball_ultra,7);
});
test('5%, 8% and 20% are server roll boundaries; success and failure each consume exactly one ball',async t=>{
 const f=fixture(t);
 for(const b of CAPTURE_BALLS.filter(b=>!b.locked&&!b.purchaseLocked))for(const [roll,win] of [[0,true],[b.rate-.000001,true],[b.rate,false],[.999999,false]]){
  const p=f.player(),target=f.target(),input=f.attempt(p,target,b.id),r=await f.run(p,input,()=>roll);
  assert.equal(r.capture.success,win);assert.equal(f.get(p.id)[b.column],4);assert.equal(r.player.score,2000000);
  assert.equal((await aquariumApi({database:f.database,player:f.get(p.id)})).total,win?1:0);
  assert.equal(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(target.uid).gone>0,win);
 }
});
test('response loss/retry and simultaneous duplicate requests award one specimen and charge one ball',async t=>{
 const f=fixture(t),p=f.player(),target=f.target(),input=f.attempt(p,target);
 const [a,b]=await Promise.all([f.run(p,input),f.run(p,input,()=>.99)]);
 assert.deepEqual(a.capture,b.capture);assert.equal(f.get(p.id).ball_basic,4);
 assert.equal((await aquariumApi({database:f.database,player:f.get(p.id)})).total,1);
 assert.deepEqual((await f.run(p,input,()=>.99)).capture,a.capture);
 await assert.rejects(f.run(p,{...input,ballId:'capture-great'}),e=>e.status===409);
 assert.equal(f.get(p.id).ball_great,5);
});
test('two players contesting one entity cannot both capture it or charge the loser',async t=>{
 const f=fixture(t),a=f.player(),b=f.player(),target=f.target();
 const result=await Promise.allSettled([f.run(a,f.attempt(a,target)),f.run(b,f.attempt(b,target))]);
 assert.equal(result.filter(r=>r.status==='fulfilled').length,1);assert.equal(result.find(r=>r.status==='rejected').reason.status,409);
 assert.equal(f.get(a.id).ball_basic+f.get(b.id).ball_basic,9);
 assert.equal(f.sql.prepare('SELECT SUM(count) AS n FROM aquarium_captures').get().n,1);
});
test('no balls, claimed/expired/departed target, stale presence, wrong client/map and unsupported targets cost nothing',async t=>{
 const f=fixture(t);
 for(const reason of ['stock','claimed','expired','gone','presence','client','realm','junk','player','master']){
  const p=f.player(),target=f.target(),input=f.attempt(p,target);
  if(reason==='stock')f.sql.prepare('UPDATE players SET ball_basic=0 WHERE id=?').run(p.id);
  if(reason==='claimed')f.sql.prepare('UPDATE room_fish SET owner=?,lease=? WHERE uid=?').run(id(),Date.now()+30000,target.uid);
  if(reason==='expired')f.sql.prepare("UPDATE room_fish SET data=json_set(data,'$.expires',1) WHERE uid=?").run(target.uid);
  if(reason==='gone')f.sql.prepare('UPDATE room_fish SET gone=1 WHERE uid=?').run(target.uid);
  if(reason==='presence')f.sql.prepare('DELETE FROM room_presence WHERE player_id=?').run(p.id);
  if(reason==='client')input.client=id();
  if(reason==='realm')f.sql.prepare("UPDATE players SET realm='moon' WHERE id=?").run(p.id);
  if(['junk','player'].includes(reason))f.sql.prepare("UPDATE room_fish SET data=json_set(data,'$.kind',?) WHERE uid=?").run(reason,target.uid);
  if(reason==='master')input.ballId='capture-master';
  await assert.rejects(f.run(p,input),e=>[400,409].includes(e.status),reason);
  assert.equal(f.get(p.id).ball_basic,reason==='stock'?0:5,reason);
  assert.equal(f.sql.prepare('SELECT count(*) AS n FROM capture_events WHERE player_id=?').get(p.id).n,0);
 }
});
test('fish, every swimmer form, visitors and special NPCs keep their identity in private account collections',async t=>{
 const f=fixture(t),p=f.player(),other=f.player(),targets=[{kind:'fish',index:0},...['normal','gold','blue','ultra'].flatMap(form=>[0,1].map(index=>({kind:'swimmer',index,form}))),{kind:'visitor',index:0,dir:1,moorX:.5},{kind:'visitor',index:1,dir:1},{kind:'special',index:0,type:'jiarong'},{kind:'special',index:1,type:'morris'}];
 f.sql.prepare('UPDATE players SET ball_basic=50 WHERE id=?').run(p.id);
 for(const data of targets){
  f.sql.prepare('UPDATE capture_events SET created_at=0 WHERE player_id=?').run(p.id);
  const target=f.target({...data,born:Date.now()-5500,expires:Date.now()+20000,entryDir:1,seed:10,phase:0,speed:.03,depth:.6});
  // Keep transformed swimmers in the visible area for the specimen identity check.
  if(target.kind==='swimmer'){target.born=Date.now()-(target.form==='normal'?8000:4000);f.sql.prepare('UPDATE room_fish SET data=? WHERE uid=?').run(JSON.stringify(target),target.uid);}
  const r=await f.run(p,f.attempt(p,target));assert.equal(r.capture.target.kind,data.kind);assert.equal(r.capture.target.index,data.index);assert(r.player.caught[captureKey(target)]);assert(captureName(target));
 }
 const result=await aquariumApi({database:f.database,player:f.get(p.id)});assert.equal(result.species,targets.length);assert.equal(result.total,targets.length);
 assert.equal((await aquariumApi({database:f.database,player:f.get(other.id)})).total,0);
 assert.equal(f.get(p.id).score,2000000);assert.equal(f.get(p.id).total,0);assert.equal(f.get(p.id).fishing_xp,0);
});
test('repeat species accumulates, cooldown blocks spam, and a failed batch rolls back inventory and world changes',async t=>{
 const f=fixture(t),p=f.player();await f.run(p,f.attempt(p,f.target()));
 const second=f.target();await assert.rejects(f.run(p,f.attempt(p,second)),e=>e.status===409);assert.equal(f.get(p.id).ball_basic,4);
 f.sql.prepare('UPDATE capture_events SET created_at=0 WHERE player_id=?').run(p.id);await f.run(p,f.attempt(p,second));
 assert.equal((await aquariumApi({database:f.database,player:f.get(p.id)})).entries[0].count,2);
 f.sql.prepare('UPDATE capture_events SET created_at=0 WHERE player_id=?').run(p.id);
 f.sql.exec("CREATE TRIGGER reject_aquarium BEFORE UPDATE ON aquarium_captures BEGIN SELECT RAISE(ABORT,'storage fail'); END;");
 const failed=f.target();await assert.rejects(f.run(p,f.attempt(p,failed)),/storage fail/);
 assert.equal(f.get(p.id).ball_basic,3);assert.equal(f.sql.prepare('SELECT gone FROM room_fish WHERE uid=?').get(failed.uid).gone,0);
 assert.equal((await aquariumApi({database:f.database,player:f.get(p.id)})).total,2);
});
test('large aquariums paginate every specimen without allocating every duplicate; filters never expose uncaught species',()=>{
 const entries=[{target:{kind:'fish',index:0},count:1000000},{target:{kind:'swimmer',index:1,form:'gold'},count:2}];
 let view=aquariumPage(entries,999999);assert.equal(view.total,1000002);assert(view.occupants.length<=12);assert.equal(view.occupants.at(-1).target.kind,'swimmer');
 view=aquariumPage(entries,0,'people');assert.equal(view.total,2);assert.equal(view.occupants.length,2);assert(view.occupants.every(x=>x.target.kind==='swimmer'));
 assert.equal(aquariumPage([],8).current,0);assert.equal(aquariumPage([],8).pages,1);
 assert.equal(visibleCaptureTargets([{kind:'fish',index:0,uid:id(),owner:'someone'},{kind:'junk',index:0}],Date.now(),()=>({x:.5,y:.5})).length,0);
});
function context(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k));};}});}
test('ball artwork, capture animation and bounded tank render safely on mobile/desktop and reduced motion',()=>{
 const image={width:160,height:90},assets={fish:[image],swimmers:[image,image],superSwimmers:[image,image],blueSwimmers:[image,image],ultraSwimmers:[image,image],npcBoats:[image,image],akatsuki:[image,image]},target={kind:'fish',index:0};
 for(const ball of CAPTURE_BALLS)for(const reduced of [false,true])for(const time of [0,.4,.9,1.3,2,3,4,60]){
  drawCaptureBall(context(),100,100,80,ball.style);for(const success of [true,false])paintCapture(context(),900,560,time,{target,ball,result:{success}},assets,reduced);
 }
 for(const size of [[900,440],[900,720],[360,280]])paintTank(context(),...size,8,Array.from({length:12},()=>({target})),assets);
});

test('capture UI starts immediately, blocks duplicate clicks, survives close/reopen and retries a lost response with the same ID',async t=>{
 const globals=['document','localStorage','matchMedia','requestAnimationFrame','cancelAnimationFrame'],original=Object.fromEntries(globals.map(k=>[k,globalThis[k]]));t.after(()=>{for(const k of globals)globalThis[k]=original[k];});
 const values=new Map(),nodes=new Map();let next=1,scheduled=new Map();
 const element=()=>({children:[],dataset:{},attributes:{},events:{},open:false,hidden:false,width:900,height:440,clientWidth:800,textContent:'',disabled:false,
  setAttribute(k,v){this.attributes[k]=v;},append(...children){this.children.push(...children);},replaceChildren(...children){this.children=children;},getContext:context,addEventListener(k,fn){this.events[k]=fn;},close(){this.open=false;this.events.close?.();}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 globalThis.document={getElementById:get,createElement:element,querySelectorAll:()=>[],hidden:false};
 globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 globalThis.matchMedia=()=>({matches:false});globalThis.requestAnimationFrame=fn=>{scheduled.set(next,fn);return next++;};globalThis.cancelAnimationFrame=k=>scheduled.delete(k);
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const target={kind:'fish',index:0,uid:id(),born:Date.now(),start:.5,speed:.03,depth:.6,phase:0};
 const cloud={player:{id:id(),ballBasic:3},mutate(route,payload){assert.equal(route,'capture');sent.push(payload);return new Promise((r,j)=>{resolve=r;reject=j;});}},sent=[];let resolve,reject;
 const engine={realm:'sunny',state:'idle',reset(){}},room={realm:'sunny',client:id(),offset:0,lastSync:Date.now(),rows:[target],release(){},poll:async()=>{}};
 const options={enabled:()=>true,assets:()=>({fish:[{width:100,height:50}]}),open:id=>{get(id).open=true;},stopFishing(){},sound(){},shop(){}};
 let ui=initCapture(cloud,engine,room,options);ui.paint();get('captureButton').onclick();get('captureTargets').children[0].onclick();get('captureThrow').onclick();get('captureThrow').onclick();
 assert.equal(sent.length,1);assert(ui.busy);assert.equal(get('captureStage').hidden,false);assert.equal(get('captureSetup').hidden,true);
 get('captureDialog').close();get('captureButton').onclick();assert.equal(get('captureStage').hidden,false);
 reject(new Error('連線逾時'));await tick();assert(ui.pending);assert.equal(ui.busy,false);
 get('captureDialog').close();ui=initCapture(cloud,engine,room,options);ui.paint();get('captureButton').onclick();assert.match(get('captureThrow').textContent,/重試/);get('captureThrow').onclick();
 assert.equal(sent.length,2);assert.deepEqual(sent[0],sent[1]);resolve({capture:{success:true,target,ballId:'capture-basic'}});await tick();
 assert.equal(ui.pending,null);assert.equal(values.size,0);assert.equal(room.rows.length,0);
 const began=performance.now();
 for(let i=0;i<200;i++){const callbacks=[...scheduled.values()];scheduled.clear();for(const fn of callbacks)fn(began+i*40);}
 assert.match(get('captureStatus').textContent,/已住進/);assert.equal(get('captureToTank').hidden,false);
});

test('GM master ball gifts are idempotent and recipients capture with certainty using real stock',async t=>{
 const f=fixture(t),gm=f.player('GM'),p=f.player();f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 const input={id:id(),targetId:p.id,itemId:'capture-master',quantity:2};
 const send=()=>giftItems({database:f.database,player:f.get(gm.id),input,publicPlayer,InputError});
 await send();await send();assert.equal(f.get(p.id).ball_master,2);
 await assert.rejects(giftItems({database:f.database,player:f.get(p.id),input:{...input,id:id()},publicPlayer,InputError}),e=>e.status===403);
 for(let n=0;n<2;n++){const target=f.target(),attempt=f.attempt(p,target,'capture-master');f.sql.prepare('UPDATE capture_events SET created_at=0').run();const r=await f.run(p,attempt,()=>.9999999999);assert.equal(r.capture.success,true);await f.run(p,attempt);assert.equal(f.get(p.id).ball_master,1-n);}
 await assert.rejects(f.run(p,f.attempt(p,f.target(),'capture-master')),e=>e.status===409);
 const gtarget=f.target();assert.equal((await f.run(gm,f.attempt(gm,gtarget,'capture-master'),()=>.99999)).capture.success,true);assert.equal(f.get(gm.id).ball_master,0);
});

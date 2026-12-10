import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {catchAxe,axeApi} from '../lib/axe-api.mjs';
import {axeAppears} from '../public/axe-rules.mjs';
import {updateRoomWorld} from '../lib/room-world.mjs';
const id=()=>crypto.randomUUID();
class InputError extends Error{constructor(message,status=400){super(message);this.status=status;}}
function fixture(){
 const sql=new DatabaseSync(':memory:');
 for(const name of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
 class Statement{constructor(text,values=[]){this.text=text;this.values=values;}bind(...values){return new Statement(this.text,values);}async first(){return sql.prepare(this.text).get(...this.values)||null;}async all(){return {results:sql.prepare(this.text).all(...this.values)};}async run(){return sql.prepare(this.text).run(...this.values);}}
 const database={prepare:text=>new Statement(text),async batch(statements){sql.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const player=(name,score=0,gm=0)=>{const key=id();sql.prepare("INSERT INTO players(id,session_hash,name,score,is_gm,earned,caught,created_at,updated_at,realm) VALUES(?,?,?,?,?,0,'{}',1,1,'moon')").run(key,id(),name,score,gm);return get(key);};
 const get=key=>sql.prepare('SELECT * FROM players WHERE id=?').get(key);
 const ctx=p=>({database,player:p,publicPlayer:r=>({...r}),InputError});
 function axe(p,index=0){const uid=id(),claim=id(),client=id(),event=id(),now=Date.now();sql.prepare('INSERT OR REPLACE INTO room_fish(realm,slot,uid,data,owner,client,claim,lease,gone) VALUES(?,?,?,?,?,?,?,?,0)').run(p.realm,20+index,uid,JSON.stringify({kind:'axe',index,x:.5,depth:.8,born:now,expires:now+60000}),p.id,client,claim,now+15000);return {id:event,kind:'axe',index,shared:{uid,claim,client}};}
 return {sql,database,player,get,ctx,axe};
}
test('axes roll at exactly 0.1 percent each, on server clock, without spawning net effects',async()=>{
 assert.equal(axeAppears(0),true);assert.equal(axeAppears(.0009999),true);assert.equal(axeAppears(.001),false);assert.equal(axeAppears(.005),false);assert.equal(axeAppears(.99),false);
 const f=fixture(),old=Math.random,now=Date.now();try{
  Math.random=()=>.0005;await updateRoomWorld(f.database,'moon',now);await updateRoomWorld(f.database,'moon',now+6001);
  const axes=f.sql.prepare("SELECT data FROM room_fish WHERE json_extract(data,'$.kind')='axe'").all();assert.equal(axes.length,2);assert.deepEqual(axes.map(r=>JSON.parse(r.data).index),[0,1]);
  const before=f.sql.prepare('SELECT COUNT(*) AS n FROM room_effects').get().n;
  await updateRoomWorld(f.database,'moon',now+10002);
  // Golden axes use index 0 but must never be mistaken for Morris' net boat.
  const sourceIds=axes.map(r=>JSON.parse(r.data).uid);for(const event of f.sql.prepare('SELECT data FROM room_effects').all())assert.ok(!sourceIds.includes(JSON.parse(event.data).actor?.uid));
  assert.ok(f.sql.prepare('SELECT COUNT(*) AS n FROM room_effects').get().n>=before);
 }finally{Math.random=old;f.sql.close();}
});
test('an online GM immediately guarantees a random shared axe, preserving an existing lease and replacing caught axes',async()=>{
 for(const [roll,index] of [[.25,0],[.75,1]]){
  const f=fixture(),old=Math.random,now=Date.now();try{
   Math.random=()=>roll;const gm=f.player('GM',0,1),fisher=f.player('同場漁夫');
   f.sql.prepare('INSERT INTO gm_sessions VALUES(?,?,?)').run(id(),gm.id,now+3600000);
   f.sql.prepare("INSERT INTO room_presence VALUES(?,?,?,'0.5','0.5','0.8','idle',?)").run(gm.id,id(),'moon',now);
   const live=()=>f.sql.prepare("SELECT * FROM room_fish WHERE realm='moon' AND slot IN(20,21) AND gone=0").all();
   await updateRoomWorld(f.database,'moon',now);
   let axes=live();assert.equal(axes.length,1);assert.equal(JSON.parse(axes[0].data).index,index);
   const original=axes[0],claim=id();
   f.sql.prepare('UPDATE room_fish SET owner=?,claim=?,lease=? WHERE uid=?').run(fisher.id,claim,now+70000,original.uid);
   for(let i=1;i<=4;i++)await updateRoomWorld(f.database,'moon',now+i);
   axes=live();assert.equal(axes.length,1);assert.equal(axes[0].uid,original.uid);assert.equal(axes[0].claim,claim);
   // Even an expired-looking axe stays in place while someone is reeling it in.
   f.sql.prepare('UPDATE room_presence SET updated_at=?').run(now+61000);
   await updateRoomWorld(f.database,'moon',now+61000);assert.equal(live()[0].uid,original.uid);
   f.sql.prepare('UPDATE room_fish SET gone=?,lease=0,owner=NULL,claim=NULL WHERE uid=?').run(now+121000,original.uid);
   await updateRoomWorld(f.database,'moon',now+61001);
   axes=live();assert.equal(axes.length,1);assert.notEqual(axes[0].uid,original.uid);assert.equal(JSON.parse(axes[0].data).index,index);
   assert.equal(axes[0].owner,null);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM room_effects').get().n,0);
  }finally{Math.random=old;f.sql.close();}
 }
});
test('GM axe guarantees require a fresh authenticated presence in that exact map',async()=>{
 const now=Date.now(),old=Math.random;Math.random=()=>.99;
 try{for(const scenario of ['ordinary','no-presence','stale','wrong-map','realm-changed','no-session','expired-session']){
  const f=fixture();try{
   const p=f.player('GM 名字也不能假冒',0,scenario==='ordinary'?0:1);
   if(scenario!=='no-session')f.sql.prepare('INSERT INTO gm_sessions VALUES(?,?,?)').run(id(),p.id,scenario==='expired-session'?now:now+3600000);
   if(scenario!=='no-presence')f.sql.prepare("INSERT INTO room_presence VALUES(?,?,?,'0.5','0.5','0.8','idle',?)").run(p.id,id(),scenario==='wrong-map'?'sunny':'moon',scenario==='stale'?now-15000:now);
   if(scenario==='realm-changed')f.sql.prepare("UPDATE players SET realm='sunny' WHERE id=?").run(p.id);
   await updateRoomWorld(f.database,'moon',now);await updateRoomWorld(f.database,'moon',now+6001);
   assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM room_fish WHERE slot IN(20,21) AND gone=0").get().n,0,scenario);
  }finally{f.sql.close();}
 }}finally{Math.random=old;}
});
test('leaving GM map stops refills, while changing maps guarantees an axe in the new room',async()=>{
 const f=fixture(),old=Math.random,now=Date.now();try{
  Math.random=()=>.99;const gm=f.player('GM',0,1);
  f.sql.prepare('INSERT INTO gm_sessions VALUES(?,?,?)').run(id(),gm.id,now+3600000);
  f.sql.prepare("INSERT INTO room_presence VALUES(?,?,?,'0.5','0.5','0.8','idle',?)").run(gm.id,id(),'moon',now);
  await updateRoomWorld(f.database,'moon',now);
  const axe=f.sql.prepare("SELECT uid FROM room_fish WHERE realm='moon' AND slot IN(20,21) AND gone=0").get();assert.ok(axe);
  f.sql.prepare("UPDATE players SET realm='sunny' WHERE id=?").run(gm.id);
  f.sql.prepare("UPDATE room_presence SET realm='sunny',updated_at=? WHERE player_id=?").run(now+1,gm.id);
  await updateRoomWorld(f.database,'sunny',now+1);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM room_fish WHERE realm='sunny' AND slot IN(20,21) AND gone=0").get().n,1);
  f.sql.prepare('UPDATE room_fish SET gone=? WHERE uid=?').run(now+2,axe.uid);
  await updateRoomWorld(f.database,'moon',now+6001);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM room_fish WHERE realm='moon' AND slot IN(20,21) AND gone=0").get().n,0);
  f.sql.prepare('DELETE FROM room_presence WHERE player_id=?').run(gm.id);
  f.sql.prepare("UPDATE room_fish SET gone=? WHERE realm='sunny' AND slot IN(20,21)").run(now+6002);
  await updateRoomWorld(f.database,'sunny',now+6003);
  assert.equal(f.sql.prepare("SELECT COUNT(*) AS n FROM room_fish WHERE realm='sunny' AND slot IN(20,21) AND gone=0").get().n,0);
 }finally{Math.random=old;f.sql.close();}
});
test('only a real leased axe opens a persistent story; stale claims, spoofed kind and competing players fail',async()=>{
 const f=fixture();try{const p=f.player('漁夫',500),other=f.player('旁觀者'),input=f.axe(p);
  await assert.rejects(catchAxe({...f.ctx(other),input}),e=>e.status===409);
  await assert.rejects(catchAxe({...f.ctx(p),input:{...input,index:1}}),e=>e.status===409);
  await assert.rejects(catchAxe({...f.ctx(p),input:{...input,shared:{...input.shared,claim:id()}}}),e=>e.status===409);
  let r=await catchAxe({...f.ctx(p),input});assert.equal(r.axe.axeIndex,0);assert.equal(r.axe.choice,-1);assert.equal(r.player.score,500);assert.equal(r.player.gold_axes,0);
  assert.equal(JSON.parse(r.player.caught)['sea-goddess'],true);assert.equal(JSON.parse(r.player.caught)['axe:0'],true);
  r=await catchAxe({...f.ctx(p),input});assert.equal(r.axe.id,input.id);assert.equal((await axeApi({...f.ctx(p),input:null})).axe.id,input.id);
  const next=f.axe(p,1);await assert.rejects(catchAxe({...f.ctx(p),input:next}),e=>e.status===409);
  await assert.rejects(axeApi({...f.ctx(other),input:{action:'answer',id:input.id,choice:0}}),e=>e.status===409);
  await assert.rejects(axeApi({...f.ctx(p),input:{action:'finish',id:input.id}}),e=>e.status===409);
 }finally{f.sql.close();}
});
test('honest gold and silver answers award the correct axe, conserve every Token and pay all other non-GM accounts once',async()=>{
 for(const index of [0,1]){const f=fixture();try{
  const p=f.player('誠實釣友',101),a=f.player('同場',20),b=f.player('離線異圖',-40),c=f.player('第三位',0),gm=f.player('GM',0,1),input=f.axe(p,index);
  f.sql.prepare("UPDATE players SET realm='hell' WHERE id=?").run(b.id);
  await catchAxe({...f.ctx(p),input});
  const result=await axeApi({...f.ctx(p),input:{id:input.id,action:'answer',choice:index}});
  assert.equal(result.axe.total,101);assert.equal(result.axe.recipientCount,3);assert.equal(result.player.score,0);assert.equal(result.player[index?'silver_axes':'gold_axes'],1);
  const rewards=f.sql.prepare('SELECT * FROM axe_rewards ORDER BY target_id').all();assert.deepEqual(rewards.map(r=>r.amount),[34,34,33]);assert.equal(rewards.reduce((s,r)=>s+r.amount,0),101);
  for(const target of [a,b,c])assert.equal(f.get(target.id).score,target.score+rewards.find(r=>r.target_id===target.id).amount);
  assert.equal(f.get(gm.id).score,gm.score);assert.ok(!rewards.some(r=>[p.id,gm.id].includes(r.target_id)));
  f.sql.prepare('UPDATE players SET score=123 WHERE id=?').run(p.id);const late=f.player('事後加入',5);
  const retry=await axeApi({...f.ctx(p),input:{id:input.id,action:'answer',choice:index}});assert.equal(retry.player.score,123);assert.equal(retry.player[index?'silver_axes':'gold_axes'],1);assert.equal(retry.axe.total,101);assert.equal(f.get(late.id).score,5);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM axe_rewards').get().n,3);
  await assert.rejects(axeApi({...f.ctx(p),input:{id:input.id,action:'answer',choice:1-index}}),e=>e.status===409);
  await axeApi({...f.ctx(p),input:{id:input.id,action:'finish'}});assert.equal((await axeApi({...f.ctx(p),input:null})).axe,null);
 }finally{f.sql.close();}}
});
test('wrong answers deduct up to the zero floor once, without an axe or a distribution; no negative balances are distributed',async()=>{
 for(const index of [0,1]){const f=fixture();try{const p=f.player('答錯',100),q=f.player('旁觀'),input=f.axe(p,index);await catchAxe({...f.ctx(p),input});
  const answer={action:'answer',id:input.id,choice:1-index};const r=await axeApi({...f.ctx(p),input:answer});assert.equal(r.player.score,0);assert.equal(r.player.gold_axes+r.player.silver_axes,0);assert.equal(r.axe.honest,false);assert.equal(f.get(q.id).score,0);assert.equal((await axeApi({...f.ctx(p),input:answer} )).player.score,0);
 }finally{f.sql.close();}}
 const f=fixture();try{const p=f.player('負餘額',-50),q=f.player('朋友'),input=f.axe(p);await catchAxe({...f.ctx(p),input});const r=await axeApi({...f.ctx(p),input:{action:'answer',id:input.id,choice:0}});assert.equal(r.player.score,0);assert.equal(f.get(q.id).score,0);assert.equal(r.axe.total,0);assert.equal(r.player.gold_axes,1);}finally{f.sql.close();}
});
test('a lone player keeps their balance; GM infinity is never redistributed',async()=>{
 for(const gm of [0,1]){const f=fixture();try{const p=f.player('單人或GM',500,gm),other=gm?f.player('一般玩家',10):null,input=f.axe(p);await catchAxe({...f.ctx(p),input});const r=await axeApi({...f.ctx(p),input:{action:'answer',id:input.id,choice:0}});assert.equal(r.player.score,p.score);assert.equal(r.axe.total,0);assert.equal(r.axe.recipientCount,0);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM axe_rewards').get().n,0);if(other)assert.equal(f.get(other.id).score,10);}finally{f.sql.close();}}
});

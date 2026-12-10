import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {accountsApi,accountSession,legacyPlayer} from '../lib/accounts-api.mjs';
import {ACCOUNT_COOKIE,SESSION_MS,hashPassword,verifyPassword,digest,token} from '../lib/account-security.mjs';
const secret='測試 pass12!';
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const name of fs.readdirSync(new URL('../drizzle/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())sql.exec(fs.readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8'));
 class Statement{constructor(text,values=[]){this.text=text;this.values=values;}bind(...values){return new Statement(this.text,values);}async first(){return sql.prepare(this.text).get(...this.values)||null;}async all(){return {results:sql.prepare(this.text).all(...this.values)};}async run(){return sql.prepare(this.text).run(...this.values);}}
 const database={prepare:text=>new Statement(text),async batch(items){sql.exec('BEGIN');try{const out=items.map(s=>sql.prepare(s.text).run(...s.values));sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const publicPlayer=p=>({id:p.id,name:p.name,score:p.score,xp:p.fishing_xp,inventory:p.inventory,equipment:p.equipment,dragonMask:p.dragon_mask,caught:p.caught,isGm:!!p.is_gm});
 const request=(input,cookies='',origin='https://lab.example')=>new Request('https://lab.example/api/account',{method:input?'POST':'GET',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookies},...(input?{body:JSON.stringify(input)}:{})});
 const call=async(input,cookies='',now=1000000)=>{const response=await accountsApi(request(input,cookies),{database,publicPlayer,now});const data=await response.json();return{response,data,cookie:response.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')};};
 const legacy=()=>{const id=crypto.randomUUID(),value=token();sql.prepare(`INSERT INTO players(id,session_hash,name,score,fishing_xp,inventory,equipment,dragon_mask,caught,earned,created_at,updated_at) VALUES(?,?,'舊玩家',12345,6200,'["rod-ruby","hook-silver"]','{"rod":"rod-ruby"}',21,'{"fish:carp":true}',0,1,2)`).run(id,digest(value));return{id,cookie:'angus_player='+value,row:sql.prepare('SELECT * FROM players WHERE id=?').get(id)};};
 return{sql,database,request,call,legacy,publicPlayer};
}
const signup=(name='angler_1')=>({action:'register',username:name,name:'安格斯',password:secret,confirmPassword:secret,recoveryQuestion:'第一隻寵物名字？',recoveryAnswer:'Oreo'});
test('passwords are independently salted, non-reversible hashes and preserve spaces and Unicode',()=>{
 const a=hashPassword(secret),b=hashPassword(secret);assert.notEqual(a,b);assert(!a.includes(secret));assert(verifyPassword(secret,a));assert(!verifyPassword(secret+' ',a));assert(!verifyPassword('wrong',a));assert(!verifyPassword(secret,'broken'));
});
test('registration creates a fresh server-owned character; second-device login restores the same ID and progress',async t=>{
 const f=fixture(t),first=await f.call({...signup(),score:999999,playerId:'stolen'});assert.equal(first.response.status,201);assert.equal(first.data.player.score,0);assert.equal(first.data.player.isGm,false);
 const stored=f.sql.prepare('SELECT * FROM accounts').get();assert.equal(stored.player_id,first.data.player.id);assert.notEqual(stored.password_hash,secret);
 assert.match(first.response.headers.get('Set-Cookie'),/HttpOnly/);assert.match(first.response.headers.get('Set-Cookie'),/Secure/);assert.match(first.response.headers.get('Set-Cookie'),/SameSite=Lax/);
 f.sql.prepare('UPDATE players SET score=7456,fishing_xp=1000,dragon_mask=17 WHERE id=?').run(first.data.player.id);
 const second=await f.call({action:'login',username:'ANGLER_1',password:secret});assert.equal(second.response.status,200);assert.equal(second.data.player.id,first.data.player.id);assert.equal(second.data.player.score,7456);assert.equal(second.data.player.dragonMask,17);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM players').get().n,1);assert.notEqual(first.cookie,second.cookie);
 const oldSession=await accountSession(f.database,f.request(null,first.cookie),1000001);assert.equal(oldSession.id,first.data.player.id);
 assert(!JSON.stringify(first.data).includes('password_hash'));assert(!JSON.stringify(first.data).includes('session_hash'));
});
test('binding rotates the legacy cookie and preserves every gameplay field, identity, ranking and ownership',async t=>{
 const f=fixture(t),old=f.legacy();const preview=await f.call(null,old.cookie);assert.equal(preview.data.mode,'bind');assert.equal(preview.data.player.id,old.id);
 // Legacy cookies cannot authenticate the new game APIs before binding.
 assert.equal(await accountSession(f.database,f.request(null,old.cookie),1000000),null);
 const bound=await f.call({...signup('my_old_role'),action:'bind',playerId:old.id},old.cookie);assert.equal(bound.response.status,201);assert.equal(bound.data.player.id,old.id);
 const after=f.sql.prepare('SELECT * FROM players WHERE id=?').get(old.id);const {session_hash:beforeHash,...before}=old.row,{session_hash:afterHash,...afterData}=after;assert.notEqual(beforeHash,afterHash);assert.deepEqual(afterData,before);
 assert.equal(await legacyPlayer(f.database,f.request(null,old.cookie)),null);assert.equal(f.sql.prepare('SELECT count(*) AS n FROM players').get().n,1);
 const repeat=await f.call({...signup('my_old_role'),action:'bind',playerId:old.id},bound.cookie);assert.equal(repeat.response.status,200);assert.equal(repeat.data.player.id,old.id);
 const fresh=await f.call({action:'login',username:'my_old_role',password:secret});assert.deepEqual(fresh.data.player,bound.data.player);
});
test('a nickname, forged ID, stale cookie or GM cookie cannot claim a player',async t=>{
 const f=fixture(t),old=f.legacy(),other=f.legacy();
 for(const cookies of ['', 'angus_player='+token()]){const r=await f.call({...signup(),action:'bind',playerId:old.id},cookies);assert.equal(r.response.status,409);}
 const wrong=await f.call({...signup(),action:'bind',playerId:other.id},old.cookie);assert.equal(wrong.response.status,409);
 const accidental=await f.call(signup(),old.cookie);assert.equal(accidental.response.status,409);
 const gm=await f.call(signup(),'angus_gm='+token());assert.equal(gm.response.status,409);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM accounts').get().n,0);assert.equal(f.sql.prepare('SELECT score FROM players WHERE id=?').get(old.id).score,12345);
});
test('duplicate usernames and binding races never create extra players or replace a binding',async t=>{
 const f=fixture(t),old=f.legacy();const first=await f.call({...signup(),action:'bind',playerId:old.id},old.cookie);assert.equal(first.response.status,201);
 const duplicate=await f.call(signup('ANGLER_1'));assert.equal(duplicate.response.status,409);
 const other=await f.call({...signup('another_one'),action:'bind',playerId:old.id},old.cookie);assert.equal(other.response.status,409);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM players').get().n,1);assert.equal(f.sql.prepare('SELECT count(*) AS n FROM accounts').get().n,1);
 const retry=await f.call(signup(),first.cookie);assert.equal(retry.response.status,200);
});
test('incorrect and unknown credentials fail equally; logout revokes only this session and expiry is enforced',async t=>{
 const f=fixture(t),a=await f.call(signup()),b=await f.call({action:'login',username:'angler_1',password:secret});
 const wrong=await f.call({action:'login',username:'angler_1',password:'not the real password'}),missing=await f.call({action:'login',username:'unknown_angler',password:secret});assert.equal(wrong.response.status,401);assert.deepEqual(wrong.data,missing.data);
 const logout=await f.call({action:'logout'},a.cookie);assert.equal(logout.response.status,200);assert.match(logout.response.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal(await accountSession(f.database,f.request(null,a.cookie),1000001),null);assert.equal((await accountSession(f.database,f.request(null,b.cookie),1000001)).id,b.data.player.id);
 assert.equal(await accountSession(f.database,f.request(null,b.cookie),1000000+SESSION_MS),null);
});
test('cross-origin submissions and password mismatch are rejected without mutations; repeated failed login is limited',async t=>{
 const f=fixture(t);const blocked=await accountsApi(f.request(signup(),'','https://evil.example'),f);assert.equal(blocked.status,403);
 assert.equal((await f.call({...signup(),confirmPassword:'different'})).response.status,400);assert.equal(f.sql.prepare('SELECT count(*) AS n FROM accounts').get().n,0);
 for(let i=0;i<10;i++)assert.equal((await f.call({action:'login',username:'unknown_1',password:secret})).response.status,401);
 assert.equal((await f.call({action:'login',username:'unknown_1',password:secret})).response.status,429);
});
test('new credentials accept 4 and 12 characters, reject 3 and 13, and require a custom question and answer',async t=>{
 const f=fixture(t);
 for(const [username,password] of [['abc','abcd'],['abcdefghijklm','abcd'],['abcd','abc'],['abcd','abcdefghijklm']]){
  assert.equal((await f.call({...signup(username),password,confirmPassword:password})).response.status,400);
 }
 for(const extra of [{recoveryQuestion:''},{recoveryAnswer:''},{recoveryAnswer:' '.repeat(5)}])assert.equal((await f.call({...signup(),...extra})).response.status,400);
 for(const [username,password] of [['abcd','中文密碼'],['abcdefghijkl','abcdefghijkl']]){
  const r=await f.call({...signup(username),password,confirmPassword:password});assert.equal(r.response.status,201);assert.equal(r.data.account.recoveryConfigured,true);
 }
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
});

test('recovery validates the hashed answer, retains all character data and revokes every old session only for that account',async t=>{
 const f=fixture(t),old=f.legacy(),a=await f.call({...signup(),action:'bind',playerId:old.id},old.cookie);
 const b=await f.call({action:'login',username:'angler_1',password:secret}),other=await f.call(signup('someone_else'));
 const before=f.sql.prepare('SELECT * FROM players WHERE id=?').get(old.id),stored=f.sql.prepare('SELECT * FROM accounts WHERE username=?').get('angler_1');
 assert.notEqual(stored.recovery_answer_hash,'Oreo');assert(verifyPassword('oreo',stored.recovery_answer_hash));
 const q=await f.call({action:'recovery-question',username:'ANGLER_1'});assert.equal(q.response.status,200);assert.deepEqual(q.data,{question:'第一隻寵物名字?'});assert(!JSON.stringify(q.data).includes('Oreo'));
 const reset={action:'recover',username:'angler_1',answer:' OREO ',newPassword:'new123',confirmPassword:'new123'};
 const wrong=await f.call({...reset,answer:'wrong'});assert.equal(wrong.response.status,401);assert.equal(f.sql.prepare('SELECT password_hash FROM accounts WHERE username=?').get('angler_1').password_hash,stored.password_hash);
 assert.equal((await f.call({...reset,confirmPassword:'oops'})).response.status,400);
 const result=await f.call(reset,a.cookie);assert.equal(result.response.status,200);assert.match(result.response.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal(await accountSession(f.database,f.request(null,a.cookie),1000001),null);assert.equal(await accountSession(f.database,f.request(null,b.cookie),1000001),null);
 assert((await accountSession(f.database,f.request(null,other.cookie),1000001)).id);
 assert.equal((await f.call({action:'login',username:'angler_1',password:secret})).response.status,401);
 const logged=await f.call({action:'login',username:'angler_1',password:'new123'});assert.equal(logged.response.status,200);assert.equal(logged.data.player.id,old.id);
 assert.deepEqual(f.sql.prepare('SELECT * FROM players WHERE id=?').get(old.id),before);
 const forged=token();f.sql.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires,auth_version) VALUES(?,?,?,?,0)').run(digest(forged),stored.id,1,10000000);
 assert.equal(await accountSession(f.database,f.request(null,'angus_account='+forged),1000001),null);
});

test('existing long credentials still work; security question setup needs the current password and does not change identity',async t=>{
 const f=fixture(t),a=await f.call(signup()),longName='legacy_long_username',longSecret='legacy password over twelve';
 f.sql.prepare('UPDATE accounts SET username=?,password_hash=?,recovery_question=NULL,recovery_answer_hash=NULL').run(longName,hashPassword(longSecret));
 const logged=await f.call({action:'login',username:longName,password:longSecret});assert.equal(logged.response.status,200);assert.equal(logged.data.account.recoveryConfigured,false);
 const missing=await f.call({action:'recovery-question',username:longName}),unknown=await f.call({action:'recovery-question',username:'nobody'});assert.equal(missing.response.status,400);assert.deepEqual(missing.data,unknown.data);
 const setup={action:'set-recovery',currentPassword:longSecret,recoveryQuestion:'最喜歡哪裡？',recoveryAnswer:'海邊'};
 assert.equal((await f.call(setup)).response.status,401);assert.equal((await f.call({...setup,currentPassword:'wrong'},logged.cookie)).response.status,401);
 assert.equal((await f.call(setup,logged.cookie)).response.status,200);
 const read=await f.call(null,logged.cookie);assert.equal(read.data.recoveryConfigured,true);assert.equal(read.data.player.id,a.data.player.id);assert(!JSON.stringify(read.data).includes('海邊'));
 const next=await f.call({action:'recover',username:longName,answer:'海邊',newPassword:'abcd',confirmPassword:'abcd'});assert.equal(next.response.status,200);
 assert.equal((await f.call({action:'login',username:longName,password:'abcd'})).data.player.id,a.data.player.id);
});

test('recovery attempts are rate limited, cross-origin changes fail and a missing answer has no reset path',async t=>{
 const f=fixture(t),a=await f.call(signup()),reset={action:'recover',username:'angler_1',answer:'wrong',newPassword:'abcd',confirmPassword:'abcd'};
 const denied=await accountsApi(f.request(reset,'','https://evil.example'),f);assert.equal(denied.status,403);
 for(let i=0;i<5;i++)assert.equal((await f.call(reset)).response.status,401);
 assert.equal((await f.call({...reset,answer:'Oreo'})).response.status,429);
 assert.equal((await f.call({action:'login',username:'angler_1',password:secret})).response.status,200);
 assert.equal((await f.call({...reset,answer:'Oreo'},'',1000000+10*60*1000+1)).response.status,200);
 const other=await f.call(signup('no_question'));f.sql.prepare('UPDATE accounts SET recovery_answer_hash=NULL,recovery_question=NULL WHERE player_id=?').run(other.data.player.id);
 assert.equal((await f.call({...reset,username:'no_question',answer:'Oreo'})).response.status,401);
 assert.equal((await f.call({...reset,username:'unknown',answer:'Oreo'})).response.status,401);
});

test('a password reset racing with an old-password login cannot recreate an authorized session',async t=>{
 const f=fixture(t);await f.call(signup());const original=f.database.batch;let intercepted=false;
 f.database.batch=async items=>{
  if(!intercepted&&items.some(s=>s.text.startsWith('INSERT INTO account_sessions')&&s.text.includes('auth_version'))){
   intercepted=true;assert.equal((await f.call({action:'recover',username:'angler_1',answer:'Oreo',newPassword:'next123',confirmPassword:'next123'})).response.status,200);
  }
  return original(items);
 };
 const stale=await f.call({action:'login',username:'angler_1',password:secret});assert.equal(stale.response.status,409);assert(intercepted);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM account_sessions').get().n,0);
 assert.equal((await f.call({action:'login',username:'angler_1',password:'next123'})).response.status,200);
});

test('a changed answer invalidates an in-flight reset without replacing the password or revoking valid sessions',async t=>{
 const f=fixture(t),a=await f.call(signup()),original=f.database.batch;let intercepted=false;
 f.database.batch=async items=>{
  if(!intercepted&&items[0].text.startsWith('UPDATE accounts SET password_hash')){intercepted=true;f.sql.prepare('UPDATE accounts SET recovery_answer_hash=?').run(hashPassword('new answer'));}
  return original(items);
 };
 const stale=await f.call({action:'recover',username:'angler_1',answer:'Oreo',newPassword:'abcd',confirmPassword:'abcd'});assert.equal(stale.response.status,409);
 assert(await accountSession(f.database,f.request(null,a.cookie),1000001));assert.equal((await f.call({action:'login',username:'angler_1',password:secret})).response.status,200);
});

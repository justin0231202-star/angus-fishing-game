import {settleBackgroundFishing} from './background-fishing.mjs';
import {ACCOUNT_COOKIE,LEGACY_COOKIE,SESSION_MS,AccountError,username,password,nickname,recoveryQuestion,recoveryAnswer,token,digest,hashPassword,verifyPassword,DUMMY_HASH,cookieToken,cookie,accountResponse,accountBody} from './account-security.mjs';

export async function accountSession(database,request,now=Date.now()){
 const value=cookieToken(request,ACCOUNT_COOKIE);if(!value)return null;
 return database.prepare(`SELECT p.*,a.id AS account_id,a.username AS account_username,a.recovery_question AS account_question,a.auth_version AS account_auth_version FROM account_sessions s JOIN accounts a ON a.id=s.account_id JOIN players p ON p.id=a.player_id WHERE s.token_hash=? AND s.expires>? AND s.auth_version=a.auth_version AND p.is_gm=0`).bind(digest(value),now).first();
}
export async function legacyPlayer(database,request){
 const value=cookieToken(request,LEGACY_COOKIE);if(!value)return null;
 return database.prepare(`SELECT p.* FROM players p WHERE p.session_hash=? AND p.is_gm=0 AND NOT EXISTS(SELECT 1 FROM accounts a WHERE a.player_id=p.id)`).bind(digest(value)).first();
}
async function limit(database,request,name,action,now){
 const recovery=action==='recover'||action==='set-recovery';
 const keys=[{key:digest('ip:'+action+':'+(request.headers.get('CF-Connecting-IP')||'local')),max:recovery?20:40}];
 if(name)keys.push({key:digest('account:'+action+':'+name),max:recovery?5:10});
 await database.batch([
  database.prepare('DELETE FROM account_attempts WHERE expires<=?').bind(now),
  ...keys.map(k=>database.prepare('INSERT INTO account_attempts(key,attempts,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1').bind(k.key,now+10*60*1000))
 ]);
 for(const k of keys){const row=await database.prepare('SELECT attempts FROM account_attempts WHERE key=?').bind(k.key).first();if(row.attempts>k.max)throw new AccountError('嘗試次數太多，請 10 分鐘後再試。',429);}
}
const accountInfo=row=>({username:row.account_username,recoveryConfigured:!!row.account_question,recoveryQuestion:row.account_question||''});
const changes=result=>Number(result?.meta?.changes??result?.changes??0);
function sessionInsert(database,accountId,session,now,version){return database.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires,auth_version) SELECT ?,id,?,?,? FROM accounts WHERE id=? AND auth_version=?').bind(digest(session),now,now+SESSION_MS,version,accountId,version);}
async function signedIn(database,request,accountId,session,publicPlayer,status=200,clearLegacy=false){
 const row=await database.prepare('SELECT p.*,a.username AS account_username,a.recovery_question AS account_question FROM accounts a JOIN players p ON p.id=a.player_id JOIN account_sessions s ON s.account_id=a.id WHERE a.id=? AND s.token_hash=? AND s.auth_version=a.auth_version').bind(accountId,digest(session)).first();
 if(!row)throw new AccountError('登入狀態已變更，請重新登入。',409);
 return accountResponse({player:publicPlayer(row),account:accountInfo(row)},status,[cookie(request,ACCOUNT_COOKIE,session),...(clearLegacy?[cookie(request,LEGACY_COOKIE,'')]:[])]);
}
export async function accountsApi(request,{database,publicPlayer,now=Date.now()}){
 try{
  const current=await accountSession(database,request,now);
  if(request.method==='GET'){
   if(current)return accountResponse({mode:'login',...accountInfo(current),player:publicPlayer(current)});
   const legacy=await legacyPlayer(database,request);
   return accountResponse(legacy?{mode:'bind',player:publicPlayer(legacy)}:{mode:'register'});
  }
  const input=await accountBody(request),action=input.action;
  if(action==='logout'){
   if(current){await settleBackgroundFishing(database,current.id,now);await database.prepare('UPDATE auto_fishing_sessions SET enabled=0 WHERE player_id=?').bind(current.id).run();}
   const old=cookieToken(request,ACCOUNT_COOKIE);
   if(old)await database.prepare('DELETE FROM account_sessions WHERE token_hash=?').bind(digest(old)).run();
   return accountResponse({ok:true},200,[cookie(request,ACCOUNT_COOKIE,'')]);
  }
  if(!['login','register','bind','recovery-question','recover','set-recovery'].includes(action))throw new AccountError('不支援這個操作。');
  if(cookieToken(request,'angus_gm'))throw new AccountError('請先登出 GM 模式，再登入一般帳號。',409);
  if(action==='set-recovery'){
   if(!current)throw new AccountError('請先登入，再設定安全問題。',401);
   await limit(database,request,current.account_username,action,now);
   const account=await database.prepare('SELECT * FROM accounts WHERE id=?').bind(current.account_id).first();
   if(!account||account.auth_version!==current.account_auth_version)throw new AccountError('請重新登入，再設定安全問題。',401);
   const valid=verifyPassword(password(input.currentPassword,true),account?.password_hash||DUMMY_HASH);
   if(!account||!valid)throw new AccountError('目前密碼不正確。',401);
   const question=recoveryQuestion(input.recoveryQuestion),answer=recoveryAnswer(input.recoveryAnswer);
   const result=await database.prepare('UPDATE accounts SET recovery_question=?,recovery_answer_hash=? WHERE id=? AND auth_version=? AND password_hash=?').bind(question,hashPassword(answer),account.id,account.auth_version,account.password_hash).run();
   if(!changes(result))throw new AccountError('帳號狀態已變更，請重新登入後設定。',409);
   return accountResponse({ok:true,recoveryConfigured:true,recoveryQuestion:question});
  }
  const name=username(input.username,!['register','bind'].includes(action));
  await limit(database,request,name,action,now);
  const account=await database.prepare('SELECT * FROM accounts WHERE username=?').bind(name).first();
  if(action==='recovery-question'){
   if(!account?.recovery_question||!account.recovery_answer_hash)throw new AccountError('無法使用安全問題重設。請確認帳號；尚未設定的玩家需先登入「我的帳號」補設。',400);
   return accountResponse({question:account.recovery_question});
  }
  if(action==='recover'){
   const answer=recoveryAnswer(input.answer);
   const valid=verifyPassword(answer,account?.recovery_answer_hash||DUMMY_HASH);
   if(!account?.recovery_answer_hash||!valid)throw new AccountError('帳號或安全答案不正確。',401);
   const next=password(input.newPassword);
   if(next!==input.confirmPassword)throw new AccountError('兩次輸入的新密碼不一致。');
   // Compare-and-swap and a credential version prevent a concurrent old login
   // from recreating an authenticated session after password reset.
   const results=await database.batch([
    database.prepare('UPDATE accounts SET password_hash=?,auth_version=auth_version+1 WHERE id=? AND auth_version=? AND recovery_answer_hash=?').bind(hashPassword(next),account.id,account.auth_version,account.recovery_answer_hash),
    database.prepare('DELETE FROM account_sessions WHERE account_id=? AND auth_version<? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND auth_version=?)').bind(account.id,account.auth_version+1,account.id,account.auth_version+1)
   ]);
   if(!changes(results[0]))throw new AccountError('帳號狀態已變更，請重新驗證安全問題。',409);
   return accountResponse({ok:true,message:'密碼已重設，請使用新密碼登入。'},200,current?.account_id===account.id?[cookie(request,ACCOUNT_COOKIE,'')]:[]);
  }
  const secret=password(input.password,action==='login');
  if(action==='login'){
   const valid=verifyPassword(secret,account?.password_hash||DUMMY_HASH);
   if(!account||!valid)throw new AccountError('帳號或密碼不正確。',401);
   const session=token(),old=cookieToken(request,ACCOUNT_COOKIE);
   await database.batch([
    database.prepare('DELETE FROM account_sessions WHERE expires<=? OR token_hash=?').bind(now,old?digest(old):''),
    sessionInsert(database,account.id,session,now,account.auth_version),
    database.prepare('DELETE FROM account_attempts WHERE key=?').bind(digest('account:login:'+name))
   ]);
   return await signedIn(database,request,account.id,session,publicPlayer);
  }
  if(secret!==input.confirmPassword)throw new AccountError('兩次輸入的密碼不一致。');
  // Safe retries after a committed registration/binding response was lost.
  if(current){
   if(account?.id===current.account_id&&verifyPassword(secret,account.password_hash))return accountResponse({player:publicPlayer(current),account:accountInfo(current)});
   throw new AccountError('目前已有登入帳號，請先登出再建立另一個帳號。',409);
  }
  if(account)throw new AccountError('這個帳號已被使用，請換一個，或切換至帳號登入。',409);
  const question=recoveryQuestion(input.recoveryQuestion),answer=recoveryAnswer(input.recoveryAnswer);
  const legacy=await legacyPlayer(database,request);
  if(action==='bind'&&(!legacy||input.playerId!==legacy.id))throw new AccountError('無法確認原本角色，請使用還保有原角色 Cookie 的瀏覽器。',409);
  if(action==='register'&&legacy)throw new AccountError('已找到原本角色，請先綁定此角色，或改用已有帳號登入。',409);
  const display=action==='register'?nickname(input.name):legacy.name;
  const accountId=crypto.randomUUID(),playerId=legacy?.id||crypto.randomUUID(),session=token(),passwordHash=hashPassword(secret);
  const statements=[];
  if(action==='register')statements.push(database.prepare("INSERT INTO players(id,session_hash,name,earned,caught,created_at,updated_at,offline_since) VALUES(?,?,?,0,'{}',?,?,?)").bind(playerId,digest(token()),display,now,now,now));
  statements.push(database.prepare(`INSERT INTO accounts(id,username,password_hash,player_id,created_at,recovery_question,recovery_answer_hash) SELECT ?,?,?,p.id,?,?,? FROM players p WHERE p.id=? AND p.is_gm=0${legacy?' AND p.session_hash=?':''} AND NOT EXISTS(SELECT 1 FROM accounts a WHERE a.player_id=p.id)`).bind(accountId,name,passwordHash,now,question,hashPassword(answer),playerId,...(legacy?[legacy.session_hash]:[])));
  // Rotate the legacy credential; no Token, XP, inventory or history field changes.
  statements.push(database.prepare('UPDATE players SET session_hash=? WHERE id=? AND EXISTS(SELECT 1 FROM accounts WHERE id=?)').bind(digest(token()),playerId,accountId));
  statements.push(database.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires) SELECT ?,id,?,? FROM accounts WHERE id=?').bind(digest(session),now,now+SESSION_MS,accountId));
  try{await database.batch(statements);}catch(error){
   if(/UNIQUE|constraint/i.test(String(error.message)))throw new AccountError('帳號或角色已完成綁定，請改用帳號登入。',409);
   throw error;
  }
  return await signedIn(database,request,accountId,session,publicPlayer,201,!!legacy);
 }catch(error){
  if(error instanceof AccountError)return accountResponse({error:error.message,code:error.code},error.status);
  console.error('Account storage request failed');return accountResponse({error:'登入服務暫時無法使用，請稍後重試。'},503);
 }
}

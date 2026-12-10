import {randomBytes,createHash,scryptSync,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';

export const ACCOUNT_COOKIE='angus_account';
export const LEGACY_COOKIE='angus_player';
export const SESSION_MS=30*24*60*60*1000;
export class AccountError extends Error{
 constructor(message,status=400,code='ACCOUNT_ERROR'){super(message);this.status=status;this.code=code;}
}
export function username(value,legacy=false){
 const result=typeof value==='string'?value.trim().toLowerCase():'';
 if(!(legacy?/^[a-z0-9][a-z0-9_]{3,23}$/:/^[a-z0-9][a-z0-9_]{3,11}$/).test(result))throw new AccountError('帳號請使用 4～12 碼英文字母、數字或底線。');
 return result;
}
export function password(value,legacy=false){
 if(typeof value!=='string'||Array.from(value).length<4||Array.from(value).length>(legacy?128:12))throw new AccountError('密碼請使用 4～12 碼。');
 return value;
}
export function recoveryQuestion(value){
 const result=typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/g,' '):'';
 if(!result||Array.from(result).length>80||/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(result))throw new AccountError('請自訂 1～80 個字的安全問題。');
 return result;
}
export function recoveryAnswer(value){
 try{return recoveryQuestion(value).toLowerCase();}
 catch{throw new AccountError('安全答案請使用 1～80 個字。');}
}
export function nickname(value){
 const result=typeof value==='string'?value.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim().replace(/\s+/g,' '):'';
 if(!result||Array.from(result).length>12)throw new AccountError('暱稱請使用 1～12 個字。');return result;
}
export const token=()=>randomBytes(32).toString('hex');
export const digest=value=>createHash('sha256').update(value).digest('hex');
const OPTIONS={N:32768,r:8,p:3,maxmem:64*1024*1024};
// Native scrypt, 32 MiB / r=8 / p=3. No reversible or plaintext passwords.
export function hashPassword(value){
 const salt=randomBytes(16).toString('hex');
 return `scrypt$32768$8$3$${salt}$${scryptSync(value,salt,32,OPTIONS).toString('hex')}`;
}
export function verifyPassword(value,encoded){
 const parts=String(encoded||'').split('$');
 if(parts.length!==6||parts.slice(0,4).join('$')!=='scrypt$32768$8$3'||!/^[a-f0-9]{32}$/.test(parts[4])||!/^[a-f0-9]{64}$/.test(parts[5]))return false;
 return timingSafeEqual(scryptSync(value,parts[4],32,OPTIONS),Buffer.from(parts[5],'hex'));
}
// A structurally valid hash makes unknown-account checks do equal KDF work.
export const DUMMY_HASH='scrypt$32768$8$3$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000';
export function cookieToken(request,key){
 const value=request.headers.get('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1);
 return /^[a-f0-9]{64}$/.test(value||'')?value:null;
}
export function cookie(request,key,value){return `${key}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value?SESSION_MS/1000:0}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
export function accountResponse(value,status=200,cookies=[]){
 const headers=new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 for(const item of cookies)headers.append('Set-Cookie',item);
 return Response.json(value,{status,headers});
}
export async function accountBody(request){
 if(request.method!=='POST')throw new AccountError('不支援這個操作。',405);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw new AccountError('請從登入視窗操作。',415);
 if(request.headers.get('Sec-Fetch-Site')==='cross-site'||request.headers.get('Origin')!==new URL(request.url).origin)throw new AccountError('請從遊戲頁面操作。',403);
 const raw=await request.text();if(raw.length>4096)throw new AccountError('輸入資料太長。',413);
 try{const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw 0;return value;}catch{throw new AccountError('輸入格式不正確。');}
}

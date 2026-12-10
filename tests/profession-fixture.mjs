import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {professionsApi} from '../lib/professions-api.mjs';
import {professionCombat} from '../lib/profession-combat.mjs';
import {professionShop} from '../lib/profession-shop.mjs';
import {TRANSFER_XP} from '../public/professions.mjs';
export const id=()=>crypto.randomUUID();export class InputError extends Error{constructor(m,status=400){super(m);this.status=status;}}
export function fixture(t,now=Date.now()){const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());for(const f of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(fs.readFileSync('drizzle/'+f,'utf8'));
 class S{constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new S(this.q,a);}async first(){return sql.prepare(this.q).get(...this.a)||null;}async all(){return {results:sql.prepare(this.q).all(...this.a)};}async run(){return sql.prepare(this.q).run(...this.a);}}
 const database={prepare:q=>new S(q),async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>sql.prepare(s.q).run(...s.a));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const get=p=>sql.prepare('SELECT * FROM players WHERE id=?').get(p.id||p),publicPlayer=p=>({...p,jobXp:p.job_xp,jobCooldowns:JSON.parse(p.job_cooldowns),fishingXp:p.fishing_xp}),context=p=>({database,player:get(p),publicPlayer,InputError,now});
 const realm=(p,value)=>{sql.prepare('UPDATE players SET realm=? WHERE id=?').run(value,p.id);sql.prepare('UPDATE room_presence SET realm=?,updated_at=? WHERE player_id=?').run(value,now,p.id);};
 const player=(profession='',xp=0)=>{const p={id:id(),client:id()};sql.prepare("INSERT INTO players(id,session_hash,name,score,fishing_xp,profession,job_xp,created_at,updated_at) VALUES(?,?,'釣友',1000000,?,?,?,0,0)").run(p.id,id(),TRANSFER_XP,profession,xp);sql.prepare("INSERT INTO room_presence VALUES(?,?,'sunny','0.5','0.5','0.8','idle',?)").run(p.id,p.client,now);sql.prepare('INSERT INTO player_health VALUES(?,0,0,0)').run(p.id);return p;};
 const call=(p,input)=>professionsApi({...context(p),input}),cast=(p,input,rng=()=>0)=>professionCombat({...context(p),input,rng}),shop=(p,item,input={action:'buy'})=>professionShop({...context(p),item,input});
 const tick=(n=8000)=>{now+=n;sql.prepare('UPDATE room_presence SET updated_at=?').run(now);};
 const fish=(overrides={})=>{const uid=id(),data={kind:'fish',hostile:true,index:19,hp:10000,maxHp:10000,summoned:true,born:now,start:.5,depth:.65,speed:.01,phase:0,...overrides};sql.prepare("INSERT INTO room_fish(realm,slot,uid,data) VALUES('mtk',?,?,?)").run(200+sql.prepare('SELECT COUNT(*) AS n FROM room_fish').get().n,uid,JSON.stringify(data));return uid;};
 const pet=p=>{const pet=id();sql.prepare("INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,created_at) VALUES(?,?,'fish:clownfish','{\"kind\":\"fish\",\"index\":0}',1,0,0)").run(p.id,pet);sql.prepare('INSERT INTO pet_slots VALUES(?,?,0)').run(p.id,pet);return pet;};
 return {sql,database,player,get,realm,call,cast,shop,tick,fish,pet,now:()=>now};
}

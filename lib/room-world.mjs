import {axeAppears,AXE_INTERVAL} from '../public/axe-rules.mjs';
import {GOLD_SWIMMER_CHANCE,SUPER_SWIMMER_CHANCE,ULTRA_SWIMMER_CHANCE,MORRIS_CHANCE,HAMILTON_CHANCE,AKATSUKI_CHANCE} from '../public/engine.mjs';
import {worldPosition} from '../public/world-state.mjs';

const seaAxe=(index,born)=>({kind:'axe',index,born,expires:born+60000,x:.15+Math.random()*.7,depth:.78+Math.random()*.1,phase:Math.random()*Math.PI*2});
async function ensureGmAxe(db,realm,now){
 const index=Math.random()<.5?0:1,f={...seaAxe(index,now),uid:crypto.randomUUID()};
 // One atomic insert makes concurrent viewers share the same axe. Fresh room
 // presence and a live GM session are both required; no GM identity is exposed.
 await db.prepare(`INSERT INTO room_fish(realm,slot,uid,data) SELECT ?,?,?,?
  WHERE EXISTS(SELECT 1 FROM room_presence r JOIN players p ON p.id=r.player_id
   WHERE p.is_gm=1 AND p.realm=r.realm AND r.realm=? AND r.updated_at>?
   AND EXISTS(SELECT 1 FROM gm_sessions s WHERE s.player_id=p.id AND s.expires>?))
  AND NOT EXISTS(SELECT 1 FROM room_fish WHERE realm=? AND slot IN(20,21) AND gone=0)
  ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,owner=NULL,client=NULL,claim=NULL,lease=0,gone=0
  WHERE room_fish.gone>0`).bind(realm,20+index,f.uid,JSON.stringify(f),realm,now-15000,now,realm).run();
}

export async function updateRoomWorld(db,realm,now){
 await db.prepare('INSERT INTO room_clocks(realm,next_at) VALUES(?,?) ON CONFLICT DO NOTHING').bind(realm,now+6000).run();
 await db.prepare("UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE realm=? AND (slot>=15 OR json_extract(data,'$.nuclear')=1) AND gone=0 AND COALESCE(json_extract(data,'$.summoned'),0)=0 AND json_extract(data,'$.expires')<=? AND lease<=?").bind(now,realm,now,now).run();
 const clock=await db.prepare('SELECT next_at FROM room_clocks WHERE realm=?').bind(realm).first();
 if(clock.next_at<=now){
  const rows=(await db.prepare('SELECT slot,gone FROM room_fish WHERE realm=? AND slot>=15').bind(realm).all()).results;
  const available=slot=>!rows.some(r=>r.slot===slot&&(!r.gone||r.gone>now));
  const born=now,spawn=[];
  for(let index=0;index<2;index++)if(available(15+index)){
   const roll=Math.random(),form=roll<GOLD_SWIMMER_CHANCE?'gold':roll<SUPER_SWIMMER_CHANCE?'blue':roll<SUPER_SWIMMER_CHANCE+ULTRA_SWIMMER_CHANCE?'ultra':'normal';
   spawn.push([15+index,{kind:'swimmer',index,form,super:form!=='normal',born,expires:born+28000+Math.random()*8000,entryDir:Math.random()>.5?1:-1,seed:Math.random()*1000,depth:.40+Math.random()*.24,speed:.055+Math.random()*.026,phase:Math.random()*Math.PI*2}]);
  }
  for(const [index,chance] of [MORRIS_CHANCE,HAMILTON_CHANCE].entries())if(available(17+index)&&Math.random()<chance)spawn.push([17+index,{kind:'visitor',index,name:index?'hamilton':'morris',born,expires:born+(index?26000:22000),dir:Math.random()<.5?1:-1,moorX:Math.random()<.5?.25:.73,seed:Math.random()*1000}]);
  if(available(19)){for(const type of ['jiarong','morris'])if(Math.random()<AKATSUKI_CHANCE){spawn.push([19,{kind:'special',index:type==='jiarong'?0:1,type,born,expires:born+5500,seed:Math.random()*1000}]);break;}}
  for(let index=0;index<2;index++)if(available(20+index)&&axeAppears(Math.random()))spawn.push([20+index,seaAxe(index,born)]);
  const statements=spawn.map(([slot,f])=>{f.uid=crypto.randomUUID();return db.prepare(`INSERT INTO room_fish(realm,slot,uid,data) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM room_clocks WHERE realm=? AND next_at=?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,owner=NULL,client=NULL,claim=NULL,lease=0,gone=0 WHERE room_fish.gone>0 AND room_fish.gone<=?`).bind(realm,slot,f.uid,JSON.stringify(f),realm,clock.next_at,now);});
  statements.push(db.prepare('UPDATE room_clocks SET next_at=? WHERE realm=? AND next_at=?').bind(now+AXE_INTERVAL*1000,realm,clock.next_at));await db.batch(statements);
 }
 await ensureGmAxe(db,realm,now);
 const actors=(await db.prepare('SELECT uid,data FROM room_fish WHERE realm=? AND slot>=17 AND slot<=19 AND gone=0').bind(realm).all()).results;
 for(const row of actors){
  const f=JSON.parse(row.data),age=(now-f.born)/1000;
  const beats=f.kind==='special'?[1.8]:f.index===0?[4,10,16]:[];
  for(const beat of beats){
   if(age<beat||age-beat>4)continue;
   const id=`${f.uid}:${beat}`,kind=f.kind==='special'?'special':'net';
   if(await db.prepare('SELECT 1 FROM room_effects WHERE id=?').bind(id).first())continue;
   const targets=(await db.prepare(`SELECT data FROM room_fish WHERE realm=? AND gone=0 AND COALESCE(json_extract(data,'$.hostile'),0)=0 AND slot${kind==='net'?'<15':'<19'}`).bind(realm).all()).results.map(r=>JSON.parse(r.data));
   const data={actor:f,targets:targets.map(t=>({...t,...(t.kind==='fish'?fishPosition(t,now):worldPosition(t,now))})),x:worldPosition(f,now).x};
   const gate='EXISTS(SELECT 1 FROM room_effects WHERE id=? AND applied=0)';
   await db.batch([
    db.prepare('INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING').bind(id,realm,'world',f.kind==='special'?(f.type==='jiarong'?'洨組織-加溶':'洨組織-Morris'):'Morris',kind,JSON.stringify(data),now),
    db.prepare(`UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE realm=? AND gone=0 AND COALESCE(json_extract(data,'$.hostile'),0)=0 AND slot${kind==='net'?'<15':'<19'} AND ${gate}`).bind(now+(kind==='net'?7000:6000),realm,id),
    db.prepare('UPDATE room_effects SET applied=1 WHERE id=?').bind(id)
   ]);
  }
 }
 // Small bounded event history; no per-frame network traffic or growing particle logs.
 await db.prepare('DELETE FROM room_effects WHERE realm=? AND created_at<?').bind(realm,now-60000).run();
}
export function fishPosition(f,now){if(f.kind&&f.kind!=='fish')return worldPosition(f,now);const q=(((f.start+(now-f.born)/1000*f.speed)%2)+2)%2;return {x:.07+.86*(q<1?q:2-q),y:f.depth+Math.sin(now/1700+f.phase)*.018,dir:q<1?1:-1};}

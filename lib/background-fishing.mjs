import {jobCatchXp,JOB_XP_MAX} from '../public/professions.mjs';
import {SPECIES,habitatFish,catchPoints,pickHabitatFish} from '../public/engine.mjs';
import {manualCatchXp,XP_MAX} from '../public/catalog.mjs';
const STEP=20000,MAX_SPAN=8*60*60*1000;
export async function settleBackgroundFishing(db,pid,now=Date.now()){
 const s=await db.prepare('SELECT * FROM auto_fishing_sessions WHERE player_id=? AND enabled=1').bind(pid).first();if(!s)return {catches:0,points:0};
 const p=await db.prepare('SELECT * FROM players WHERE id=?').bind(pid).first();if(!p||p.realm!==s.realm)return {catches:0,points:0};
 const start=s.background?s.settled_at:Math.max(s.settled_at,s.last_seen+15000),end=Math.min(now,s.started_at+MAX_SPAN),ticks=Math.max(0,Math.floor((end-start)/STEP));if(!ticks)return {catches:0,points:0};
 const pool=habitatFish(s.realm);if(!pool.length)return {catches:0,points:0};
 const quest=await db.prepare("SELECT * FROM quests WHERE player_id=? AND state='active'").bind(pid).first(),groups=new Map();let points=0,xp=0,jobXp=0;
 const equipment=JSON.parse(p.equipment||'{}'),record={equipment,inventory:JSON.parse(p.inventory||'[]')};
 for(let i=0;i<ticks;i++){
  const tick=Math.floor((start+i*STEP)/STEP);let seed=tick>>>0;for(const c of pid)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const roll=((Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const index=s.mode==='quest'&&pool.includes(quest?.target)?quest.target:s.mode==='value'?[...pool].sort((a,b)=>SPECIES[b].points-SPECIES[a].points)[0]:pickHabitatFish(s.realm,()=>roll);
  const species=SPECIES[index],weight=Math.round((species.weight[0]+(species.weight[1]-species.weight[0])*roll)*100)/100,amount=catchPoints({kind:'fish',index,weight});
  const g=groups.get(index)||{count:0,best:0};g.count++;g.best=Math.max(g.best,weight);groups.set(index,g);points+=amount;xp+=manualCatchXp(species,record);jobXp+=jobCatchXp(species,true);
 }
 const gate='EXISTS(SELECT 1 FROM auto_fishing_sessions WHERE player_id=? AND client=? AND enabled=1 AND settled_at=? AND last_seen=? AND background=?)',g=[pid,s.client,s.settled_at,s.last_seen,s.background],stmt=(q,...args)=>db.prepare(q).bind(...args);
 const batch=[stmt(`UPDATE players SET score=score+CASE WHEN is_gm=1 THEN 0 ELSE ? END,earned=MAX(0,earned)+?,total=total+?,fishing_xp=CASE WHEN profession='' THEN MIN(?,fishing_xp+?) ELSE fishing_xp END,job_xp=CASE WHEN profession<>'' THEN MIN(${JOB_XP_MAX},job_xp+${jobXp}) ELSE job_xp END,offline_total=offline_total+?,offline_since=${Math.floor(now)},offline_paid=0 WHERE id=? AND realm=? AND ${gate}`,points,points,ticks,XP_MAX,xp,points,pid,s.realm,...g)];
 for(const [index,{count,best}] of groups){const key=SPECIES[index].id,a='$."'+key+'".count',b='$."'+key+'".best';batch.push(stmt(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+?, ?,MAX(COALESCE(json_extract(fish,?),0),?)),caught=json_set(caught,?,json('true')) WHERE id=? AND ${gate}`,a,a,count,b,b,best,'$."fish:'+key+'"',pid,...g));batch.push(stmt(`UPDATE quests SET progress=MIN(goal,progress+?) WHERE player_id=? AND target=? AND state='active' AND ${gate}`,count,pid,index,...g));}
 batch.push(stmt(`UPDATE auto_fishing_sessions SET settled_at=?,catches=catches+?,points=points+?,enabled=CASE WHEN ?>=started_at+? THEN 0 ELSE enabled END WHERE player_id=? AND ${gate}`,start+ticks*STEP,ticks,points,now,MAX_SPAN,pid,...g));const applied=await db.batch(batch),last=applied?.at(-1);return (last?.meta?.changes??last?.changes)?{catches:ticks,points}:{catches:0,points:0};
}
export async function backgroundFishingApi({database:db,player,input,publicPlayer,InputError,now=Date.now()}){
 if(input&&(!/^[a-f0-9-]{36}$/.test(input.client||'')||!/^[a-f0-9-]{36}$/.test(input.id||'')||!['start','stop','background','foreground'].includes(input.action)))throw new InputError('自動釣魚操作不正確。');
 const settled=await settleBackgroundFishing(db,player.id,now);
 if(input){
  if(['start','stop','foreground'].includes(input.action))await db.prepare('UPDATE players SET offline_since=?,offline_paid=0 WHERE id=?').bind(now,player.id).run();
  if(input.action==='start')await db.prepare(`INSERT INTO auto_fishing_sessions(player_id,client,realm,enabled,background,mode,started_at,settled_at,last_seen,last_control) VALUES(?,?,?,1,0,?,?,?,?,?) ON CONFLICT(player_id) DO UPDATE SET client=excluded.client,realm=excluded.realm,enabled=1,background=0,mode=excluded.mode,started_at=excluded.started_at,settled_at=excluded.settled_at,last_seen=excluded.last_seen,catches=0,points=0,last_control=excluded.last_control WHERE auto_fishing_sessions.last_control<>excluded.last_control`).bind(player.id,input.client,player.realm,['near','value','quest'].includes(input.mode)?input.mode:'near',now,now,now,input.id).run();
  if(input.action==='background')await db.prepare('UPDATE auto_fishing_sessions SET background=1,started_at=?,settled_at=?,last_control=? WHERE player_id=? AND client=? AND enabled=1 AND background=0').bind(now,now,input.id,player.id,input.client).run();
  if(input.action==='foreground'||input.action==='stop')await db.prepare('UPDATE auto_fishing_sessions SET enabled=CASE WHEN ? THEN enabled ELSE 0 END,realm=?,background=0,started_at=?,settled_at=?,last_seen=?,last_control=? WHERE player_id=? AND client=?').bind(Number(input.action==='foreground'),player.realm,now,now,now,input.id,player.id,input.client).run();
 }
 const updated=await db.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first(),session=await db.prepare('SELECT enabled,background,mode,catches,points FROM auto_fishing_sessions WHERE player_id=?').bind(player.id).first();return {player:publicPlayer(updated),session,settled};
}
export function touchAutoFishing(db,pid,client,active,now){
 return db.prepare('UPDATE auto_fishing_sessions SET background=0,started_at=?,last_seen=?,settled_at=?,enabled=CASE WHEN ? THEN enabled ELSE 0 END WHERE player_id=? AND (?=0 OR client=?) AND enabled=1').bind(now,now,now,Number(active),pid,Number(active),client);
}

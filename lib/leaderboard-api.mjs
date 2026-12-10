import {fishingLevel} from '../public/xp-equipment.mjs';
import {jobProgress} from '../public/professions.mjs';
export async function levelLeaderboard(database,player){
 const xp=a=>`(${a}.fishing_xp+${a}.job_xp)`;
 const fields=a=>`${a}.id,${a}.name,${a}.realm,${a}.total,${a}.dragon_mask AS dragonMask,${xp(a)} AS fishingXp,${a}.fishing_xp AS baseFishingXp,${a}.job_xp AS jobXp,${a}.profession`;
 const [rows,me]=await Promise.all([
  database.prepare(`SELECT ${fields('p')} FROM players p WHERE p.is_gm=0 ORDER BY ${xp('p')} DESC,p.created_at ASC,p.id ASC LIMIT 20`).all(),
  player&&!player.is_gm?database.prepare(`SELECT ${fields('me')},me.score,
   (SELECT COUNT(*)+1 FROM players p WHERE p.is_gm=0 AND (${xp('p')}>${xp('me')} OR (${xp('p')}=${xp('me')} AND (p.created_at<me.created_at OR (p.created_at=me.created_at AND p.id<me.id))))) AS rank
   FROM players me WHERE me.id=? AND me.is_gm=0`).bind(player.id).first():null
 ]);
 const decorate=row=>({...row,level:fishingLevel(row.fishingXp).level,jobLevel:row.profession?jobProgress(row.jobXp).level:null});
 const board={entries:rows.results.map((p,i)=>({...decorate(p),rank:i+1})),me:me?decorate(me):null};
 // Keep the levels alias for existing level-view clients; neither list exposes balances.
 return {kind:'level',...board,levels:board};
}

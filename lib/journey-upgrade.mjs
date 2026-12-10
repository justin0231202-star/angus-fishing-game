import {JOURNEY_COSTUMES} from '../public/journey-gear.mjs';
// Old complete-look purchases keep all three matching parts. New purchases are
// independent, because this one-time check runs before the shop mutation.
export async function upgradeJourneyOwnership(database,player){
 if(player.journey_split_version===1)return player;
 const owned=new Set(JSON.parse(player.inventory||'[]')),statements=[];
 for(const item of JOURNEY_COSTUMES.filter(i=>owned.has(i.id)))for(const slot of ['hair','rod']){
  const id=`${slot}-journey-${item.look}`;
  statements.push(database.prepare("UPDATE players SET inventory=json_insert(inventory,'$[#]',?) WHERE id=? AND journey_split_version=0 AND EXISTS(SELECT 1 FROM json_each(inventory) WHERE value=?) AND NOT EXISTS(SELECT 1 FROM json_each(inventory) WHERE value=?)").bind(id,player.id,item.id,id));
 }
 statements.push(database.prepare('UPDATE players SET journey_split_version=1 WHERE id=? AND journey_split_version=0').bind(player.id));
 await database.batch(statements);
 return database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first();
}

import {professionById} from '../public/professions.mjs';
export async function professionShop({database,player,input,item,publicPlayer,InputError}){
 if(!['buy','equip'].includes(input.action))throw new InputError('造型操作不正確。',400);
 const stmt=(q,...a)=>database.prepare(q).bind(...a),path='$.'+item.category;
 const row=await stmt('SELECT * FROM players WHERE id=?',player.id).first();
 if(row.profession!==item.profession)throw new InputError(`完成${professionById(item.profession).name}轉職後，才能購買與裝備這套造型。`,403);
 if(input.action==='buy')await stmt(`UPDATE players SET score=score-?,inventory=json_insert(inventory,'$[#]',?),equipment=json_set(equipment,?,?),updated_at=? WHERE id=? AND profession=? AND score>=? AND NOT EXISTS(SELECT 1 FROM json_each(inventory) WHERE value=?)`,item.price,item.id,path,item.id,Date.now(),player.id,item.profession,item.price,item.id).run();
 else await stmt("UPDATE players SET equipment=json_set(equipment,?,?) WHERE id=? AND profession=? AND EXISTS(SELECT 1 FROM json_each(inventory) WHERE value=?)",path,item.id,player.id,item.profession,item.id).run();
 const updated=await stmt('SELECT * FROM players WHERE id=?',player.id).first();
 if(!JSON.parse(updated.inventory||'[]').includes(item.id))throw new InputError(input.action==='buy'?'Token 不足，尚未購買。':'請先購買這個職業造型。',409);
 return {player:publicPlayer(updated)};
}

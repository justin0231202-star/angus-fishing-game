export async function professionTransaction({database,player,input,InputError,condition='1',params=[],changes=[],result={},now=Date.now()}){
 const stmt=(q,...a)=>database.prepare(q).bind(...a),pid=player.id,payload=JSON.stringify(input),gate='EXISTS(SELECT 1 FROM profession_actions WHERE player_id=? AND id=? AND applied=0)';
 const old=await stmt('SELECT * FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
 if(old){if(old.payload!==payload)throw new InputError('請重試原本的職業操作。',409);return JSON.parse(old.result);}
 await database.batch([
 stmt(`INSERT INTO profession_actions(player_id,id,action,payload,result,created_at) SELECT p.id,?,?,?,?,? FROM players p WHERE p.id=? AND ${condition} ON CONFLICT DO NOTHING`,input.id,input.action,payload,JSON.stringify(result),now,pid,...params),
 ...changes.map(([q,...a])=>stmt(q.replaceAll('{gate}',gate),...a,pid,input.id)),
 stmt('UPDATE profession_actions SET applied=1 WHERE player_id=? AND id=? AND applied=0',pid,input.id)
 ]);
 const saved=await stmt('SELECT * FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
 if(!saved)throw new InputError('狀態已更新，或操作條件尚未達成；沒有重複扣款，請同步後重試。',409);
 if(saved.payload!==payload)throw new InputError('請重試原本的職業操作。',409);return JSON.parse(saved.result);
}

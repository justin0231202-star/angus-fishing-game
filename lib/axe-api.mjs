const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const select=`SELECT event_id AS id,axe_index AS axeIndex,actor_name AS name,equipment,choice,total,recipient_count AS recipientCount,applied,presented,created_at AS createdAt FROM axe_events`;
const decode=row=>row?{...row,equipment:JSON.parse(row.equipment),honest:row.choice===row.axeIndex,points:row.applied?(row.choice===row.axeIndex?-row.total:-10000):0}:null;

// Only a leased, server-created sea object can open this story.
export async function catchAxe({database,player,input,publicPlayer,InputError}){
 const s=input.shared;
 if(!validId(input.id)||![0,1].includes(input.index)||!s||![s.uid,s.client,s.claim].every(validId))throw new InputError('斧頭漁獲資料不正確。');
 const prior=await database.prepare(select+' WHERE actor_id=? AND event_id=?').bind(player.id,input.id).first();
 if(prior){
  const source=await database.prepare('SELECT object_uid FROM axe_events WHERE actor_id=? AND event_id=?').bind(player.id,input.id).first();
  if(prior.axeIndex!==input.index||source.object_uid!==s.uid)throw new InputError('請重試原本釣起的斧頭。',409);
  return {player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first()),axe:decode(prior)};
 }
 const now=Date.now(),gate='EXISTS(SELECT 1 FROM axe_events WHERE actor_id=? AND event_id=? AND object_uid=?)';
 await database.batch([
  database.prepare(`INSERT INTO axe_events(actor_id,event_id,object_uid,axe_index,actor_name,equipment,created_at)
   SELECT ?,?,uid,?, ?,?,? FROM room_fish WHERE uid=? AND realm=? AND owner=? AND client=? AND claim=? AND lease>? AND gone=0
   AND json_extract(data,'$.kind')='axe' AND json_extract(data,'$.index')=?
   AND NOT EXISTS(SELECT 1 FROM axe_events WHERE actor_id=? AND presented=0) ON CONFLICT DO NOTHING`)
   .bind(player.id,input.id,input.index,player.name,player.equipment||'{}',now,s.uid,player.realm,player.id,s.client,s.claim,now,input.index,player.id),
  database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND ${gate}`).bind(now+60000,s.uid,player.id,input.id,s.uid),
  database.prepare(`UPDATE players SET caught=json_set(caught,?,json('true'),'$."sea-goddess"',json('true')),updated_at=? WHERE id=? AND ${gate}`)
   .bind('$."axe:'+input.index+'"',now,player.id,player.id,input.id,s.uid)
 ]);
 const encounter=await database.prepare(select+' WHERE actor_id=? AND event_id=?').bind(player.id,input.id).first();
 if(!encounter)throw new InputError('斧頭已脫鉤，或請先完成上一段女神劇情。',409);
 return {player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first()),axe:decode(encounter)};
}

export async function axeApi({database,player,input,publicPlayer,InputError}){
 if(!input){const row=await database.prepare(select+' WHERE actor_id=? AND presented=0 ORDER BY created_at LIMIT 1').bind(player.id).first();return {axe:decode(row)};}
 if(!validId(input.id)||!['answer','finish'].includes(input.action))throw new InputError('女神劇情資料不正確。');
 const original=await database.prepare(select+' WHERE actor_id=? AND event_id=?').bind(player.id,input.id).first();
 if(!original)throw new InputError('請先釣起一把斧頭。',409);
 if(input.action==='finish'){
  if(!original.applied)throw new InputError('請先回答女神。',409);
  await database.prepare('UPDATE axe_events SET presented=1 WHERE actor_id=? AND event_id=? AND applied=1').bind(player.id,input.id).run();
 }else{
  if(![0,1].includes(input.choice))throw new InputError('請選金斧頭或銀斧頭。');
  if(original.applied&&original.choice!==input.choice)throw new InputError('女神已經記住你的回答，不能更換答案。',409);
  const now=Date.now(),gate='EXISTS(SELECT 1 FROM axe_events WHERE actor_id=? AND event_id=? AND applied=0 AND choice=?)';
  const binding=[player.id,input.id,input.choice];
  // Snapshot the current balance and eligible players within one transaction.
  // Integer remainders go to stable player IDs: all shares differ by at most 1.
  await database.batch([
   database.prepare(`UPDATE axe_events SET choice=?,total=CASE WHEN axe_index=? AND (SELECT is_gm FROM players WHERE id=actor_id)=0 AND EXISTS(SELECT 1 FROM players WHERE id<>actor_id AND is_gm=0) THEN MAX(0,(SELECT score FROM players WHERE id=actor_id)) ELSE 0 END,
    recipient_count=CASE WHEN axe_index=? AND (SELECT is_gm FROM players WHERE id=actor_id)=0 THEN (SELECT COUNT(*) FROM players WHERE id<>actor_id AND is_gm=0) ELSE 0 END,resolved_at=?
    WHERE actor_id=? AND event_id=? AND applied=0 AND choice=-1`).bind(input.choice,input.choice,input.choice,now,player.id,input.id),
   database.prepare(`INSERT INTO axe_rewards(actor_id,event_id,target_id,amount)
    SELECT e.actor_id,e.event_id,p.id,CAST(e.total/e.recipient_count AS INTEGER)+CASE WHEN p.rn<=e.total%e.recipient_count THEN 1 ELSE 0 END
    FROM axe_events e CROSS JOIN (SELECT id,ROW_NUMBER() OVER(ORDER BY id) AS rn FROM players WHERE is_gm=0 AND id<>?) p
    WHERE e.actor_id=? AND e.event_id=? AND e.applied=0 AND e.choice=e.axe_index AND e.choice=? AND e.recipient_count>0 ON CONFLICT DO NOTHING`)
    .bind(player.id,...binding),
   database.prepare(`UPDATE players SET score=score+(SELECT amount FROM axe_rewards WHERE actor_id=? AND event_id=? AND target_id=players.id),updated_at=?
    WHERE id IN(SELECT target_id FROM axe_rewards WHERE actor_id=? AND event_id=?) AND is_gm=0 AND ${gate}`).bind(player.id,input.id,now,player.id,input.id,...binding),
   database.prepare(`UPDATE players SET score=score-(SELECT CASE WHEN choice=axe_index THEN total ELSE 10000 END FROM axe_events WHERE actor_id=? AND event_id=?),
    gold_axes=gold_axes+(SELECT CASE WHEN choice=axe_index AND axe_index=0 THEN 1 ELSE 0 END FROM axe_events WHERE actor_id=? AND event_id=?),
    silver_axes=silver_axes+(SELECT CASE WHEN choice=axe_index AND axe_index=1 THEN 1 ELSE 0 END FROM axe_events WHERE actor_id=? AND event_id=?),updated_at=? WHERE id=? AND ${gate}`)
    .bind(player.id,input.id,player.id,input.id,player.id,input.id,now,player.id,...binding),
   database.prepare('UPDATE axe_events SET applied=1 WHERE actor_id=? AND event_id=? AND choice=? AND applied=0').bind(...binding)
  ]);
 }
 const result=await database.prepare(select+' WHERE actor_id=? AND event_id=?').bind(player.id,input.id).first();
 if(input.action==='answer'&&result.choice!==input.choice)throw new InputError('女神已經記住你的回答，請重試原本的答案。',409);
 return {player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first()),axe:decode(result)};
}

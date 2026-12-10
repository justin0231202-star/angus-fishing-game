// One cursor per player prevents duplicate income across tabs and retries.
// Heartbeats tolerate background throttling up to 90 seconds; longer gaps reset.
export async function petIncomeTick(db,pid,now=Date.now()){
 const pet=await db.prepare('SELECT c.id FROM pet_slots s JOIN pet_companions c ON c.player_id=s.player_id AND c.id=s.pet_id JOIN players p ON p.id=s.player_id WHERE s.player_id=? AND c.dead=0 AND c.consumed_at=0 AND p.is_gm=0').bind(pid).first();
 await db.prepare('INSERT INTO pet_income(player_id,pet_id,cursor) VALUES(?,?,?) ON CONFLICT DO NOTHING').bind(pid,pet?.id||null,now).run();
 const row=await db.prepare('SELECT * FROM pet_income WHERE player_id=?').bind(pid).first(),elapsed=Math.max(0,now-row.cursor),eligible=pet&&pet.id===row.pet_id&&elapsed<=90000,seconds=eligible?Math.floor(elapsed/1000):0;
 const cursor=eligible?row.cursor+seconds*1000:Math.max(now,row.cursor);
 const gate='EXISTS(SELECT 1 FROM pet_income WHERE player_id=? AND cursor=? AND pet_id IS ?)',args=[pid,row.cursor,row.pet_id],stmt=(q,...a)=>db.prepare(q).bind(...a);
 const live='EXISTS(SELECT 1 FROM pet_slots s JOIN pet_companions c ON c.player_id=s.player_id AND c.id=s.pet_id JOIN players p ON p.id=s.player_id WHERE s.player_id=? AND c.id=? AND c.dead=0 AND c.consumed_at=0 AND p.is_gm=0)',liveArgs=[pid,pet?.id||''];
 await db.batch([
 stmt(`UPDATE players SET score=MIN(9007199254740991,score+?) WHERE id=? AND is_gm=0 AND ${gate} AND ${live}`,seconds*5,pid,...args,...liveArgs),
 stmt(`UPDATE pet_income SET cursor=?,pet_id=?,total=MIN(9007199254740991,total+CASE WHEN ${live} THEN ? ELSE 0 END) WHERE player_id=? AND ${gate}`,cursor,pet?.id||null,...liveArgs,seconds*5,pid,...args)
 ]);
 return {rate:pet?5:0,total:(await db.prepare('SELECT total FROM pet_income WHERE player_id=?').bind(pid).first()).total};
}

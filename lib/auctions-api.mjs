import {petLoyalty,publicPet,petBusinessCareer} from '../public/pet-rules.mjs';
import {returnNovember17Auctions} from './auction-return-20261117.mjs';
import {ensurePetCollection} from './pets-api.mjs';
import {AUCTION_HOURS,auctionDeadline,auctionIsOpen,auctionEndLabel} from '../public/auction-clock.mjs';
const valid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
export const auctionPetName=snapshot=>publicPet(JSON.parse(snapshot))?.name||'寵物';
export async function settleAuctions(db,now=Date.now()){
 await returnNovember17Auctions(db,now);
 // Upgrade outstanding auctions once, without moving already elapsed deadlines.
 const legacy=(await db.prepare("SELECT id,ends_at FROM pet_auctions WHERE status='active' AND schedule_version=0 ORDER BY ends_at LIMIT 100").all()).results;
 if(legacy.length)await db.batch(legacy.map(a=>db.prepare("UPDATE pet_auctions SET ends_at=?,schedule_version=1 WHERE id=? AND status='active' AND schedule_version=0").bind(a.ends_at<=now?a.ends_at:auctionDeadline(now),a.id)));

 const due=(await db.prepare("SELECT * FROM pet_auctions WHERE status='active' AND ends_at<=? ORDER BY ends_at LIMIT 30").bind(now).all()).results;
 for(const a of due){const p=JSON.parse(a.snapshot),owner=a.bidder||a.owner,key=p.target_key,gate="EXISTS(SELECT 1 FROM pet_auctions WHERE id=? AND status='settling')",g=[a.id],stmt=(s,...v)=>db.prepare(s).bind(...v);
 const batch=[stmt("UPDATE pet_auctions SET status='settling' WHERE id=? AND status='active' AND ends_at<=? AND price=? AND bidder IS ?",a.id,now,a.price,a.bidder)];
 if(a.bidder){batch.push(stmt(`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,wounds,dead,zombie,dueling,loyalty,created_at) SELECT ?,?,?,?,COALESCE((SELECT MAX(ordinal) FROM pet_companions WHERE player_id=? AND target_key=?),0)+1,?,?,?,?,?,?,?,? WHERE ${gate}`,owner,'auction:'+a.id,key,p.target,owner,key,p.xp,p.stage,p.wounds,p.dead,p.zombie,p.dueling,petLoyalty(p),now,...g));
 batch.push(stmt(`UPDATE pet_companions SET business_career=? WHERE player_id=? AND id=? AND ${gate}`,JSON.stringify(petBusinessCareer(p)),owner,'auction:'+a.id,...g));
 batch.push(stmt(`UPDATE players SET score=score+?,updated_at=? WHERE id=? AND ${gate}`,a.price,now,a.seller,...g));
 batch.push(stmt(`UPDATE players SET caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,?,json('true')) WHERE id=? AND ${gate}`,'$.'+JSON.stringify(key),owner,...g));
 }else batch.push(stmt(`UPDATE pet_companions SET consumed_at=0,consumed_by='' WHERE player_id=? AND id=? AND consumed_by=? AND ${gate}`,a.owner,a.pet_id,'auction:'+a.id,...g));
 batch.push(stmt(`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at) SELECT ?,?,?,1,?,?,? WHERE ${gate} ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1,target=excluded.target,last_at=excluded.last_at`,owner,key,p.target,p.realm||'sunny',now,now,...g));
 batch.push(stmt("UPDATE pet_auctions SET status=?,settled_at=? WHERE id=? AND status='settling'",a.bidder?'sold':'returned',now,a.id));await db.batch(batch);
 }
}
export async function auctionsApi({database:db,player,input=null,query=new URLSearchParams(),publicPlayer,InputError,now=Date.now(),rng=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296}){
 const stmt=(s,...v)=>db.prepare(s).bind(...v),fresh=async()=>publicPlayer(await stmt('SELECT * FROM players WHERE id=?',player.id).first());
 await settleAuctions(db,now);
 if(!input){
 if(query.get('mode')==='targets'){
  const search=(query.get('search')||'').slice(0,40),owner=query.get('owner');
  if(owner){const user=await stmt('SELECT id,name FROM players WHERE id=? AND is_gm=0',owner).first();if(!user)throw new InputError('找不到玩家。',404);await ensurePetCollection(db,owner);const rows=(await stmt('SELECT * FROM pet_companions WHERE player_id=? AND consumed_at=0 AND dead=0 ORDER BY created_at DESC LIMIT 100',owner).all()).results;return {owner:user,pets:rows.map(publicPet)};}
  return {players:(await stmt('SELECT id,name FROM players WHERE is_gm=0 AND instr(name,?)>0 ORDER BY name,id LIMIT 40',search).all()).results};
 }
 const offset=Math.max(0,Math.min(100000,Number(query.get('offset'))||0));const rows=(await stmt("SELECT pet_auctions.* FROM pet_auctions WHERE status='active' OR seller=? OR owner=? OR bidder=? ORDER BY CASE WHEN status='active' THEN 0 ELSE 1 END,ends_at DESC LIMIT 41 OFFSET ?",player.id,player.id,player.id,offset).all()).results;
 return {now,player:await fresh(),hasMore:rows.length>40,auctions:rows.slice(0,40).map(a=>({id:a.id,isSeller:a.seller===player.id,seller_name:'匿名者',owner_name:a.owner_name,ends_at:a.ends_at,price:a.price,bidder_name:a.bidder_name,status:a.status,pet:publicPet(JSON.parse(a.snapshot))}))};
 }
 if(!valid(input.id)||!['sell','bid'].includes(input.action))throw new InputError('競標資料不正確。');
 const payload=JSON.stringify(input.action==='sell'?{action:'sell',owner:input.owner,petId:input.petId}:{action:'bid',auctionId:input.auctionId,amount:input.amount});
 const prev=await stmt('SELECT payload,result FROM auction_actions WHERE player_id=? AND id=? AND applied=1',player.id,input.id).first();if(prev){if(prev.payload!==payload)throw new InputError('請重試原本的操作。',409);return {player:await fresh(),ok:true,sale:JSON.parse(prev.result||'{}')};}
 const gate='EXISTS(SELECT 1 FROM auction_actions WHERE player_id=? AND id=? AND applied=0)',args=[player.id,input.id];
 if(input.action==='sell'){
  const owner=await stmt('SELECT id,name,realm FROM players WHERE id=? AND is_gm=0',input.owner||'').first();if(!owner)throw new InputError('找不到可選擇的玩家。',404);
  await ensurePetCollection(db,owner.id);const pet=await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0 AND dead=0',owner.id,input.petId||'').first();if(pet?.company_job)throw new InputError('寵物正在公司任職，不能販賣，沒有消耗卡片。',409);if(!pet)throw new InputError('寵物已被上架、消耗或陣亡，沒有消耗卡片。',409);
  const loyalty=petLoyalty(pet),chance=owner.id===player.id?100:100-loyalty,result={success:rng()*100<chance,loyalty,chance};
  const saleGate=gate.replace('applied=0',"applied=0 AND json_extract(result,'$.success')=1"),snapshot=JSON.stringify({...pet,loyalty,realm:owner.realm});
  await db.batch([
   stmt(`INSERT INTO auction_actions(player_id,id,payload,result,created_at) SELECT p.id,?,?,?,? FROM players p JOIN pet_companions c ON c.player_id=? AND c.id=? WHERE p.id=? AND (p.pet_sale_cards>0 OR p.is_gm=1) AND c.consumed_at=0 AND c.dead=0 AND c.xp=? AND c.stage=? AND c.wounds=? AND c.zombie=? AND c.loyalty IS ? AND EXISTS(SELECT 1 FROM aquarium_captures WHERE player_id=c.player_id AND target_key=c.target_key AND count>0) ON CONFLICT DO NOTHING`,input.id,payload,JSON.stringify(result),now,owner.id,pet.id,player.id,pet.xp,pet.stage,pet.wounds,pet.zombie,pet.loyalty??null),
   stmt(`INSERT INTO pet_auctions(id,seller,seller_name,owner,owner_name,pet_id,snapshot,created_at,ends_at,schedule_version) SELECT ?,?,?,?,?,?,?,?,?,1 WHERE ${saleGate}`,input.id,player.id,'匿名者',owner.id,owner.name,pet.id,snapshot,now,auctionDeadline(now),...args),
   stmt(`UPDATE pet_companions SET consumed_at=?,consumed_by=? WHERE player_id=? AND id=? AND ${saleGate}`,now,'auction:'+input.id,owner.id,pet.id,...args),
   stmt(`UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND ${saleGate}`,owner.id,pet.id,...args),
   stmt(`UPDATE aquarium_captures SET count=count-1 WHERE player_id=? AND target_key=? AND ${saleGate}`,owner.id,pet.target_key,...args),
   stmt(`UPDATE players SET pet_sale_cards=CASE WHEN is_gm=1 THEN pet_sale_cards ELSE pet_sale_cards-1 END WHERE id=? AND ${gate}`,player.id,...args),
   stmt(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'auction',?,?,? WHERE ${saleGate} ON CONFLICT DO NOTHING`,owner.id,input.id,`匿名者使用寵物販賣卡，將你的寵物「${publicPet(pet).name}」上架競標。截止 ${auctionEndLabel(auctionDeadline(now))}，請到寵物競標區查看。`,now,...args),
   stmt('UPDATE auction_actions SET applied=1 WHERE player_id=? AND id=?',...args)
  ]);
 }else{
  if(!auctionIsOpen(now))throw new InputError(`目前暫停出價。開放時間為${AUCTION_HOURS}。`,409);
  const a=await stmt("SELECT * FROM pet_auctions WHERE id=? AND status='active' AND ends_at>?",input.auctionId||'',now).first();if(!a)throw new InputError('競標已結束。',409);
  const amount=input.amount;if(!Number.isSafeInteger(amount)||amount>1000000000000||!(a.price===0?amount===500:[100,1000,10000].includes(amount-a.price)))throw new InputError('起標 500；每標加 100、1,000 或 10,000。出價已變動時請重新整理。',409);
  if(a.seller===player.id)throw new InputError('不能競標自己上架的寵物。',409);
  const charge=amount-(a.bidder===player.id?a.price:0);
  await db.batch([
   stmt(`INSERT INTO auction_actions(player_id,id,payload,created_at) SELECT p.id,?,?,? FROM players p JOIN pet_auctions a ON a.id=? WHERE p.id=? AND (p.is_gm=1 OR p.score>=?) AND a.status='active' AND a.ends_at>? AND a.price=? AND COALESCE(a.bidder,'')=? ON CONFLICT DO NOTHING`,input.id,payload,now,a.id,player.id,charge,now,a.price,a.bidder||''),
   stmt(`UPDATE players SET score=score-? WHERE id=? AND is_gm=0 AND ${gate}`,charge,player.id,...args),
   ...(a.bidder&&a.bidder!==player.id?[stmt(`UPDATE players SET score=score+? WHERE id=? AND is_gm=0 AND ${gate}`,a.price,a.bidder,...args)]:[]),
   stmt(`UPDATE pet_auctions SET price=?,bidder=?,bidder_name=? WHERE id=? AND ${gate}`,amount,player.id,player.is_gm?'神祕訪客':player.name,a.id,...args),
   stmt('UPDATE auction_actions SET applied=1 WHERE player_id=? AND id=?',...args)
  ]);
 }
 const done=await stmt('SELECT payload,result FROM auction_actions WHERE player_id=? AND id=? AND applied=1',...args).first();if(!done)throw new InputError('庫存、Token、寵物狀態或出價已改變；未執行此操作。',409);if(done.payload!==payload)throw new InputError('請重試原本的操作。',409);return {player:await fresh(),ok:true,sale:JSON.parse(done.result||'{}')};
}

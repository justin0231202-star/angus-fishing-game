import {SUPPLY_COLUMNS,SHOP_ITEMS} from '../public/catalog.mjs';
import {publicPet,petLoyalty,petBusinessCareer} from '../public/pet-rules.mjs';
import {readPets} from './pets-api.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export const tradeItems=()=>SHOP_ITEMS.filter(i=>i.consumable&&SUPPLY_COLUMNS[i.id]&&!i.locked&&!i.purchaseLocked).map(i=>({id:i.id,name:i.name,column:SUPPLY_COLUMNS[i.id]}));
export async function playerTrading({database:db,player,input,publicPlayer,InputError,now=Date.now()}){
 const pid=player.id,stmt=(q,...a)=>db.prepare(q).bind(...a);let outcome=null;
 if(input){
  if(player.is_gm)throw new InputError('GM 不參與玩家交易。',403);
  if(!/^[a-f0-9-]{36}$/.test(input.id||'')||!['list','buy','cancel'].includes(input.action))throw new InputError('交易資料不正確。');
  const old=await stmt('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
  if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本交易。',409);outcome=JSON.parse(old.result);}
  else if(input.action==='list'){
   if(!Number.isSafeInteger(input.price)||input.price<1||!Number.isSafeInteger(input.quantity)||input.quantity<1)throw new InputError('售價與數量需為正整數。');
   const item=tradeItems().find(i=>i.id===input.item);let snapshot='{}',condition='p.is_gm=0',params=[],changes=[];
   if(input.kind==='item'&&item){condition+=` AND p.${item.column}>=?`;params.push(input.quantity);changes.push([`UPDATE players SET ${item.column}=${item.column}-? WHERE id=? AND {gate}`,input.quantity,pid]);}
   else if(input.kind==='pet'&&input.quantity===1){
    const pet=await stmt('SELECT * FROM pet_companions WHERE player_id=? AND id=? AND consumed_at=0',pid,input.item).first();if(!pet||pet.dead||pet.company_job)throw new InputError('只能上架自己的存活寵物。',409);snapshot=JSON.stringify({...pet,loyalty:petLoyalty(pet)});
    condition+=' AND EXISTS(SELECT 1 FROM pet_companions c WHERE c.player_id=p.id AND c.id=? AND consumed_at=0 AND dead=0 AND xp=? AND stage=? AND wounds=? AND zombie=? AND loyalty IS ?) AND EXISTS(SELECT 1 FROM aquarium_captures WHERE player_id=p.id AND target_key=? AND count>0)';params.push(pet.id,pet.xp,pet.stage,pet.wounds,pet.zombie,pet.loyalty,pet.target_key);
    changes.push(['UPDATE pet_companions SET consumed_at=?,consumed_by=? WHERE player_id=? AND id=? AND {gate}',now,'trade:'+input.id,pid,pet.id],['UPDATE pet_slots SET pet_id=NULL WHERE player_id=? AND pet_id=? AND {gate}',pid,pet.id],['UPDATE aquarium_captures SET count=count-1 WHERE player_id=? AND target_key=? AND {gate}',pid,pet.target_key]);
   }else throw new InputError('請選擇可交易道具或寵物。');
   changes.push(["INSERT INTO player_trade_offers(id,seller,kind,item,quantity,price,snapshot,created_at) SELECT ?,?,?,?,?,?,?,? WHERE {gate}",input.id,pid,input.kind,input.item,input.quantity,input.price,snapshot,now]);
   outcome=await professionTransaction({database:db,player,input,InputError,now,condition,params,changes,result:{message:'已上架；物品已交由交易所保管，可隨時取消取回。'}});
  }else{
   const offer=await stmt("SELECT * FROM player_trade_offers WHERE id=? AND status='open'",input.offerId||'').first();if(!offer)throw new InputError('商品已成交或下架。',409);
   const cancel=input.action==='cancel';if(cancel?offer.seller!==pid:offer.seller===pid)throw new InputError('不能操作這筆交易。',403);
   const recipient=cancel?offer.seller:pid,item=tradeItems().find(i=>i.id===offer.item),pet=offer.kind==='pet'?JSON.parse(offer.snapshot):null;
   let condition="p.is_gm=0 AND EXISTS(SELECT 1 FROM player_trade_offers WHERE id=? AND status='open')",params=[offer.id],changes=[];
   if(!cancel){condition+=' AND p.score>=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=0 AND score<=?)';params.push(offer.price,offer.seller,Number.MAX_SAFE_INTEGER-offer.price);changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',offer.price,pid],['UPDATE players SET score=score+? WHERE id=? AND {gate}',offer.price,offer.seller]);}
   if(item){condition+=` AND p.${item.column}<=?`;params.push(Number.MAX_SAFE_INTEGER-offer.quantity);changes.push([`UPDATE players SET ${item.column}=${item.column}+? WHERE id=? AND {gate}`,offer.quantity,recipient]);}
   else if(pet){
    if(cancel)changes.push(["UPDATE pet_companions SET consumed_at=0,consumed_by='' WHERE player_id=? AND id=? AND {gate}",recipient,pet.id]);
    else changes.push([`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,xp,stage,wounds,dead,zombie,dueling,loyalty,created_at) SELECT ?,?,?,?,COALESCE((SELECT MAX(ordinal) FROM pet_companions WHERE player_id=? AND target_key=?),0)+1,?,?,?,?,?,?,?,? WHERE {gate}`,recipient,'trade:'+offer.id,pet.target_key,pet.target,recipient,pet.target_key,pet.xp,pet.stage,pet.wounds,pet.dead,pet.zombie,pet.dueling,petLoyalty(pet),now]);
    if(!cancel)changes.push(['UPDATE pet_companions SET business_career=? WHERE player_id=? AND id=? AND {gate}',JSON.stringify(petBusinessCareer(pet)),recipient,'trade:'+offer.id]);
    changes.push([`UPDATE players SET caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,?,json('true')) WHERE id=? AND {gate}`, '$.'+JSON.stringify(pet.target_key),recipient]);
    changes.push([`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at) SELECT ?,?,?,1,?,?,? WHERE {gate} ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1,last_at=excluded.last_at`,recipient,pet.target_key,pet.target,player.realm,now,now]);
   }else throw new InputError('商品資料無法辨識。',409);
   changes.push(["UPDATE player_trade_offers SET status=?,buyer=?,closed_at=? WHERE id=? AND {gate}",cancel?'cancelled':'sold',cancel?null:pid,now,offer.id]);
   const message=cancel?'已下架，物品已退回。':`交易完成，支付 ${offer.price.toLocaleString()} Token。`;
   for(const recipientId of new Set([pid,offer.seller]))changes.push(["INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'trade',?,?,? WHERE {gate} ON CONFLICT DO NOTHING",recipientId,input.id,cancel?message:`玩家交易成交：${item?.name||publicPet(pet)?.name}，${offer.price.toLocaleString()} Token。`,now]);
   outcome=await professionTransaction({database:db,player,input,InputError,now,condition,params,changes,result:{message}});
  }
 }
 const fresh=await stmt('SELECT * FROM players WHERE id=?',pid).first(),offers=await stmt("SELECT o.*,p.name seller_name FROM player_trade_offers o JOIN players p ON p.id=o.seller WHERE o.status='open' AND p.is_gm=0 ORDER BY o.created_at DESC").all();
 return {player:publicPlayer(fresh),outcome,items:tradeItems().map(i=>({...i,count:fresh[i.column]||0,column:undefined})),...(await readPets(db,pid)),offers:offers.results.map(o=>({id:o.id,seller:o.seller,sellerName:o.seller_name,kind:o.kind,itemId:o.kind==='item'?o.item:null,name:o.kind==='pet'?publicPet(JSON.parse(o.snapshot))?.name:tradeItems().find(i=>i.id===o.item)?.name,quantity:o.quantity,price:o.price,pet:o.kind==='pet'?publicPet(JSON.parse(o.snapshot)):null}))};
}

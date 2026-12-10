import {nuclearWorldStatements} from './nuclear-world.mjs';
import {NUCLEAR_MODES} from '../public/expansion-rules.mjs';
import {marketSnapshot} from './stocks-api.mjs';
import {createMarketEvent} from './stock-events.mjs';
import {SUPPLY_COLUMNS,GM_GIFT_ITEMS,MAX_PURCHASE_QUANTITY,MAX_GIFT_QUANTITY} from '../public/catalog.mjs';
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const validQuantity=(n,max)=>Number.isSafeInteger(n)&&n>=1&&n<=max;

export async function purchaseSupply({database,player,input,item,publicPlayer,InputError}){
 if(item.locked||item.purchaseLocked)throw new InputError('這項商品尚未開放購買。',409);
 const quantity=input.quantity===undefined?1:input.quantity,column=SUPPLY_COLUMNS[item.id];
 if(!validId(input.id)||!column||!validQuantity(quantity,MAX_PURCHASE_QUANTITY))throw new InputError(`請選擇 1～${MAX_PURCHASE_QUANTITY} 個道具。`);
 const now=Date.now(),total=quantity*item.price;
 const gate='EXISTS(SELECT 1 FROM supply_events WHERE player_id=? AND event_id=? AND applied=0 AND item_id=? AND quantity=?)';
 await database.batch([
  database.prepare(`INSERT INTO supply_events(player_id,event_id,item_id,quantity,total_price,created_at) SELECT id,?,?,?,?,? FROM players WHERE id=? AND score>=? AND (${column}<=1000000000-? OR is_gm=1) ON CONFLICT(player_id,event_id) DO NOTHING`).bind(input.id,item.id,quantity,total,now,player.id,total,quantity),
  database.prepare(`UPDATE players SET score=score-(SELECT total_price FROM supply_events WHERE player_id=? AND event_id=?),${column}=CASE WHEN is_gm=1 THEN ${column} ELSE ${column}+(SELECT quantity FROM supply_events WHERE player_id=? AND event_id=?) END,updated_at=? WHERE id=? AND ${gate}`).bind(player.id,input.id,player.id,input.id,now,player.id,player.id,input.id,item.id,quantity),
  database.prepare('UPDATE supply_events SET applied=1 WHERE player_id=? AND event_id=? AND item_id=? AND quantity=?').bind(player.id,input.id,item.id,quantity)
 ]);
 const event=await database.prepare('SELECT item_id,quantity,total_price FROM supply_events WHERE player_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(!event)throw new InputError('Token 不足以購買全部數量，或道具持有數量已達上限。',409);
 if(event.item_id!==item.id||event.quantity!==quantity)throw new InputError('請重試原本的商品與數量；這筆購買不會重複扣款。',409);
 const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first();
 return {player:publicPlayer(row),purchase:{itemId:event.item_id,quantity:event.quantity,totalPrice:event.total_price}};
}

export async function giftItems({database,player,input,publicPlayer,InputError}){
 if(!player.is_gm)throw new InputError('需要 GM 登入。',403);
 const item=GM_GIFT_ITEMS.find(x=>x.id===input.itemId),quantity=input.quantity;
 if(!validId(input.id)||typeof input.targetId!=='string'||!item||!validQuantity(quantity,item.consumable?MAX_GIFT_QUANTITY:1))throw new InputError(`請選擇玩家、道具與數量；消耗品最多 ${MAX_GIFT_QUANTITY} 個，永久造型限 1 件。`);
 const column=SUPPLY_COLUMNS[item.id],now=Date.now();
 const gate='EXISTS(SELECT 1 FROM gm_item_gifts WHERE gm_id=? AND event_id=? AND applied=0 AND item_id=? AND quantity=? AND target_id=?)';
 const bindings=[player.id,input.id,item.id,quantity,input.targetId];
 const condition=column?`${column}<=1000000000-?`:'NOT EXISTS(SELECT 1 FROM json_each(inventory) WHERE value=?)';
 await database.batch([
  database.prepare(`INSERT INTO gm_item_gifts(gm_id,event_id,target_id,target_name,item_id,quantity,created_at) SELECT ?,?,id,name,?,?,? FROM players WHERE id=? AND is_gm=0 AND ${condition} ON CONFLICT(gm_id,event_id) DO NOTHING`).bind(player.id,input.id,item.id,quantity,now,input.targetId,column?quantity:item.id),
  column?database.prepare(`UPDATE players SET ${column}=${column}+?,updated_at=? WHERE id=? AND is_gm=0 AND ${gate}`).bind(quantity,now,input.targetId,...bindings):database.prepare(`UPDATE players SET inventory=json_insert(inventory,'$[#]',?),updated_at=? WHERE id=? AND is_gm=0 AND ${gate}`).bind(item.id,now,input.targetId,...bindings),
  database.prepare(`UPDATE gm_item_gifts SET applied=1 WHERE gm_id=? AND event_id=? AND item_id=? AND quantity=? AND target_id=?`).bind(...bindings)
 ]);
 const gift=await database.prepare('SELECT target_id AS targetId,target_name AS targetName,item_id AS itemId,quantity FROM gm_item_gifts WHERE gm_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(!gift)throw new InputError('找不到可贈送的玩家、對方已擁有此造型，或道具數量已達上限。',409);
 if(gift.targetId!==input.targetId||gift.itemId!==item.id||gift.quantity!==quantity)throw new InputError('請重試原本的玩家、道具與數量，不會重複贈送。',409);
 return {player:publicPlayer(player),itemGift:{...gift,itemName:item.name}};
}

export async function launchNuke({database,player,input,publicPlayer,InputError}){
 if(!validId(input.id)||!NUCLEAR_MODES.some(m=>m.id===(input.mode||'standard')))throw new InputError('核彈發射資料不正確。');
 const prior=await database.prepare('SELECT 1 FROM nuke_events WHERE actor_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(!prior&&await database.prepare("SELECT 1 FROM stock_margin WHERE player_id=? AND side='short' AND status='open' LIMIT 1").bind(player.id).first())throw new InputError('持有未平倉空單時不能發射核彈，請先平倉。',409);
 const now=Date.now(),market=prior?null:await marketSnapshot(database,now);
 let world=[];if(market){const event=createMarketEvent(market.data,{id:player.id+':'+input.id,name:player.is_gm?'神祕訪客':player.name,kind:'nuke',now});world=nuclearWorldStatements(database,player,input,event,now);market.data.news[0].text=event.text;}
 const gate='EXISTS(SELECT 1 FROM nuke_events WHERE actor_id=? AND event_id=? AND applied=0)';
 if(!prior)await database.batch([
  database.prepare(`INSERT INTO nuke_events(actor_id,event_id,actor_name,equipment,created_at) SELECT id,?,CASE WHEN is_gm=1 THEN '神祕訪客' ELSE name END,CASE WHEN is_gm=1 THEN '{}' ELSE equipment END,? FROM players WHERE id=? AND (nukes>0 OR is_gm=1) AND NOT EXISTS(SELECT 1 FROM stock_margin sm WHERE sm.player_id=players.id AND sm.side='short' AND sm.status='open') AND EXISTS(SELECT 1 FROM players p WHERE p.id<>? AND p.is_gm=0) AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?) ON CONFLICT(actor_id,event_id) DO NOTHING`).bind(input.id,now,player.id,player.id,market.revision),
  database.prepare(`INSERT INTO nuke_hits(actor_id,event_id,target_id) SELECT ?,?,id FROM players WHERE id<>? AND is_gm=0 AND ${gate} ON CONFLICT DO NOTHING`).bind(player.id,input.id,player.id,player.id,input.id),
  database.prepare(`UPDATE players SET score=MAX(0,score-50000),updated_at=? WHERE is_gm=0 AND id IN (SELECT target_id FROM nuke_hits WHERE actor_id=? AND event_id=?) AND ${gate}`).bind(now,player.id,input.id,player.id,input.id),
  database.prepare(`UPDATE players SET nukes=CASE WHEN is_gm=1 THEN nukes ELSE nukes-1 END,updated_at=? WHERE id=? AND ${gate}`).bind(now,player.id,player.id,input.id),
  ...world,
  database.prepare(`UPDATE stock_market SET data=?,revision=revision+1 WHERE id='bay' AND ${gate}`).bind(JSON.stringify(market.data),player.id,input.id),
  database.prepare(`UPDATE nuke_events SET victim_count=(SELECT COUNT(*) FROM nuke_hits WHERE actor_id=? AND event_id=?),applied=1 WHERE actor_id=? AND event_id=? AND applied=0`).bind(player.id,input.id,player.id,input.id)
 ]);
 const event=await database.prepare('SELECT actor_name AS name,equipment,victim_count AS victimCount,created_at AS createdAt FROM nuke_events WHERE actor_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(!event)throw new InputError('無法發射：核彈不足、持有未平倉空單、行情已更新，或沒有可攻擊的玩家。',409);
 const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first();
 return {player:publicPlayer(row),nuke:{id:input.id,...event,equipment:JSON.parse(event.equipment),points:-50000}};
}

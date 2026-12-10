import {DAY,TOTAL_SHARES,RAW_COST,companyAssets,companyDay} from '../public/company-rules.mjs';
import {stockSession} from '../public/stock-rules.mjs';
import {commitCompany,settleCompany,companyStrikers,CompanyError,validateCompany,financialDay} from './company-core.mjs';
const int=(n,max=1000000000)=>Number.isSafeInteger(n)&&n>0&&n<=max;
async function requireGoodsDelivery(db, seller) {
 const strikers = await companyStrikers(db, seller);
 if (strikers.length) throw new CompanyError('賣方公司員工罷工中，恢復營運後才能上架或交貨。');
}

export async function companyExchange({db,c,player,input,now}){
 const stmt=(q,...a)=>db.prepare(q).bind(...a),d=c.data,own=c.owner===player.id;
 let changes=[],condition='1',params=[],message='',amount=0;
 if(['subscribe','offer-shares'].includes(input.action)&&(!stockSession(now).open||c.status!=='listed'))throw new CompanyError('玩家股票限上市後、每天 09:00～20:00 交易。');
 switch(input.action){
 case 'subscribe':{
  if(own||!int(input.quantity,d.primary))throw new CompanyError('請輸入可認購股數；董事長不能認購自己的公開發行股。');
  const total=input.quantity*d.ipoPrice;if(!Number.isSafeInteger(total))throw new CompanyError('金額超過精確範圍。');condition='p.score>=?';params=[total];d.primary-=input.quantity;d.cash+=total;amount=total;
  changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',total,player.id],['INSERT INTO company_holdings(company_id,player_id,quantity,cost) SELECT ?,?,?,? WHERE {gate} ON CONFLICT(company_id,player_id) DO UPDATE SET quantity=quantity+excluded.quantity,cost=cost+excluded.cost',c.id,player.id,input.quantity,total],['INSERT INTO company_share_trades VALUES(?,?,?,?,?,?,?) SELECT_PLACEHOLDER',input.id,c.id,player.id,'IPO',input.quantity,d.ipoPrice,now]);message=`認購 ${input.quantity} 股成功，${total} Token 已進入公司。`;break;
 }
 case 'offer-shares':{
  if(!int(input.quantity,TOTAL_SHARES)||!int(input.price))throw new CompanyError('請輸入正整數股數與單價。');const h=await stmt('SELECT * FROM company_holdings WHERE company_id=? AND player_id=?',c.id,player.id).first();if(!h||h.quantity-h.reserved<input.quantity)throw new CompanyError('可出售股數不足。');
  if(own){if(now-d.listedAt<7*DAY)throw new CompanyError('董事長股份上市後鎖定 7 天。');const day=companyDay(now),q=d.founderSales?.day===day?d.founderSales.quantity:0;if(q+input.quantity>50000)throw new CompanyError('董事長每日最多掛賣 5 萬股。');d.founderSales={day,quantity:q+input.quantity};}
  if(input.price<Math.max(1,Math.floor(d.quote*.8))||input.price>Math.max(1,Math.ceil(d.quote*1.2)))throw new CompanyError('掛單單價需在目前參考價 ±20% 內。');
  condition='EXISTS(SELECT 1 FROM company_holdings WHERE company_id=? AND player_id=p.id AND quantity-reserved>=?)';params=[c.id,input.quantity];changes.push(['UPDATE company_holdings SET reserved=reserved+? WHERE company_id=? AND player_id=? AND {gate}',input.quantity,c.id,player.id],["INSERT INTO company_offers(id,company_id,seller,kind,quantity,price,created_at) SELECT ?,?,?,'shares',?,?,? WHERE {gate}",input.id,c.id,player.id,input.quantity,input.price,now]);message='股份已掛單，由其他玩家買入後成交；不由系統回購。';break;
 }
 case 'offer-goods':{
  if(!own||!int(input.quantity,10000)||!int(input.price,1000000)||d.goods<input.quantity)throw new CompanyError('請選擇自己的庫存及有效售價。');
  await requireGoodsDelivery(db, c);
  d.goods-=input.quantity;d.escrowGoods=(d.escrowGoods||0)+input.quantity;
  changes.push(["INSERT INTO company_offers(id,company_id,seller,kind,quantity,price,created_at) SELECT ?,?,?,'goods',?,?,? WHERE {gate}",input.id,c.id,player.id,input.quantity,input.price,now]);message='產品已上架供其他公司採購，成交款歸公司。';break;
 }
 case 'cancel-offer':case 'buy-offer':{
  const o=await stmt("SELECT * FROM company_offers WHERE id=? AND company_id=? AND status='open'",input.offerId||'',c.id).first();if(!o)throw new CompanyError('掛單已成交或取消。');const cancel=input.action==='cancel-offer';
  if(cancel?o.seller!==player.id:o.seller===player.id)throw new CompanyError('不能操作這筆掛單。',403);
  condition="EXISTS(SELECT 1 FROM company_offers WHERE id=? AND status='open')";params=[o.id];
  if(o.kind==='shares'){
   if(!cancel&&(!stockSession(now).open||c.status!=='listed'))throw new CompanyError('股市休市或公司停止交易。');
   if(cancel)changes.push(['UPDATE company_holdings SET reserved=reserved-? WHERE company_id=? AND player_id=? AND {gate}',o.quantity,c.id,player.id]);
   else{
    const total=o.price*o.quantity,h=await stmt('SELECT * FROM company_holdings WHERE company_id=? AND player_id=?',c.id,o.seller).first(),cost=Number(BigInt(h.cost)*BigInt(o.quantity)/BigInt(h.quantity));
    condition+=' AND p.score>=? AND EXISTS(SELECT 1 FROM players WHERE id=? AND score+?<=?) AND EXISTS(SELECT 1 FROM company_holdings WHERE company_id=? AND player_id=? AND quantity=? AND reserved>=? AND cost=?)';params.push(total,o.seller,total,Number.MAX_SAFE_INTEGER,c.id,o.seller,h.quantity,o.quantity,h.cost);
    changes.push(['UPDATE players SET score=score-? WHERE id=? AND {gate}',total,player.id],['UPDATE players SET score=score+? WHERE id=? AND {gate}',total,o.seller],['UPDATE company_holdings SET quantity=quantity-?,reserved=reserved-?,cost=cost-?,realized=realized+? WHERE company_id=? AND player_id=? AND {gate}',o.quantity,o.quantity,cost,total-cost,c.id,o.seller],['INSERT INTO company_holdings(company_id,player_id,quantity,cost) SELECT ?,?,?,? WHERE {gate} ON CONFLICT(company_id,player_id) DO UPDATE SET quantity=quantity+excluded.quantity,cost=cost+excluded.cost',c.id,player.id,o.quantity,total],['INSERT INTO company_share_trades VALUES(?,?,?,?,?,?,?) SELECT_PLACEHOLDER',input.id,c.id,player.id,o.seller,o.quantity,o.price,now]);d.lastTrade={at:now,price:o.price};
   }
  }else{
   if (!cancel) await requireGoodsDelivery(db, c);
   d.escrowGoods=Math.max(0,(d.escrowGoods||0)-o.quantity);
   if(cancel)d.goods+=o.quantity;
   else{
    const mine=await stmt('SELECT id FROM companies WHERE owner=?',player.id).first(),buyer=mine?await settleCompany(db,mine.id,now):null,total=o.quantity*o.price;
    if(!buyer||buyer.id===c.id||buyer.status==='closed'||buyer.data.listing?.state==='delisted'||buyer.data.cursor<Math.floor(now/300000)*300000||buyer.data.cash<total)throw new CompanyError('需要另一家可營運且資金足夠的公司來採購。');
    buyer.data.cash-=total;buyer.data.supplies[c.industry]=(buyer.data.supplies[c.industry]||0)+o.quantity;
    // Player trades never qualify as IPO operating profit; purchases retain conservative cost.
    const premium=total-o.quantity*RAW_COST;buyer.data.retained-=Math.max(0,premium);buyer.data.bookProfit-=premium;buyer.data.qualifiedProfit-=Math.max(0,premium);financialDay(buyer.data,now).expense+=Math.max(0,premium);financialDay(buyer.data,now).qualified-=Math.max(0,premium);
    d.cash+=total;d.bookProfit+=premium;d.retained+=Math.min(0,premium);d.qualifiedProfit+=Math.min(0,premium);financialDay(d,now).revenue+=total;financialDay(d,now).expense+=o.quantity*RAW_COST;financialDay(d,now).qualified+=Math.min(0,premium);validateCompany(buyer.data);
    condition+=' AND EXISTS(SELECT 1 FROM companies WHERE id=? AND revision=?)';params.push(buyer.id,buyer.revision);
    changes.push(['UPDATE companies SET data=?,revision=revision+1 WHERE id=? AND {gate}',JSON.stringify(buyer.data),buyer.id],['INSERT INTO company_ledger(company_id,event,kind,amount,message,created_at) SELECT ?,?,?,?, ?,? WHERE {gate}',buyer.id,input.id,'purchase',-total,`向 ${c.name} 採購 ${o.quantity} 單位營運補給。`,now]);amount=total;
   }
  }
  changes.push(['UPDATE company_offers SET status=? WHERE id=? AND {gate}',cancel?'cancelled':'sold',o.id]);
  for(const recipient of new Set([player.id,o.seller]))changes.push(["INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'company',?,?,? WHERE {gate} ON CONFLICT DO NOTHING",recipient,input.id,`${c.name}：${o.kind==='shares'?'股票':'產品'}掛單${cancel?'已取消':'已成交'}，${o.quantity} 單位，單價 ${o.price}。`,now]);message=cancel?'掛單已取消，庫存／股份已釋放。':'交易完成，雙方已收到通知。';break;
 }
 case 'dividend':{
  if(!own||!int(input.amount)||input.amount>Math.max(0,d.retained)||d.cash-input.amount<1000000)throw new CompanyError('分紅限已實現合格利潤，並須保留至少 100 萬營運資金。');
  const holders=c.status==='listed'?(await stmt('SELECT * FROM company_holdings WHERE company_id=? AND quantity>0',c.id).all()).results:[{player_id:player.id,quantity:1}],total=holders.reduce((n,h)=>n+h.quantity,0);let paid=0;
  const payouts=holders.map(h=>({id:h.player_id,amount:Number(BigInt(input.amount)*BigInt(h.quantity)/BigInt(total))}));paid=payouts.reduce((n,h)=>n+h.amount,0);const encoded=JSON.stringify(payouts);
  changes.push(["UPDATE players SET score=score+COALESCE((SELECT json_extract(value,'$.amount') FROM json_each(?) WHERE json_extract(value,'$.id')=players.id),0) WHERE id IN (SELECT json_extract(value,'$.id') FROM json_each(?)) AND {gate}",encoded,encoded],
   ["INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT json_extract(value,'$.id'),'company',?,?||json_extract(value,'$.amount')||' Token。',? FROM json_each(?) WHERE {gate} ON CONFLICT DO NOTHING",input.id,c.name+' 分紅入帳 ',now,encoded]);

  condition='NOT EXISTS(SELECT 1 FROM players WHERE score>? AND id IN (SELECT player_id FROM company_holdings WHERE company_id=? UNION SELECT ?))';params=[Number.MAX_SAFE_INTEGER-input.amount,c.id,player.id];d.cash-=paid;d.retained-=paid;d.dividends+=paid;amount=-paid;message=`分紅 ${paid} Token，依實際已發行持股分配。`;break;
 }
 default:throw new CompanyError('不支援的交易。',400);
 }
 changes=changes.map(([q,...a])=>[q.replace('INSERT INTO company_share_trades VALUES(?,?,?,?,?,?,?) SELECT_PLACEHOLDER','INSERT INTO company_share_trades SELECT ?,?,?,?,?,?,? WHERE {gate}'),...a]);
 return commitCompany({db,company:c,player,input,now,condition,params,changes,message,amount});
}

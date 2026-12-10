import {STOCKS,STOCK_TICK_MS,STOCK_PRICE_PRECISION_MAX,stockSession} from '../public/stock-rules.mjs';
import {marginClose} from './stock-margin.mjs';
export const OBSERVATION_TICKS=396,FINAL_TICKS=132;
export const listingState=s=>s?.listing?.state||'normal';
export const isDelisted=s=>listingState(s)==='delisted';
export const restrictedListing=s=>['observation','notice','delisted'].includes(listingState(s));
export function ensureListings(data,now){
 for(const s of data.stocks)if(!s.basket&&!STOCKS.find(d=>d.symbol===s.symbol)?.etf){
  s.healthPrice??=Math.max(s.price,s.marginPrice??s.price);
  s.listing??={state:'normal',low10:0,low5:0,recovery:0,remaining:0,startedAt:now,samples:[],marginSamples:[]};
 }
 data.listingVersion=1;
}
export function moveHealthPrice(s,movement){s.healthPrice=Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,(s.healthPrice??s.price)*(1+movement)));}
export function afterOpenTicks(t,count){while(count>0){t+=STOCK_TICK_MS;if(stockSession(t).open)count--;}return t;}
export function listingText(s){
 const l=s?.listing;if(!l)return '';
 if(l.state==='delisted')return `已下市 · 現股清算價 ${l.cashPrice} Token／股；槓桿清算價 ${l.marginPrice}（排除核彈跌幅），由系統結清。`;
 if(l.state==='notice')return `下市預告 · 剩餘 ${l.remaining*5} 個開盤分鐘；到期停止交易並自動清算，停止新增融資／做空。`;
 if(l.state==='observation')return `處置觀察 · 剩餘 ${l.remaining*5} 個開盤分鐘；停止新增融資／做空。股價與健康參考價連續 12 次達 10 Token 可解除（目前 ${l.recovery}/12）。`;
 if(l.state==='warning')return '低價警示 · 股價與健康參考價連續 12 次低於 5 Token 將進入處置。';
 return '正常交易';
}
export function tickListing(data,s,t){
 const l=s.listing;if(!l||isDelisted(s))return null;
 l.samples=[...l.samples,s.price].slice(-12);l.marginSamples=[...l.marginSamples,s.marginPrice??s.price].slice(-12);
 l.low10=s.price<10&&s.healthPrice<10?l.low10+1:0;
 l.low5=s.price<5&&s.healthPrice<5?l.low5+1:0;
 l.recovery=s.price>=10&&s.healthPrice>=10?l.recovery+1:0;
 const before=l.state;
 if(l.state==='notice'){
  if(--l.remaining<=0){l.state='delisted';l.delistedAt=t;l.cashPrice=Math.max(1,Math.round(l.samples.reduce((a,b)=>a+b,0)/l.samples.length));l.marginPrice=Math.max(1,Math.round(l.marginSamples.reduce((a,b)=>a+b,0)/l.marginSamples.length));s.price=l.cashPrice;s.marginPrice=l.marginPrice;delete s.trend;delete s.eventExact;delete s.marginEventExact;}
 }else if(l.state==='observation'){
  if(l.recovery>=12){l.state='normal';l.remaining=0;l.low10=0;l.low5=0;delete l.deadline;}
  else if(--l.remaining<=0){l.state='notice';l.remaining=FINAL_TICKS;l.deadline=afterOpenTicks(t,FINAL_TICKS);}
 }else if(l.low5>=12){l.state='observation';l.remaining=OBSERVATION_TICKS;l.deadline=afterOpenTicks(t,OBSERVATION_TICKS);}
 else if(l.low10>=12)l.state='warning';
 else if(l.recovery>=12)l.state='normal';
 if(l.state===before)return null;
 const text=`${STOCKS.find(d=>d.symbol===s.symbol)?.name||s.symbol}：${listingText(s)}`;
 data.news.unshift({t,text});data.news=data.news.slice(0,60);
 return {symbol:s.symbol,t,id:`listing:${s.symbol}:${t}:${l.state}`,text};
}
class Conflict extends Error{constructor(message,status=409){super(message);this.status=status;}}
// Durable market state freezes the final quotes; each owner is settled exactly once.
// Retried reads resume pending holders without reopening or relisting the company.
export async function settleDelistings(db,market,now){
 const stmt=(q,...a)=>db.prepare(q).bind(...a);
 for(const s of market.data.stocks.filter(isDelisted)){
  const l=s.listing,holders=await stmt('SELECT * FROM stock_positions WHERE symbol=? AND quantity>0',s.symbol).all();
  for(const p of holders.results){
   const id=`delist:${s.symbol}:${l.delistedAt}`,net=p.quantity*l.cashPrice,realized=p.realized+net-p.cost_basis;
   if(![net,realized].every(Number.isSafeInteger))throw new Conflict('下市結算超過精確計算範圍。');
   const gate='EXISTS(SELECT 1 FROM stock_trades WHERE player_id=? AND id=? AND applied=0)',args=[p.player_id,id];
   await db.batch([
    stmt(`INSERT INTO stock_trades(player_id,id,payload,symbol,side,quantity,price,fee,net,cost_delta,created_at)
     SELECT p.id,?,? ,?,'sell',?,?,0,?,?,? FROM players p JOIN stock_positions h ON h.player_id=p.id AND h.symbol=? JOIN stock_market m ON m.id='bay'
     WHERE p.id=? AND m.revision=? AND h.quantity=? AND h.cost_basis=? AND h.realized=? AND p.score+?<=? ON CONFLICT DO NOTHING`,id,JSON.stringify({action:'delist',symbol:s.symbol}),s.symbol,p.quantity,l.cashPrice,net,-p.cost_basis,l.delistedAt,s.symbol,p.player_id,market.revision,p.quantity,p.cost_basis,p.realized,net,Number.MAX_SAFE_INTEGER),
    stmt(`UPDATE players SET score=score+?,updated_at=? WHERE id=? AND ${gate}`,net,now,p.player_id,...args),
    stmt(`UPDATE stock_positions SET quantity=0,cost_basis=0,realized=?,updated_at=? WHERE player_id=? AND symbol=? AND ${gate}`,realized,now,p.player_id,s.symbol,...args),
    stmt(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'stocks',?,?,? WHERE ${gate} ON CONFLICT DO NOTHING`,p.player_id,id,`${STOCKS.find(d=>d.symbol===s.symbol).name} 已下市，${p.quantity} 股按每股 ${l.cashPrice} 清算，入帳 ${net} Token（免現股清算手續費）。`,now,...args),
    stmt('UPDATE stock_trades SET applied=1 WHERE player_id=? AND id=?',...args)
   ]);
  }
  const positions=await stmt("SELECT * FROM stock_margin WHERE symbol=? AND status='open'",s.symbol).all();
  for(const p of positions.results)try{await marginClose({database:db,player:{id:p.player_id},input:{id:`delist-margin:${p.id}`,action:'margin-delist',positionId:p.id},InputError:Conflict,now,market,position:p,price:l.marginPrice,settledAt:l.delistedAt,delisted:true});}catch(e){if(e.status!==409)throw e;}
 }
}

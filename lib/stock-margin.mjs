import {marginPrice} from './margin-price.mjs';
import {stockLock} from './stock-events.mjs';
import {STOCKS,stockFee,stockSession} from '../public/stock-rules.mjs';
import {marginValue} from '../public/stock-margin-rules.mjs';
import {professionTransaction} from './profession-transactions.mjs';
const validId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
export async function marginClose({database,player,input,InputError,now,market,position,forced=false,price,settledAt=now,delisted=false}){
 const v=marginValue(position,price,settledAt),cash=await database.prepare('SELECT score FROM players WHERE id=?').bind(player.id).first();
 if(![v.payout,v.closeFee,v.interest,v.realized,cash.score+v.payout].every(Number.isSafeInteger))throw new InputError('結算金額超過精確計算範圍。',409);
 const result={message:`${STOCKS.find(s=>s.symbol===position.symbol)?.name} ${position.side==='long'?'融資':'做空'}${delisted?'已下市清算':forced?'已強制平倉':'已平倉'}，退回 ${v.payout} Token，本筆損益 ${v.realized} Token。`};
 return professionTransaction({database,player,input,InputError,now,condition:"EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?) AND EXISTS(SELECT 1 FROM stock_margin WHERE id=? AND player_id=p.id AND status='open') AND p.score+?<=?",params:[market.revision,position.id,v.payout,Number.MAX_SAFE_INTEGER],changes:[
  ["UPDATE players SET score=score+?,updated_at=? WHERE id=? AND {gate}",v.payout,now,player.id],
  ["UPDATE stock_margin SET status=?,closed_at=?,close_price=?,close_fee=?,interest=?,payout=?,realized=? WHERE id=? AND {gate}",delisted?'delisted':forced?'liquidated':'closed',settledAt,price,v.closeFee,v.interest,v.payout,v.realized,position.id],
  ["INSERT INTO pet_battle_notices(recipient,actor,event,message,created) SELECT ?,'stocks',?,?,? WHERE {gate} ON CONFLICT DO NOTHING",player.id,input.id,result.message,now]
 ],result});
}
export async function marginOrder({database,player,input,InputError,now,market}){
 if(!validId(input.id)||!Number.isSafeInteger(input.quote)||!['margin-long','margin-short','margin-close'].includes(input.action))throw new InputError('無效的融資／做空操作。');
 const old=await database.prepare('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本交易。',409);return JSON.parse(old.result);}
 if(!stockSession(now).open)throw new InputError('休市中，不能建立或手動平倉。',409);
 if(input.quote!==market.revision)throw new InputError('行情已變更，請更新後再確認交易。',409);
 if(input.action==='margin-close'){
  const p=await database.prepare('SELECT * FROM stock_margin WHERE id=? AND player_id=? AND status=\'open\'').bind(input.positionId||'',player.id).first();if(!p)throw new InputError('找不到可平倉的部位，可能已強制平倉。',409);
  if(market.data.stocks.find(s=>s.symbol===p.symbol)?.listing?.state==='delisted')throw new InputError('股票已下市，由系統清算。',409);
  if(stockLock(market.data,p.symbol))throw new InputError('核彈事件尚未結束，暫停手動平倉。',409);
  return marginClose({database,player,input,InputError,now,market,position:p,price:marginPrice(market.data.stocks.find(s=>s.symbol===p.symbol))});
 }
 const s=market.data.stocks.find(s=>s.symbol===input.symbol),q=input.quantity;
 if(!s||!Number.isSafeInteger(q)||q<1)throw new InputError('請輸入正整數股數。');
 if(['observation','notice','delisted'].includes(s.listing?.state))throw new InputError('處置或下市股票停止新增融資與做空。',409);
 if(stockLock(market.data,s.symbol))throw new InputError('核彈事件尚未結束，暫停融資與做空。',409);
 const amount=q*marginPrice(s),collateral=Math.ceil(amount/2),debt=input.action==='margin-long'?amount-collateral:0,fee=stockFee(amount),charge=collateral+fee;
 if(![amount,collateral,charge].every(Number.isSafeInteger))throw new InputError('金額超過可精確計算範圍。');
 const side=input.action==='margin-long'?'long':'short',result={message:`已${side==='long'?'融資買進':'建立做空'} ${STOCKS.find(d=>d.symbol===s.symbol).name} ${q} 股，保證金 ${collateral}、手續費 ${fee} Token。`};
 return professionTransaction({database,player,input,InputError,now,condition:"p.score>=? AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)",params:[charge,market.revision],changes:[
  ["UPDATE players SET score=score-?,updated_at=? WHERE id=? AND {gate}",charge,now,player.id],
  ["INSERT INTO stock_margin(id,player_id,symbol,side,quantity,entry_price,notional,collateral,debt,entry_fee,created_at) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE {gate}",input.id,player.id,s.symbol,side,q,marginPrice(s),amount,collateral,debt,fee,now]
 ],result});
}
// Each read settles all owners, including offline owners. Intermediate quotes
// generated during catch-up are checked in time order, not just the final price.
export async function settleMarginRisk(database,market,now,paths={}){
 const active=await database.prepare("SELECT * FROM stock_margin WHERE status='open'").all();
 class Conflict extends Error{constructor(m,status=400){super(m);this.status=status;}}
 for(const p of active.results){
  const stock=market.data.stocks.find(s=>s.symbol===p.symbol);if(!stock)continue;
  const end=stock.listing?.delistedAt??now;
  const points=[...(stock.listing?.riskPath||paths[p.symbol]||[]),{t:end,p:marginPrice(stock)}].filter(point=>point.t>=p.created_at&&point.t<=end);
  const hit=points.find(point=>marginValue(p,point.p,point.t).liquidate);if(!hit)continue;
  try{await marginClose({database,player:{id:p.player_id},input:{id:'liquidate:'+p.id,action:'margin-liquidate',positionId:p.id},InputError:Conflict,now,market,position:p,forced:true,price:hit.p,settledAt:hit.t});}catch(e){if(e.status!==409)throw e;}
 }
}
export async function marginInsights(database,playerId,market,now,query){
 const stmt=(q,...a)=>database.prepare(q).bind(...a),dayStart=Math.floor((now+28800000)/86400000)*86400000-28800000;
 const [positions,summary]=await Promise.all([
  stmt("SELECT * FROM stock_margin WHERE player_id=? AND status='open' ORDER BY created_at DESC,id DESC",playerId).all(),
  stmt("SELECT COUNT(CASE WHEN status<>'open' THEN 1 END) total,COALESCE(SUM(realized),0) realized,COALESCE(SUM(entry_fee+COALESCE(close_fee,0)),0) fees,COALESCE(SUM(CASE WHEN closed_at>=? THEN realized ELSE 0 END),0) todayRealized FROM stock_margin WHERE player_id=?",dayStart,playerId).first()
 ]);
 const open=positions.results.map(p=>({...p,...marginValue(p,marginPrice(market.data.stocks.find(s=>s.symbol===p.symbol)),now)}));
 const page=Math.min(Math.max(0,Math.ceil(summary.total/50)-1),Math.max(0,Number.isSafeInteger(Number(query.get('marginPage')))?Number(query.get('marginPage')):0));
 const closed=await stmt("SELECT * FROM stock_margin WHERE player_id=? AND status<>'open' ORDER BY closed_at DESC,id DESC LIMIT 50 OFFSET ?",playerId,page*50).all();
 return {...summary,open,closed:closed.results,page,hasPrevious:page>0,hasNext:(page+1)*50<summary.total,collateral:open.reduce((n,p)=>n+p.collateral,0),equity:open.reduce((n,p)=>n+p.equity,0),unrealized:open.reduce((n,p)=>n+p.unrealized,0)};
}

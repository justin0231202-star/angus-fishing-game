import {marginPrice} from './margin-price.mjs';
import {marginValue} from '../public/stock-margin-rules.mjs';
import {STOCKS,STOCK_TICK_MS} from '../public/stock-rules.mjs';
const PAGE_SIZE=50;
const holdingsCte=`WITH owned AS (SELECT player_id,symbol,quantity FROM stock_positions UNION ALL SELECT player_id,symbol,quantity FROM stock_margin WHERE status='open' AND side='long'), owned_totals AS (SELECT player_id,symbol,SUM(quantity) quantity FROM owned GROUP BY player_id,symbol)`;
const volumeCte=`WITH transactions AS (SELECT player_id,symbol,side,quantity,price,created_at FROM stock_trades WHERE applied=1 UNION ALL SELECT player_id,symbol,CASE WHEN side='long' THEN 'buy' ELSE 'sell' END,quantity,entry_price,created_at FROM stock_margin UNION ALL SELECT player_id,symbol,CASE WHEN side='long' THEN 'sell' ELSE 'buy' END,quantity,close_price,closed_at FROM stock_margin WHERE status<>'open')`;

const pageOf=(value,total)=>Math.min(Math.max(0,Math.ceil(total/PAGE_SIZE)-1),Math.max(0,Number.isSafeInteger(Number(value))?Number(value):0));
const paging=(page,total)=>({page,pageSize:PAGE_SIZE,total,hasPrevious:page>0,hasNext:(page+1)*PAGE_SIZE<total});
export async function stockInsights(db,playerId,symbol,query,now){
 const stmt=(q,...a)=>db.prepare(q).bind(...a),dayStart=Math.floor((now+28800000)/86400000)*86400000-28800000,tickStart=Math.floor(now/STOCK_TICK_MS)*STOCK_TICK_MS;
 // Public aggregates exclude hidden GM accounts. No other player's cash,
 // purchase costs, profits or transaction details are exposed.
 const [holdings,volumes,personal]=await Promise.all([
  stmt(`${holdingsCte} SELECT s.symbol,SUM(s.quantity) AS shares,COUNT(*) AS holders FROM owned_totals s JOIN players p ON p.id=s.player_id WHERE s.quantity>0 AND p.is_gm=0 GROUP BY s.symbol`).all(),
  stmt(`${volumeCte} SELECT t.symbol,SUM(t.quantity) AS totalVolume,
   SUM(CASE WHEN t.created_at>=? THEN t.quantity ELSE 0 END) AS todayVolume,
   SUM(CASE WHEN t.created_at>=? AND t.side='buy' THEN t.quantity ELSE 0 END) AS todayBuyVolume,
   SUM(CASE WHEN t.created_at>=? AND t.side='sell' THEN t.quantity ELSE 0 END) AS todaySellVolume,
   SUM(CASE WHEN t.created_at>=? THEN t.quantity ELSE 0 END) AS fiveMinuteVolume,
   SUM(CASE WHEN t.created_at>=? THEN t.quantity*t.price ELSE 0 END) AS todayTurnover,
   SUM(CASE WHEN t.created_at>=? THEN 1 ELSE 0 END) AS todayTrades
   FROM transactions t JOIN players p ON p.id=t.player_id WHERE p.is_gm=0 AND t.created_at<=? GROUP BY t.symbol`,dayStart,dayStart,dayStart,tickStart,dayStart,dayStart,now).all(),
  stmt(`SELECT COUNT(*) AS total,COALESCE(SUM(fee),0) AS fees,
   COALESCE(SUM(CASE WHEN side='sell' THEN net+cost_delta ELSE 0 END),0) AS realized,
   COALESCE(SUM(CASE WHEN side='sell' AND created_at>=? THEN net+cost_delta ELSE 0 END),0) AS todayRealized
   FROM stock_trades WHERE player_id=? AND applied=1`,dayStart,playerId).first()
 ]);
 const activity=Object.fromEntries(STOCKS.map(s=>{const h=holdings.results.find(r=>r.symbol===s.symbol),v=volumes.results.find(r=>r.symbol===s.symbol);return [s.symbol,{shares:h?.shares||0,holders:h?.holders||0,totalVolume:0,todayVolume:0,todayBuyVolume:0,todaySellVolume:0,fiveMinuteVolume:0,todayTurnover:0,todayTrades:0,...v}];}));
 const total=activity[symbol]?.holders||0,holdersPage=pageOf(query.get('holdersPage'),total),tradesPage=pageOf(query.get('tradesPage'),personal.total);
 const [holders,trades]=await Promise.all([
  stmt(`${holdingsCte} SELECT p.id AS playerId,p.name,s.quantity,SUM(s.quantity) OVER () AS totalShares FROM owned_totals s JOIN players p ON p.id=s.player_id WHERE s.symbol=? AND s.quantity>0 AND p.is_gm=0 ORDER BY s.quantity DESC,p.name,p.id LIMIT ? OFFSET ?`,symbol,PAGE_SIZE,holdersPage*PAGE_SIZE).all(),
  stmt(`SELECT id,symbol,side,quantity,price,fee,net,created_at,
   CASE WHEN side='sell' THEN -cost_delta ELSE NULL END AS allocatedCost,
   CASE WHEN side='sell' THEN net+cost_delta ELSE NULL END AS realizedProfit
   FROM stock_trades WHERE player_id=? AND applied=1 ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`,playerId,PAGE_SIZE,tradesPage*PAGE_SIZE).all()
 ]);
 return {activity,shareholders:{symbol,...paging(holdersPage,total),totalShares:holders.results[0]?.totalShares??activity[symbol]?.shares??0,rows:holders.results.map(({totalShares,...r})=>({...r,percent:totalShares?r.quantity/totalShares*100:0}))},performance:personal,tradeHistory:paging(tradesPage,personal.total),trades:trades.results};
}

// Rank by the exact quote snapshot shown in this response; publish only the name.
export async function stockChampion(db,stocks,now=Date.now()){
 const prices=stocks.flatMap(s=>[s.symbol,s.price]);
 const cash=await db.prepare(`WITH prices(symbol,price) AS (VALUES ${stocks.map(()=>'(?,?)').join(',')}) SELECT p.id,p.name,SUM(s.realized+s.quantity*q.price-s.cost_basis) profit FROM players p JOIN stock_positions s ON s.player_id=p.id JOIN prices q ON q.symbol=s.symbol WHERE p.is_gm=0 GROUP BY p.id,p.name`).bind(...prices).all();
 const scores=new Map(cash.results.map(p=>[p.id,{...p}]));
 const margins=await db.prepare("SELECT m.*,p.name FROM stock_margin m JOIN players p ON p.id=m.player_id WHERE p.is_gm=0 AND m.status='open'").all();
 const closed=await db.prepare("SELECT m.player_id,p.name,SUM(m.realized) profit FROM stock_margin m JOIN players p ON p.id=m.player_id WHERE p.is_gm=0 AND m.status<>'open' GROUP BY m.player_id,p.name").all();
 for(const p of closed.results){const score=scores.get(p.player_id)||{id:p.player_id,name:p.name,profit:0};score.profit+=p.profit;scores.set(p.player_id,score);}
 for(const p of margins.results){const score=scores.get(p.player_id)||{id:p.player_id,name:p.name,profit:0};score.profit+=p.status==='open'?marginValue(p,marginPrice(stocks.find(s=>s.symbol===p.symbol)),now).unrealized:p.realized;scores.set(p.player_id,score);}
 const top=[...scores.values()].sort((a,b)=>b.profit-a.profit||(a.id<b.id?-1:a.id>b.id?1:0))[0];return top?{name:top.name}:null;
}

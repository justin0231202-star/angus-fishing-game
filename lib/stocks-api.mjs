import {ensureListings,moveHealthPrice,tickListing,isDelisted,settleDelistings,listingText} from './stock-delisting.mjs';
import {ensureMarginPrices,moveMarginPrice,marginPrice} from './margin-price.mjs';
import {stockLock,eventMovement,finishEventTick} from './stock-events.mjs';
import {ensureFunds,updateFunds,publicIndex,publicFund} from './stock-funds.mjs';
import {marginOrder,marginInsights,settleMarginRisk} from './stock-margin.mjs';
import {stockTrendMovement} from './stock-trend-movement.mjs';
import {gmStockTrend} from './stock-trends.mjs';
import {gmAdjustStock} from './gm-stocks.mjs';
import {stockInsights,stockChampion} from './stock-insights.mjs';
import {STOCKS,STOCK_PRICE_PRECISION_MAX,STOCK_TICK_MS,STOCK_MAX_ORDER,STOCK_MAX_HOLDING,stockFee,nextStockPrice,stockSession} from '../public/stock-rules.mjs';
import {recordStockPrice,recordFiveMinute,stockChart} from '../public/stock-history.mjs';
const DAY=86400000,dayAt=t=>Math.floor((t+8*3600000)/DAY);
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const goodNews=['獲得新訂單，買氣升溫','研究突破，市場看好','新航線開通，需求增加'];
const badNews=['設備維修，市場觀望','海流干擾，交貨延後','成本上升，賣壓增加'];
function newStock(def,now){const s={symbol:def.symbol,price:def.initial,open:def.initial,day:dayAt(now),listedAt:now,history:[{t:now,p:def.initial}]};recordStockPrice(s,now,s.price);return s;}
function initialMarket(now){const data={version:4,stocks:STOCKS.map(s=>newStock(s,now)),news:[{t:now,text:'海灣交易所開市！26 間公司與 4 檔 ETF 正式掛牌。'}]};ensureFunds(data,now);ensureMarginPrices(data);ensureListings(data,now);return data;}
function upgrade(data,now){
 for(const s of data.stocks){if(!s.candles){for(const point of [...s.history].sort((a,b)=>a.t-b.t))recordStockPrice(s,point.t,point.p);s.listedAt=s.history[0]?.t??now;if(s.high===undefined)recordStockPrice(s,now,s.price);}}
 for(const s of data.stocks)if(!s.candles.five)for(const point of [...s.history].sort((a,b)=>a.t-b.t))recordFiveMinute(s,point.t,point.p);
 for(const def of STOCKS)if(!data.stocks.some(s=>s.symbol===def.symbol))data.stocks.push(newStock(def,now));
 data.version=4;
}
export async function marketSnapshot(db,now=Date.now(),rng=random){
 const tick=Math.floor(now/STOCK_TICK_MS);let riskPaths={};
 let row=await db.prepare("SELECT * FROM stock_market WHERE id='bay'").first();
 if(!row){await db.prepare("INSERT INTO stock_market(id,revision,tick,data) VALUES('bay',1,?,?) ON CONFLICT DO NOTHING").bind(tick,JSON.stringify(initialMarket(now))).run();row=await db.prepare("SELECT * FROM stock_market WHERE id='bay'").first();}
 for(let retry=0;retry<4;retry++){
  const data=JSON.parse(row.data),needsUpgrade=!data.listingVersion||!data.marginPricing||data.version!==4||!data.index||STOCKS.some(def=>!data.stocks.some(s=>s.symbol===def.symbol));
  if(row.tick>=tick&&!needsUpgrade)break;
  if(needsUpgrade){upgrade(data,now);ensureFunds(data,now);ensureMarginPrices(data);ensureListings(data,now);}
  const paths={},transitions=[];
  // Closed hours freeze prices. The first quote of each session is the last
  // close, and its reference remains fixed until the next opening (Taipei).
  for(let k=(data.stocks.some(s=>!isDelisted(s)&&(s.trend?.remaining>0||(s.listing&&s.listing.state!=='normal')||(s.price<10&&s.healthPrice<10)))||(data.events||[]).some(e=>e.remaining>0))?row.tick+1:Math.max(row.tick+1,tick-287);k<=tick;k++){
   if(!(data.stocks.some(s=>!isDelisted(s)&&(s.trend?.remaining>0||(s.listing&&s.listing.state!=='normal')||(s.price<10&&s.healthPrice<10)))||(data.events||[]).some(e=>e.remaining>0)))k=Math.max(k,tick-287);
   const t=k*STOCK_TICK_MS;if(!stockSession(t).open)continue;
   let moved=false;
   for(const s of data.stocks){
    if(isDelisted(s)||s.basket||STOCKS.find(d=>d.symbol===s.symbol)?.etf||t<(s.listedAt??0))continue;
    const opening=s.day!==dayAt(t);
    if(opening){s.open=s.price;s.day=dayAt(t);}
    else if(eventMovement(data,s,t)){moved=true;}
    else if(s.trend?.remaining>0){
     delete s.naturalPriceExact;delete s.naturalMarginExact;
     const movement=stockTrendMovement(s.trend,rng);moveMarginPrice(s,movement);s.price=nextStockPrice(s.price,movement);
     s.trend.remaining--;
    }
    else{
     const newsRoll=rng(),event=newsRoll<.025?1:newsRoll>.975?-1:0;
     const movement=event*.05+(rng()-.5)*.06;
     moveHealthPrice(s,movement);
     s.naturalPriceExact=Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,(s.naturalPriceExact??s.price)*(1+movement)));
     s.naturalMarginExact=Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,(s.naturalMarginExact??marginPrice(s))*(1+movement)));
     s.price=nextStockPrice(s.naturalPriceExact,0);s.marginPrice=nextStockPrice(s.naturalMarginExact,0);
     if(event){const pool=event>0?goodNews:badNews;data.news.unshift({t,text:`${STOCKS.find(x=>x.symbol===s.symbol)?.name||s.symbol}：${pool[Math.min(2,Math.floor(rng()*3))]}。`});data.news=data.news.slice(0,40);}
    }
    if(t>s.listing.startedAt){const transition=tickListing(data,s,t);if(transition)transitions.push(transition);}
    (paths[s.symbol]??=[]).push({t,p:marginPrice(s)});
    if(isDelisted(s))s.listing.riskPath=paths[s.symbol];
    s.history.push({t,p:s.price});s.history=s.history.slice(-72);recordStockPrice(s,t,s.price);
   }
   if(moved)finishEventTick(data,t);
   for(const e of data.events||[])if(e.remaining>0&&e.symbols.every(symbol=>isDelisted(data.stocks.find(s=>s.symbol===symbol))))e.remaining=0;
   ensureFunds(data,t);
   for(const s of updateFunds(data,t))if(s.symbol!=='BAYINDEX')(paths[s.symbol]??=[]).push({t,p:marginPrice(s)});
  }
  if(needsUpgrade)ensureFunds(data,now);
  await db.batch([
   ...(transitions.length?[db.prepare(`INSERT INTO pet_battle_notices(recipient,actor,event,message,created)
    SELECT p.id,'stocks',json_extract(e.value,'$.id'),json_extract(e.value,'$.text'),json_extract(e.value,'$.t') FROM players p,json_each(?) e
    WHERE EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)
    AND (EXISTS(SELECT 1 FROM stock_positions h WHERE h.player_id=p.id AND h.symbol=json_extract(e.value,'$.symbol') AND h.quantity>0) OR EXISTS(SELECT 1 FROM stock_margin h WHERE h.player_id=p.id AND h.symbol=json_extract(e.value,'$.symbol') AND h.status='open')) ON CONFLICT DO NOTHING`).bind(JSON.stringify(transitions),row.revision)]:[]),
   db.prepare("UPDATE stock_market SET revision=revision+1,tick=?,data=? WHERE id='bay' AND revision=?").bind(tick,JSON.stringify(data),row.revision)
  ]);
  const previousRevision=row.revision;row=await db.prepare("SELECT * FROM stock_market WHERE id='bay'").first();
  if(row.revision===previousRevision+1&&row.data===JSON.stringify(data))riskPaths=paths;
 }
 const result={...row,data:JSON.parse(row.data)};await settleMarginRisk(db,result,now,riskPaths);await settleDelistings(db,result,now);return result;
}
function quote(market,symbol,period,before){const selected=market.data.stocks.find(s=>s.symbol===symbol)||market.data.stocks[0];
 return {index:publicIndex(market.data.index),indexChart:stockChart(market.data.index,period),version:market.revision,updatedAt:market.tick*STOCK_TICK_MS,nextAt:(market.tick+1)*STOCK_TICK_MS,
 chart:stockChart(selected,period,before!==null&&before!==undefined&&Number.isSafeInteger(Number(before))?Number(before):null),
 events:(market.data.events||[]).filter(e=>e.remaining>0),stocks:market.data.stocks.map(({candles,trend,basket,eventExact,marginBasket,marginEventExact,naturalPriceExact,naturalMarginExact,healthPrice,listing,...s})=>({...STOCKS.find(c=>c.symbol===s.symbol),...s,listing:listing?{healthReferencePrice:Math.round(healthPrice*100)/100,state:listing.state,remaining:listing.remaining,recovery:listing.recovery,deadline:listing.deadline,delistedAt:listing.delistedAt,cashPrice:listing.cashPrice,marginPrice:listing.marginPrice,text:listingText({listing})}:null,...publicFund({...s,basket},market.data.stocks),lockMinutes:stockLock(market.data,s.symbol),limit:'',change:(s.price-s.open)/s.open*100})),news:market.data.news};}
export async function stocksApi({database:db,player,input=null,query=new URLSearchParams(),publicPlayer,InputError,now=Date.now(),rng=random}){
 const stmt=(q,...a)=>db.prepare(q).bind(...a);
 async function response(market,receipt=null){
  const selected=STOCKS.find(s=>s.symbol===(query.get('symbol')||input?.symbol))?.symbol||STOCKS[0].symbol;
  const [p,positions,insights,champion,margin]=await Promise.all([
   stmt('SELECT * FROM players WHERE id=?',player.id).first(),
   stmt('SELECT symbol,quantity,cost_basis,realized FROM stock_positions WHERE player_id=?',player.id).all(),
   stockInsights(db,player.id,selected,query,now),
   stockChampion(db,market.data.stocks,now),
   marginInsights(db,player.id,market,now,query)
  ]);
  insights.performance.realized+=margin.realized;insights.performance.todayRealized+=margin.todayRealized;insights.performance.fees+=margin.fees;
  return {margin,now,session:stockSession(now),market:quote(market,query.get('symbol')||input?.symbol,query.get('period'),query.get('before')),player:publicPlayer(p),cash:p.score,positions:positions.results,...insights,champion,receipt,...(p.is_gm?{gmTrends:market.data.stocks.map(s=>({symbol:s.symbol,trend:s.trend||null}))}:{})};
 }
 if(['gm-trend','gm-trend-stop'].includes(input?.action)){const adjustment=await gmStockTrend({database:db,player,input,InputError,now,marketSnapshot});return {...await response(await marketSnapshot(db,now,rng)),adjustment};}
 if(['margin-long','margin-short','margin-close'].includes(input?.action)){const market=await marketSnapshot(db,now,rng),marginReceipt=await marginOrder({database:db,player,input,InputError,now,market});return {...await response(await marketSnapshot(db,now,rng)),marginReceipt};}
 if(input?.action==='gm-adjust'){const adjustment=await gmAdjustStock({database:db,player,input,InputError,now,marketSnapshot});return {...await response(await marketSnapshot(db,now,rng)),adjustment};}
 if(!input)return response(await marketSnapshot(db,now,rng));
 if(!validId(input.id)||!['buy','sell'].includes(input.action)||!STOCKS.some(s=>s.symbol===input.symbol)||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>STOCK_MAX_ORDER||!Number.isSafeInteger(input.quote)||input.quote<1)throw new InputError('請選擇股票及正整數股數。');
 const payload=JSON.stringify({action:input.action,symbol:input.symbol,quantity:input.quantity,quote:input.quote});
 const previous=await stmt('SELECT * FROM stock_trades WHERE player_id=? AND id=? AND applied=1',player.id,input.id).first();
 if(previous){if(previous.payload!==payload)throw new InputError('同一筆交易不能變更內容。',409);return response(await marketSnapshot(db,now,rng),previous);}
 if(!stockSession(now).open)throw new InputError('股市休市中：台灣時間每天 09:00～20:00 開放買賣，20:00～翌日 09:00 停止交易。',409);
 const market=await marketSnapshot(db,now,rng),stock=market.data.stocks.find(s=>s.symbol===input.symbol);
 if(market.revision!==input.quote)throw new InputError('行情已更新，請確認新價格再下單。',409);
 if(isDelisted(stock))throw new InputError('股票已下市，停止交易；持股由系統清算。',409);
 const buy=input.action==='buy';
 if(!buy&&stockLock(market.data,stock.symbol))throw new InputError('核彈事件尚未結束，暫停賣出。',409);
 const position=await stmt('SELECT * FROM stock_positions WHERE player_id=? AND symbol=?',player.id,stock.symbol).first();
 const qty=position?.quantity||0,cost=position?.cost_basis||0,realized=position?.realized||0;
 if(buy&&!Number.isSafeInteger(qty+input.quantity))throw new InputError('股數超過可精確計算範圍。',409);
 if(!buy&&qty<input.quantity)throw new InputError('持有股數不足，不能放空。',409);
 const amount=stock.price*input.quantity,fee=stockFee(amount),net=buy?-(amount+fee):amount-fee;
 const costDelta=buy?amount+fee:-Number(BigInt(cost)*BigInt(input.quantity)/BigInt(qty)),newQty=qty+(buy?input.quantity:-input.quantity),newCost=cost+costDelta,newRealized=realized+(buy?0:net+costDelta);
 if(![amount,fee,net,costDelta,newCost,newRealized].every(Number.isSafeInteger))throw new InputError('交易金額超過可精確計算的範圍，請減少股數。',409);
 const gate='EXISTS(SELECT 1 FROM stock_trades WHERE player_id=? AND id=? AND applied=0)',args=[player.id,input.id];
 await db.batch([
  stmt(`INSERT INTO stock_trades(player_id,id,payload,symbol,side,quantity,price,fee,net,cost_delta,created_at)
   SELECT p.id,?,?,?,?,?,?,?,?,?,? FROM players p JOIN stock_market m ON m.id='bay'
   WHERE p.id=? AND m.revision=? AND m.tick=? AND p.score+?>=0 AND p.score+?<=?
   AND COALESCE((SELECT quantity FROM stock_positions WHERE player_id=p.id AND symbol=?),0)=?
   AND COALESCE((SELECT cost_basis FROM stock_positions WHERE player_id=p.id AND symbol=?),0)=?
   AND COALESCE((SELECT realized FROM stock_positions WHERE player_id=p.id AND symbol=?),0)=?
   ON CONFLICT DO NOTHING`,input.id,payload,stock.symbol,input.action,input.quantity,stock.price,fee,net,costDelta,now,player.id,market.revision,market.tick,net,net,Number.MAX_SAFE_INTEGER,stock.symbol,qty,stock.symbol,cost,stock.symbol,realized),
  stmt(`UPDATE players SET score=score+?,updated_at=? WHERE id=? AND ${gate}`,net,now,player.id,...args),
  stmt(`INSERT INTO stock_positions(player_id,symbol,quantity,cost_basis,realized,updated_at) SELECT ?,?,?,?,?,? WHERE ${gate}
   ON CONFLICT(player_id,symbol) DO UPDATE SET quantity=excluded.quantity,cost_basis=excluded.cost_basis,realized=excluded.realized,updated_at=excluded.updated_at`,player.id,stock.symbol,newQty,newCost,newRealized,now,...args),
  stmt('UPDATE stock_trades SET applied=1 WHERE player_id=? AND id=?',...args)
 ]);
 const receipt=await stmt('SELECT * FROM stock_trades WHERE player_id=? AND id=? AND applied=1',...args).first();
 if(!receipt)throw new InputError('Token、持股或行情已改變，未成交；請重新整理後再試。',409);
 if(receipt.payload!==payload)throw new InputError('同一筆交易不能變更內容。',409);
 return response(await marketSnapshot(db,now,rng),receipt);
}

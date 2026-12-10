export const STOCK_PERIODS={five:{label:'5 分 K',keep:264},hour:{label:'時 K',keep:168},day:{label:'日 K',keep:366},month:{label:'月 K',keep:120}};
const SHIFT=8*3600000;
export function candleBucket(t,period){const d=new Date(t+SHIFT);if(period==='month')return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-SHIFT;const size=period==='five'?300000:period==='day'?86400000:3600000;return Math.floor((t+SHIFT)/size)*size-SHIFT;}
export function recordFiveMinute(stock,t,price){
 stock.candles??={};const rows=stock.candles.five??=[],bucket=candleBucket(t,'five');let c=rows.at(-1);
 if(!c||c.t!==bucket){const continuous=c&&t>c.last&&t-c.last<=300000,open=continuous?c.c:price;c={t:bucket,o:open,h:Math.max(open,price),l:Math.min(open,price),c:price,n:continuous?1:0,first:continuous?c.last:t,last:t};rows.push(c);}
 c.h=Math.max(c.h,price);c.l=Math.min(c.l,price);c.c=price;c.n++;c.last=t;stock.candles.five=rows.slice(-STOCK_PERIODS.five.keep);
}
export function recordStockPrice(stock,t,price){
 stock.candles??={hour:[],day:[],month:[]};stock.recordedFrom=Math.min(stock.recordedFrom??t,t);
 if(stock.high===undefined||price>stock.high){stock.high=price;stock.highAt=t;}
 if(stock.low===undefined||price<stock.low){stock.low=price;stock.lowAt=t;}
 recordFiveMinute(stock,t,price);
 for(const [period,{keep}] of Object.entries(STOCK_PERIODS)){
  if(period==='five')continue;
  const rows=stock.candles[period]??=[],bucket=candleBucket(t,period);let c=rows.at(-1);
  if(!c||c.t!==bucket){c={t:bucket,o:price,h:price,l:price,c:price,n:0,first:t,last:t};rows.push(c);}
  c.h=Math.max(c.h,price);c.l=Math.min(c.l,price);c.c=price;c.n++;c.last=t;
  stock.candles[period]=rows.slice(-keep);
 }
}
export function stockChart(stock,period='hour',before=null){
 period=Object.hasOwn(STOCK_PERIODS,period)?period:'hour';const all=stock.candles?.[period]||[],rows=all.filter(c=>before===null||c.t<before),candles=rows.slice(-60);
 return {symbol:stock.symbol,period,candles,hasOlder:rows.length>candles.length,oldest:all[0]?.t??null,recordedFrom:stock.recordedFrom,keep:STOCK_PERIODS[period].keep};
}

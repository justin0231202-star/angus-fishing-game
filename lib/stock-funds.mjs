import {COMPANIES,ETFS,fundComponents,STOCK_PRICE_PRECISION_MAX,stockSession} from '../public/stock-rules.mjs';
import {recordStockPrice} from '../public/stock-history.mjs';
const dayAt=t=>Math.floor((t+28800000)/86400000);
export function basketValue(basket,stocks){const entries=Object.entries(basket.anchors);if(!entries.length)return basket.base;return basket.base*entries.reduce((n,[symbol,anchor])=>n+stocks.find(s=>s.symbol===symbol).price/anchor,0)/entries.length;}
function basketFor(target,symbols,stocks){
 if(target.basket&&Object.keys(target.basket.anchors).join(',')===symbols.join(','))return;
 const base=target.basket?basketValue(target.basket,stocks):target.price;
 if(target.marginBasket){const marginStocks=stocks.map(s=>({...s,price:s.marginPrice??s.price}));target.marginBasket={base:basketValue(target.marginBasket,marginStocks),anchors:Object.fromEntries(symbols.map(symbol=>[symbol,marginStocks.find(s=>s.symbol===symbol).price]))};}
 target.basket={base,anchors:Object.fromEntries(symbols.map(symbol=>[symbol,stocks.find(s=>s.symbol===symbol).price]))};
}
export function ensureFunds(data,now){
 if(!data.index){data.index={symbol:'BAYINDEX',name:'海灣大盤指數',price:10000,open:10000,day:dayAt(now),listedAt:now,history:[{t:now,p:10000}]};recordStockPrice(data.index,now,10000);}
 const alive=symbol=>data.stocks.find(s=>s.symbol===symbol)?.listing?.state!=='delisted',all=COMPANIES.map(s=>s.symbol).filter(alive);
 basketFor(data.index,all,data.stocks);
 for(const def of ETFS){const s=data.stocks.find(s=>s.symbol===def.symbol);if(s){const live=fundComponents(def).filter(alive);basketFor(s,live.length?live:all,data.stocks);}}
}
export function updateFunds(data,t){
 const changed=[];
 for(const s of [data.index,...data.stocks.filter(s=>s.basket)]){
  if(!s||t<s.listedAt)continue;
  if(s.day!==dayAt(t)&&stockSession(t).open){s.open=s.price;s.day=dayAt(t);}
  const value=basketValue(s.basket,data.stocks);
  if(s.marginBasket)s.marginPrice=Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,Math.round(basketValue(s.marginBasket,data.stocks.map(c=>({...c,price:c.marginPrice??c.price}))))));
  s.price=s===data.index?Math.max(.01,Math.round(value*100)/100):Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,Math.round(value)));
  s.history.push({t,p:s.price});s.history=s.history.slice(-72);recordStockPrice(s,t,s.price);changed.push(s);
 }
 return changed;
}
export function publicIndex(index){const {basket,candles,...rest}=index;return {...rest,change:(index.price-index.open)/index.open*100,points:index.price-index.open,weighting:'上市／再平衡時等權，之後隨成分股市值變動',components:Object.keys(basket.anchors).length};}
export function publicFund(s,stocks){
 if(!s.basket)return {};
 const total=Object.entries(s.basket.anchors).reduce((n,[symbol,anchor])=>n+stocks.find(p=>p.symbol===symbol).price/anchor,0);
 return {nav:Math.round(basketValue(s.basket,stocks)*100)/100,components:Object.entries(s.basket.anchors).map(([symbol,anchor])=>({symbol,weight:stocks.find(p=>p.symbol===symbol).price/anchor/total*100}))};
}

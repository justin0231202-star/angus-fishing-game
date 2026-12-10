import {COMPANIES,STOCKS,STOCK_TICK_MS,nextStockPrice} from '../public/stock-rules.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export const randomStockRoll=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const sectors=[['科技',['LFK','TJD','PIDA','HONG','DALEE','APPL','GOOG','MSFT']],['航運',['SHIP','CHANG','YANG','AMZN','TSLA','UBER']],['寵物',['PET','OREO']],['娛樂',['META','NETF','NINT']],['海灣資源',['BAY','ROD','DRGN','MIST','GOLD']],['消費金融',['BEGG','COFF']]];
const pick=(xs,rng)=>xs[Math.min(xs.length-1,Math.floor(rng()*xs.length))];
export function createMarketEvent(data,{id,name,kind,now,rng=randomStockRoll}){
 const live=COMPANIES.filter(c=>data.stocks.find(s=>s.symbol===c.symbol)?.listing?.state!=='delisted');
 const liveSectors=sectors.map(([name,symbols])=>[name,symbols.filter(symbol=>live.some(c=>c.symbol===symbol))]).filter(([,symbols])=>symbols.length);
 const sector=rng()<.5,choice=sector?pick(liveSectors,rng):pick(live,rng),symbols=choice?(sector?choice[1]:[choice.symbol]):[],label=choice?(sector?choice[0]+'產業':choice.name):'已休整市場';
 const percent=(1+Math.floor(rng()*(kind==='nuke'?20:10)))*(kind==='nuke'||rng()<.5?-1:1),total=kind==='nuke'?12:1+Math.floor(rng()*12);
 const reason=kind==='nuke'?'引爆核彈造成供應鏈停擺':percent>0?pick(['公開瓶中信的巨額訂單情報','揭露瓶中信的新技術突破','發現瓶中信的海外商機'],rng):pick(['揭露瓶中信的產品瑕疵消息','公開瓶中信的供貨危機','發現瓶中信的成本暴增警訊'],rng);
 const text=!symbols.length?`${name} 的市場事件未影響股價：目前沒有上市公司。`:`${name} ${reason}，影響${label}，${total*5} 個開盤分鐘內${percent>0?'上漲':'下跌'} ${Math.abs(percent)}%${kind==='nuke'?'；暫停賣出、融資與做空':''}。`;
 const event={id,kind,symbols,label,percent,total,remaining:symbols.length?total:0,createdAt:now,nextAt:Math.ceil((now+STOCK_TICK_MS)/STOCK_TICK_MS)*STOCK_TICK_MS,text};
 data.events=[...(data.events||[]).filter(e=>e.remaining>0||e.createdAt>now-86400000),event];data.news.unshift({t:now,text});data.news=data.news.slice(0,40);return event;
}
export function stockLock(data,symbol){const def=STOCKS.find(s=>s.symbol===symbol),symbols=def?.etf?Object.keys(data.stocks.find(s=>s.symbol===symbol)?.basket?.anchors||Object.fromEntries((def.components||COMPANIES.map(s=>s.symbol)).map(s=>[s,1]))):[symbol];return Math.max(0,...(data.events||[]).filter(e=>e.kind==='nuke'&&e.remaining>0&&e.symbols.some(s=>symbols.includes(s))).map(e=>e.remaining*5));}
export function eventMovement(data,s,t){
 const events=(data.events||[]).filter(e=>e.remaining>0&&t>=e.nextAt&&e.symbols.includes(s.symbol));
 const nukes=events.filter(e=>e.kind==='nuke'),active=nukes.length?nukes:events;if(!active.length){delete s.eventExact;delete s.marginEventExact;return false;}
 delete s.naturalPriceExact;delete s.naturalMarginExact;
 const factor=active.reduce((n,e)=>n*Math.pow(1+e.percent/100,1/e.total),1);
 if(!nukes.length){s.marginEventExact=(s.marginEventExact??s.marginPrice??s.price)*factor;s.marginPrice=nextStockPrice(s.marginEventExact,0);}else delete s.marginEventExact;
 s.eventExact=(s.eventExact??s.price)*factor;s.price=nextStockPrice(s.eventExact,0);return true;
}
export function finishEventTick(data,t){for(const e of data.events||[])if(e.remaining>0&&t>=e.nextAt){e.remaining--;e.nextAt=t+STOCK_TICK_MS;}}
export async function useBottle({database,player,input,InputError,now,marketSnapshot,rng=randomStockRoll}){
 if(!/^[a-f0-9-]{36}$/.test(input.id||''))throw new InputError('瓶中信使用資料不正確。');
 const old=await database.prepare('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本的操作。',409);return JSON.parse(old.result);}
 const market=await marketSnapshot(database,now),event=createMarketEvent(market.data,{id:input.id,name:player.is_gm?'神祕訪客':player.name,kind:'bottle',now,rng});
 return professionTransaction({database,player,input,InputError,now,condition:"COALESCE(json_extract(COALESCE(NULLIF(p.caught,''),'{}'),'$._bottles'),0)>0 AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)",params:[market.revision],changes:[
 ["UPDATE players SET caught=json_set(COALESCE(NULLIF(caught,''),'{}'),'$._bottles',json_extract(COALESCE(NULLIF(caught,''),'{}'),'$._bottles')-1) WHERE id=? AND {gate}",player.id],
 ["UPDATE stock_market SET data=?,revision=revision+1 WHERE id='bay' AND {gate}",JSON.stringify(market.data)]
 ],result:{message:event.text}});
}

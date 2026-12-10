import {moveMarginPrice} from './margin-price.mjs';
import {updateFunds} from './stock-funds.mjs';
import {STOCKS,STOCK_PRICE_PRECISION_MAX} from '../public/stock-rules.mjs';
import {recordStockPrice} from '../public/stock-history.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function gmAdjustStock({database,player,input,InputError,now,marketSnapshot}){
 if(!player.is_gm)throw new InputError('需要 GM 登入。',403);
 const fresh=await database.prepare('SELECT is_gm FROM players WHERE id=?').bind(player.id).first();
 if(!fresh?.is_gm)throw new InputError('需要 GM 登入。',403);
 const bp=Math.round(input.percent*100);
 if(!/^[a-f0-9-]{36}$/.test(input.id||'')||!STOCKS.some(s=>s.symbol===input.symbol&&!s.etf)||typeof input.percent!=='number'||!Number.isFinite(input.percent)||!Number.isSafeInteger(bp)||bp===0||bp< -10000||Math.abs(bp/100-input.percent)>1e-9||!Number.isSafeInteger(input.quote)||input.quote<1)throw new InputError('請選股票並輸入非零漲跌百分比（最多兩位小數，跌幅最多 100%）。');
 const previous=await database.prepare('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(previous){if(previous.payload!==JSON.stringify(input))throw new InputError('請重試原本的股價調整。',409);return JSON.parse(previous.result);}
 const market=await marketSnapshot(database,now),stock=market.data.stocks.find(s=>s.symbol===input.symbol);
 if(market.revision!==input.quote)throw new InputError('行情已變更，請更新行情後重新確認。',409);
 if(stock.listing?.state==='delisted')throw new InputError('已下市股票不能調整。',409);
 const before=stock.price,rounded=(BigInt(before)*(10000n+BigInt(bp))+5000n)/10000n;
 if(rounded>BigInt(STOCK_PRICE_PRECISION_MAX))throw new InputError('調整後股價超過精確計算範圍，請降低漲幅。');
 delete stock.naturalPriceExact;delete stock.naturalMarginExact;moveMarginPrice(stock,input.percent/100);delete stock.eventExact;stock.price=Math.max(1,Number(rounded));stock.history.push({t:now,p:stock.price});stock.history=stock.history.slice(-72);recordStockPrice(stock,now,stock.price);updateFunds(market.data,now);
 const result={symbol:stock.symbol,before,after:stock.price,percent:input.percent,message:`${STOCKS.find(s=>s.symbol===stock.symbol).name}：${before} → ${stock.price} Token（指定 ${input.percent>0?'+':''}${input.percent}%）。`};
 return professionTransaction({database,player,input,InputError,now,condition:"p.is_gm=1 AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)",params:[market.revision],changes:[["UPDATE stock_market SET revision=revision+1,data=? WHERE id='bay' AND {gate}",JSON.stringify(market.data)]],result});
}

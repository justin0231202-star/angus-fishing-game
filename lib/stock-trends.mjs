import {STOCKS} from '../public/stock-rules.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function gmStockTrend({database,player,input,InputError,now,marketSnapshot}){
 const gm=await database.prepare('SELECT is_gm FROM players WHERE id=?').bind(player.id).first();
 if(!player.is_gm||!gm?.is_gm)throw new InputError('需要 GM 登入。',403);
 if(!/^[a-f0-9-]{36}$/.test(input.id||'')||!STOCKS.some(s=>s.symbol===input.symbol&&!s.etf)||!Number.isSafeInteger(input.quote)||input.quote<1||!['gm-trend','gm-trend-stop'].includes(input.action))throw new InputError('請選擇股票並更新行情。');
 const stop=input.action==='gm-trend-stop';
 if(!stop&&(![1,-1].includes(input.direction)||!Number.isInteger(input.count)||input.count<1||input.count>1000))throw new InputError('請選擇漲跌方向及 1～1000 次。');
 const old=await database.prepare('SELECT payload,result FROM profession_actions WHERE player_id=? AND id=? AND applied=1').bind(player.id,input.id).first();
 if(old){if(old.payload!==JSON.stringify(input))throw new InputError('請重試原本設定。',409);return JSON.parse(old.result);}
 const market=await marketSnapshot(database,now),s=market.data.stocks.find(s=>s.symbol===input.symbol);
 if(market.revision!==input.quote)throw new InputError('行情已更新，請重新取得行情後設定。',409);
 if(s.listing?.state==='delisted')throw new InputError('已下市股票不能設定趨勢。',409);
 if(stop)delete s.trend;else s.trend={direction:input.direction,total:input.count,remaining:input.count,startedAt:now};
 const result={message:stop?'已停止這檔股票的持續漲跌。':`已設定${input.direction>0?'緩升（穿插回跌）':'緩降（穿插反彈）'}，主方向 1～5%、反向 0.5～2%，持續 ${input.count} 次五分鐘更新。`};
 return professionTransaction({database,player,input,InputError,now,condition:"p.is_gm=1 AND EXISTS(SELECT 1 FROM stock_market WHERE id='bay' AND revision=?)",params:[market.revision],changes:[["UPDATE stock_market SET revision=revision+1,data=? WHERE id='bay' AND {gate}",JSON.stringify(market.data)]],result});
}

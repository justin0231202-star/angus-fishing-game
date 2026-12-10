import {STOCKS} from './stock-rules.mjs';
import {eventId} from './cloud.mjs';
export function initGmStocks(cloud,{enabled,setBusy}){
 const get=id=>document.getElementById(id);let busy=false,pending=null,data=null;
 const key=()=>`angus-gm-stocks:${cloud.player?.id}`;
 function stash(value){pending=value;try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{}}
 for(const s of STOCKS.filter(s=>!s.etf)){const o=document.createElement('option');o.value=s.symbol;o.textContent=s.name;get('gmStockSymbol').append(o);}
 function paint(){const tr=data?.gmTrends?.find(s=>s.symbol===get('gmStockSymbol').value)?.trend;get('gmTrendStatus').textContent=tr?`${tr.direction>0?'緩升，穿插回跌':'緩降，穿插反彈'} · 剩餘 ${tr.remaining}／${tr.total} 次${tr.remaining===0?'（已完成）':''}`:'未設定持續漲跌';for(const id of ['gmStockSymbol','gmStockDirection','gmStockPercent','gmTrendCount'])get(id).disabled=busy||!!pending;get('gmStockSubmit').disabled=busy||!cloud.player?.isGm;get('gmStockRefresh').disabled=busy;for(const id of ['gmTrendStart','gmTrendStop'])get(id).disabled=busy||!!pending;get('gmStockSubmit').disabled=busy||!cloud.player?.isGm;get('gmStockSubmit').textContent=pending?'重試確認這次調整':'確認調整股價';const s=data?.market.stocks.find(s=>s.symbol===get('gmStockSymbol').value);get('gmStockPrice').textContent=s?`目前股價：${s.price.toLocaleString()} Token`:'請先更新行情';}
 async function refresh(){if(busy||!cloud.player?.isGm||!enabled())return;busy=true;paint();try{data=await cloud.request('stocks');}catch(e){get('gmStockStatus').textContent=e.message;}finally{busy=false;paint();}}
 get('gmStockSymbol').addEventListener('change',paint);get('gmStockRefresh').addEventListener('click',refresh);
 for(const [button,action] of [['gmTrendStart','gm-trend'],['gmTrendStop','gm-trend-stop']])get(button).addEventListener('click',()=>{
  if(busy||pending||!enabled()||!data||!cloud.player?.isGm)return;
  const count=Number(get('gmTrendCount').value),direction=Number(get('gmStockDirection').value),symbol=get('gmStockSymbol').value;
  if(action==='gm-trend'&&(!Number.isInteger(count)||count<1||count>1000)){get('gmStockStatus').textContent='次數需為 1～1000 的整數。';return;}
  if(!confirm(action==='gm-trend'?`設定這檔股票${direction>0?'整體偏漲，穿插回跌':'整體偏跌，穿插反彈'}（主方向 1～5%、反向 0.5～2%），共 ${count} 次？會取代此股票原本的持續設定。`:'停止這檔股票的持續漲跌？'))return;
  stash({action,id:eventId(),symbol,quote:data.market.version,...(action==='gm-trend'?{count,direction}:{})});paint();get('gmStockForm').requestSubmit();
 });
 get('gmStockForm').addEventListener('submit',async e=>{e.preventDefault();if(busy||!enabled()||!cloud.player?.isGm)return;
  if(!pending){const magnitude=Number(get('gmStockPercent').value),percent=magnitude*Number(get('gmStockDirection').value),symbol=get('gmStockSymbol').value;
   if(!data||!Number.isFinite(magnitude)||magnitude<=0||percent< -100){get('gmStockStatus').textContent='請更新行情並填入大於 0 的百分比；跌幅最多 100%。';return;}
   const s=data.market.stocks.find(s=>s.symbol===symbol);if(!confirm(`將 ${s.name} 目前 ${s.price} Token 的股價${percent>0?'上漲':'下跌'} ${magnitude}%？休市時也會立即生效，股價四捨五入且最低 1 Token。`))return;
   stash({action:'gm-adjust',id:eventId(),symbol,percent,quote:data.market.version});
  }
  busy=true;setBusy(true);paint();try{const r=await cloud.mutate('stocks',pending);data=r;stash(null);get('gmStockStatus').textContent=r.adjustment.message;}catch(e){get('gmStockStatus').textContent=e.message;if(e.status&&e.status<500)stash(null);}finally{busy=false;setBusy(false);paint();}
 });
 return {open(){try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}if(pending){get('gmStockSymbol').value=pending.symbol;get('gmStockDirection').value=(pending.direction||Math.sign(pending.percent)||1)>0?'1':'-1';if(pending.percent)get('gmStockPercent').value=Math.abs(pending.percent);if(pending.count)get('gmTrendCount').value=pending.count;get('gmStockStatus').textContent='有一筆待確認的股價調整，重試不會重複套用。';}paint();void refresh();}};
}

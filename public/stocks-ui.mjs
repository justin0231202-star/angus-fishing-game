import {paintMarketIndex,paintFundComposition} from './stock-funds-ui.mjs';
import {paintStockMargin} from './stock-margin-ui.mjs';
import {paintStockInsights} from './stock-insights-ui.mjs';
import {drawStockChart} from './stock-chart.mjs';
import {STOCKS,STOCK_MAX_ORDER,STOCK_MAX_HOLDING,stockFee,stockSession} from './stock-rules.mjs';
import {eventId} from './cloud.mjs';
const number=(n,digits=0)=>Number(n).toLocaleString('zh-TW',{maximumFractionDigits:digits});
const signed=n=>(n>0?'+':'')+number(n,2);
const time=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
export function initStocks(cloud,{open,notice,enabled}){
 const $=id=>document.getElementById(id),dialog=$('stocksDialog');
 let owner=null,data=null,selected=STOCKS[0].symbol,busy=false,loading=false,pending=null,generation=0,offset=0,lastRefresh=0,period='five',before=null,chartBack=[],holdersPage=0,tradesPage=0,marginPage=0;
 let assetFilter='all';let chartMode='candles';try{if(localStorage.getItem('angus-stock-chart-mode')==='line')chartMode='line';}catch{}
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const changeClass=n=>n>0?'stock-up':n<0?'stock-down':'';
 function identity(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;data=null;before=null;chartBack=[];holdersPage=0;tradesPage=0;marginPage=0;generation++;loading=false;for(const id of ['stockSummary','stockMarket','stockChart','stockPositions','stockTrades','stockNews','stockActivity','stockShareholders','stockProfitSummary','stockMarginOpen','stockMarginHistory','stockIndex','stockIndexChart','stockFundDetails'])$(id).replaceChildren();for(const id of ['stockChampion','stockSelectedInfo','stockSelectedPrice','stockSelectedChange','stockHolding','stockEstimate','stockLimitNote','stockExtremes','stockHistoryNote','stockVolumeNote','stockShareholderSummary','stockHolderPage','stockTradePage','stockFeeSummary','stockMarginSummary','stockMarginPage'])$(id).textContent='';$('stockSelectedTitle').textContent='選擇一檔股票';try{pending=JSON.parse(localStorage.getItem('angus-stock:'+owner)||'null');}catch{pending=null;}}
 function stash(){try{if(pending)localStorage.setItem('angus-stock:'+owner,JSON.stringify(pending));else localStorage.removeItem('angus-stock:'+owner);}catch{}}
 const stock=()=>data?.market.stocks.find(s=>s.symbol===selected);
 const holding=()=>data?.positions.find(p=>p.symbol===selected)||{quantity:0,cost_basis:0,realized:0};
 function summary(){
  const value=data.positions.reduce((n,p)=>n+p.quantity*(data.market.stocks.find(s=>s.symbol===p.symbol)?.price||0),0),cost=data.positions.reduce((n,p)=>n+p.cost_basis,0),realized=data.positions.reduce((n,p)=>n+p.realized,0);
  const holder=$('stockSummary');holder.replaceChildren();
  for(const [label,n,profit] of [['可用 Token',data.cash,false],['現股市值',value,false],['未實現損益',value-cost+(data.margin?.unrealized||0),true],['已實現損益',data.performance.realized,true]]){const card=el('div',undefined,'stock-stat');card.append(el('span',label),el('strong',profit?signed(n):number(n),profit?changeClass(n):''));holder.append(card);}
 }
 function paint(){
  if(!data)return;summary();paintMarketIndex(data,{get:$,el,number,signed,changeClass,chartMode});for(const b of dialog.querySelectorAll('[data-stock-filter]'))b.setAttribute('aria-pressed',String(b.dataset.stockFilter===assetFilter));const list=$('stockMarket');list.replaceChildren();
  for(const s of data.market.stocks.filter(s=>assetFilter==='all'||(assetFilter==='etf'?s.etf:!s.etf))){const b=el('button',undefined,'stock-ticker');b.type='button';b.setAttribute('aria-pressed',String(selected===s.symbol));b.append(el('span',s.icon,'stock-icon'),el('strong',s.name),el('small',s.symbol+' · '+s.sector),el('b',number(s.price),'stock-price'),el('span',`${signed(s.change)}%`,changeClass(s.change)));if(s.listing&&s.listing.state!=='normal')b.append(el('small',({warning:'⚠ 低價警示',observation:'處置觀察',notice:'下市預告',delisted:'已下市'})[s.listing.state]));b.append(el('small',`今日成交 ${number(data.activity?.[s.symbol]?.todayVolume||0)} 股`,'stock-ticker-volume'));b.onclick=()=>{selected=s.symbol;before=null;chartBack=[];holdersPage=0;paint();void load(true);};list.append(b);}
  const s=stock(),p=holding();paintFundComposition(s,{get:$,el,number,stocks:data.market.stocks});$('stockSelectedTitle').textContent=s.icon+' '+s.name;$('stockSelectedInfo').textContent=s.description+(s.listing?' ｜ 健康參考價 '+number(s.listing.healthReferencePrice,2)+' Token ｜ '+s.listing.text+(s.listing.deadline?' 截止：'+time(s.listing.deadline)+'（台灣時間）':''):'');$('stockSelectedPrice').textContent=number(s.price)+' Token／股';$('stockSelectedChange').textContent=`${signed(s.change)}% · 交易日基準 ${number(s.open)}`;$('stockSelectedChange').className=changeClass(s.change);drawStockChart($('stockChart'),s,data.market.chart,chartMode);for(const b of dialog.querySelectorAll('[data-stock-chart]'))b.setAttribute('aria-pressed',String(b.dataset.stockChart===chartMode));$('stockExtremes').textContent=`歷史最高 ${number(s.high??s.price)}（${time(s.highAt??data.now)}） · 歷史最低 ${number(s.low??s.price)}（${time(s.lowAt??data.now)}）`;$('stockHistoryNote').textContent=`已保存行情自 ${new Date(s.recordedFrom??data.now).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})} 起；較早未保存行情無法回補。5 分 K 保留 264 根、時 K 保留 168 根、日 K 366 根、月 K 120 根，最高／最低紀錄持續保留。`;for(const b of dialog.querySelectorAll('[data-stock-period]'))b.setAttribute('aria-pressed',String(b.dataset.stockPeriod===period));$('stockOlder').disabled=!data.market.chart?.hasOlder;$('stockNewer').disabled=!chartBack.length;
  $('stockHolding').textContent=`現股持有 ${number(p.quantity)} 股 · 平均成本 ${number(p.quantity?p.cost_basis/p.quantity:0,2)} Token（含買入費）`;
  if (p.quantity === 0 && p.realized) $('stockHolding').textContent = `目前持有 0 股 · 歷來已實現損益 ${signed(p.realized)} Token`;
  const trades=$('stockTrades');trades.replaceChildren();for(const t of data.trades){const row=el('tr');for(const text of [time(t.created_at),STOCKS.find(s=>s.symbol===t.symbol)?.name||t.symbol,t.id?.startsWith('delist:')?'下市清算':t.side==='buy'?'買進':'賣出',number(t.quantity),number(t.price),number(t.fee),signed(t.net),t.allocatedCost===null?'—':number(t.allocatedCost),t.realizedProfit===null?'—':signed(t.realizedProfit)])row.append(el('td',text));if(t.realizedProfit!==null)row.lastChild.className=changeClass(t.realizedProfit);trades.append(row);}$('stockTradeEmpty').hidden=!!data.trades.length;
  const news=$('stockNews');news.replaceChildren();for(const n of [...(data.market.events||[]).map(e=>({t:e.createdAt,text:e.text+' 剩餘 '+e.remaining*5+' 個開盤分鐘。'})),...data.market.news].slice(0,40)){const li=el('li');li.append(el('time',time(n.t)),el('span',n.text));news.append(li);}
  paintStockInsights(data,selected,{get:$,el,number,signed,changeClass});
  paintStockMargin(data,{get:$,el,number,signed,time,close:closeMargin});
  controls();
 }
 function controls(){
  const holders=data?.shareholders,history=data?.tradeHistory;
  $('stockHoldersPrev').disabled=busy||loading||holders?.symbol!==selected||!holders?.hasPrevious;$('stockHoldersNext').disabled=busy||loading||holders?.symbol!==selected||!holders?.hasNext;
  $('stockTradesPrev').disabled=busy||loading||!history?.hasPrevious;$('stockTradesNext').disabled=busy||loading||!history?.hasNext;
  $('stockRetry').hidden=!pending;$('stockRetry').disabled=busy;$('stockRefresh').disabled=loading||busy;
  const s=stock(),p=holding(),q=Number($('stockQuantity').value),valid=Number.isSafeInteger(q)&&q>=1&&q<=STOCK_MAX_ORDER;
  const session=stockSession(Date.now()+offset),expired=!data||Date.now()+offset>=data.market.nextAt,blocked=busy||!!pending||!data||expired||!valid||!session.open||s?.listing?.state==='delisted';
  $('stockSession').textContent=!data?'交易時間：台灣時間每天 09:00～20:00':session.open?'交易中 · 台灣時間 20:00 收盤':`休市中 · ${time(session.nextOpenAt)} 開市（台灣時間）；可查看行情與持股。`;
  const amountSafe=Number.isSafeInteger(q*s?.price)&&Number.isSafeInteger(q*s?.price+stockFee(q*s?.price));
  const mp=s?.marginPrice??s?.price,ma=q*mp,mf=stockFee(ma),marginSafe=Number.isSafeInteger(ma)&&Number.isSafeInteger(Math.ceil(ma/2)+mf);
  for(const id of ['stockMarginLong','stockMarginShort'])$(id).disabled=blocked||['observation','notice','delisted'].includes(s?.listing?.state)||!!s?.lockMinutes||!marginSafe||Math.ceil(ma/2)+mf>data?.cash;
  for(const b of dialog.querySelectorAll('[data-margin-close]'))b.disabled=busy||!!pending||!data||expired||!session.open||!!data?.market.stocks.find(s=>s.symbol===b.dataset.symbol)?.lockMinutes||data?.market.stocks.find(s=>s.symbol===b.dataset.symbol)?.listing?.state==='delisted';
  $('stockMarginPrev').disabled=busy||loading||!data?.margin?.hasPrevious;$('stockMarginNext').disabled=busy||loading||!data?.margin?.hasNext;
  $('stockBuy').disabled=blocked||!amountSafe||!Number.isSafeInteger(q+p.quantity)||q*s?.price+stockFee(q*s?.price)>data?.cash;
  $('stockSell').disabled=blocked||!!s?.lockMinutes||!amountSafe||p.quantity<q;
  $('stockQuantity').disabled=busy||!!pending;
  if(!s)return;
  $('stockLimitNote').textContent=s.lockMinutes?`☢ 災難管制：剩餘 ${s.lockMinutes} 個開盤分鐘；禁止賣出、融資、做空與手動平倉，強制平倉照常。`:'';
  const amount=valid?q*s.price:0,fee=valid?stockFee(amount):0;
  $('stockEstimate').textContent=valid?`買進需 ${number(amount+fee)} Token ／ 賣出可得 ${number(amount-fee)} Token，已計每次 ${number(fee)} Token 手續費。`:'請輸入正整數股數。';
  $('stockMarginEstimate').textContent=valid&&marginSafe?`槓桿結算價 ${number(mp)}（排除核彈跌幅）。2 倍融資／做空需保證金 ${number(Math.ceil(ma/2))} ＋ 手續費 ${number(mf)}，共 ${number(Math.ceil(ma/2)+mf)} Token。`:'';
  if(s.listing&&s.listing.state!=='normal')$('stockLimitNote').textContent=s.listing.text+(s.lockMinutes?' ☢ 核災交易管制仍適用。':'');
  else if(!s.lockMinutes)$('stockLimitNote').textContent=!session.open?'目前休市，暫停買進與賣出。':'每日漲跌幅無限制；最低股價 1 Token。紅色上漲、綠色下跌。';
 }
 const query=()=>`?symbol=${encodeURIComponent(selected)}&period=${period}&holdersPage=${holdersPage}&tradesPage=${tradesPage}&marginPage=${marginPage}${before!==null?`&before=${before}`:''}`;
 async function load(force=false){
  identity();if(!owner||(loading&&!force))return;loading=true;lastRefresh=Date.now();const turn=++generation,id=owner,revision=cloud.revision;controls();
  try{const result=await cloud.request('stocks'+query());if(turn!==generation||id!==cloud.player?.id)return;data=result;holdersPage=result.shareholders?.page||0;tradesPage=result.tradeHistory?.page||0;marginPage=result.margin?.page||0;offset=result.now-Date.now();
   if(cloud.revision===revision&&!cloud.mutating&&!cloud.flushing&&!cloud.queue?.length){cloud.player=result.player;cloud.revision++;cloud.onRecord(result.player);}
   $('stockStatus').textContent='行情已同步。買賣結果以成交回報為準。';paint();
  }catch(e){$('stockStatus').textContent=e.message;}finally{if(turn===generation){loading=false;controls();}}
 }
 async function send(payload){
  if(busy||!enabled())return;identity();if(pending&&payload){notice('請先重試上一筆股票交易。');return;}pending??=payload;if(!pending)return;stash();busy=true;generation++;loading=false;controls();
  try{tradesPage=0;marginPage=0;const result=await cloud.mutate('stocks'+query(),pending);pending=null;stash();data=result;holdersPage=result.shareholders?.page||0;tradesPage=result.tradeHistory?.page||0;marginPage=result.margin?.page||0;offset=result.now-Date.now();const r=result.receipt;const message=result.marginReceipt?.message||`${r.side==='buy'?'買進':'賣出'} ${STOCKS.find(s=>s.symbol===r.symbol).name} ${number(r.quantity)} 股，成交價 ${number(r.price)}，手續費 ${number(r.fee)} Token。`;$('stockStatus').textContent=message;notice(message);paint();}
  catch(e){$('stockStatus').textContent=e.message;notice(e.message);if([400,401,403,404,409].includes(e.status)){pending=null;stash();await load();$('stockStatus').textContent=e.message;}}
  finally{busy=false;controls();}
 }
 function order(action){const s=stock(),q=Number($('stockQuantity').value);if(!s||!Number.isSafeInteger(q)||q<1||q>STOCK_MAX_ORDER)return;const price=action.startsWith('margin-')?(s.marginPrice??s.price):s.price,amount=q*price,fee=stockFee(amount),quote=data.market.version;
  if(!stockSession(Date.now()+offset).open){controls();notice('目前休市，台灣時間每天 09:00～20:00 開放買賣。');return;}
  if(action.startsWith('margin-')){if(window.confirm(`${action==='margin-long'?'融資買進':'融券做空'} ${s.name} ${number(q)} 股，2 倍槓桿。\n槓桿結算價 ${number(price)}（排除核彈跌幅）。\n扣除保證金 ${number(Math.ceil(amount/2))} ＋ 手續費 ${number(fee)} Token。\n借款／借券日費率 0.1%，維持率 ≤25% 自動平倉，可能損失整筆保證金與手續費。確認？`))void send({id:eventId(),action,symbol:s.symbol,quantity:q,quote});return;}
  if(!window.confirm(`${action==='buy'?'買進':'賣出'} ${s.name} ${number(q)} 股\n每股 ${number(s.price)} Token，手續費 ${number(fee)} Token\n${action==='buy'?'共扣除':'共取得'} ${number(action==='buy'?amount+fee:amount-fee)} Token。確認交易？`))return;
  void send({id:eventId(),action,symbol:s.symbol,quantity:q,quote});
 }
 function closeMargin(p){if(!data||busy||pending)return;if(!confirm(`全部平倉這筆${p.side==='long'?'融資':'做空'} ${number(p.quantity)} 股？\n目前預估退回 ${number(p.payout)} Token，已扣借款／借券費及平倉手續費。實際依伺服器成交價。`))return;void send({id:eventId(),action:'margin-close',positionId:p.id,quote:data.market.version});}
 $('stockMarginLong').onclick=()=>order('margin-long');$('stockMarginShort').onclick=()=>order('margin-short');$('stockMarginPrev').onclick=()=>{marginPage=Math.max(0,marginPage-1);void load(true);};$('stockMarginNext').onclick=()=>{marginPage++;void load(true);};
 for(const b of dialog.querySelectorAll('[data-stock-filter]'))b.onclick=()=>{assetFilter=b.dataset.stockFilter;const choices=data?.market.stocks.filter(s=>assetFilter==='all'||(assetFilter==='etf'?s.etf:!s.etf));if(choices?.length&&!choices.some(s=>s.symbol===selected)){selected=choices[0].symbol;before=null;chartBack=[];holdersPage=0;paint();void load(true);}else paint();};
 $('stocksButton').onclick=()=>{if(!enabled()){notice('請先進入遊戲再開啟股票交易所。');return;}identity();open('stocksDialog');void load();};
 for(const b of dialog.querySelectorAll('[data-stock-chart]'))b.onclick=()=>{chartMode=b.dataset.stockChart;try{localStorage.setItem('angus-stock-chart-mode',chartMode);}catch{}paint();};
 for(const b of dialog.querySelectorAll('[data-stock-period]'))b.onclick=()=>{period=b.dataset.stockPeriod;before=null;chartBack=[];void load(true);};
 $('stockOlder').onclick=()=>{const first=data?.market.chart?.candles[0];if(!first)return;chartBack.push(before);before=first.t;void load(true);};$('stockNewer').onclick=()=>{if(!chartBack.length)return;before=chartBack.pop();void load(true);};$('stockLatest').onclick=()=>{before=null;chartBack=[];void load(true);};
 $('stockHoldersPrev').onclick=()=>{holdersPage=Math.max(0,holdersPage-1);void load(true);};$('stockHoldersNext').onclick=()=>{holdersPage++;void load(true);};
 $('stockTradesPrev').onclick=()=>{tradesPage=Math.max(0,tradesPage-1);void load(true);};$('stockTradesNext').onclick=()=>{tradesPage++;void load(true);};
 $('stockRefresh').onclick=()=>void load();$('stockQuantity').oninput=controls;$('stockBuy').onclick=()=>order('buy');$('stockSell').onclick=()=>order('sell');$('stockRetry').onclick=()=>void send();
 for(const b of dialog.querySelectorAll('[data-stock-qty]'))b.onclick=()=>{if(busy||pending||!data)return;const s=stock(),p=holding();let q=Number(b.dataset.stockQty);if(b.dataset.stockQty==='buy-max'){q=Math.floor(data.cash/(s.price*1.01));while(q>0&&q*s.price+stockFee(q*s.price)>data.cash)q--;}if(b.dataset.stockQty==='margin-max'){const mp=s.marginPrice??s.price;q=Math.floor(data.cash/(mp*.51));while(q>0&&Math.ceil(q*mp/2)+stockFee(q*mp)>data.cash)q--;}if(b.dataset.stockQty==='sell-all')q=p.quantity;$('stockQuantity').value=String(Math.max(1,q));controls();};
 setInterval(()=>{if(!dialog.open||document.hidden)return;const remaining=data?Math.max(0,Math.ceil((data.market.nextAt-Date.now()-offset)/1000)):0;$('stockClock').textContent=data?`下次行情 ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`:'正在取得行情…';controls();if(!busy&&!loading&&(Date.now()-lastRefresh>=15000||(!remaining&&Date.now()-lastRefresh>3000)))void load();},1000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dialog.open&&!busy)void load();});
}

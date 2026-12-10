function paintSpotPositions(data, {get, el, number, signed, changeClass}) {
 const holdings = data.positions.filter(position => position.quantity > 0);
 holdings.sort((a, b) => b.quantity - a.quantity || a.symbol.localeCompare(b.symbol));
 const quotes = new Map(data.market.stocks.map(stock => [stock.symbol, stock]));
 const body = get('stockPositions');
 body.replaceChildren();
 for (const position of holdings) {
  const stock = quotes.get(position.symbol);
  const value = position.quantity * stock.price;
  const unrealized = value - position.cost_basis;
  const row = el('tr');
  row.append(el('td', stock.name), el('td', number(position.quantity)),
    el('td', number(position.cost_basis / position.quantity, 2)), el('td', number(value)));
  for (const pnl of [unrealized, position.realized, unrealized + position.realized]) {
   row.append(el('td', signed(pnl), changeClass(pnl)));
  }
  body.append(row);
 }
 get('stockPositionEmpty').hidden = holdings.length > 0;
}

export function paintStockInsights(data,selected,{get,el,number,signed,changeClass}){
 paintSpotPositions(data, {get, el, number, signed, changeClass});
 get('stockChampion').textContent='海灣巴菲特：'+(data.champion?.name??'暫無交易玩家');
 const activity=data.activity?.[selected],root=get('stockActivity');root.replaceChildren();
 if(activity)for(const [label,value] of [['今日成交量',number(activity.todayVolume)+' 股'],['近五分區間成交量',number(activity.fiveMinuteVolume)+' 股'],['累計成交量',number(activity.totalVolume)+' 股'],['今日成交金額',number(activity.todayTurnover)+' Token']]){const card=el('div',undefined,'stock-stat');card.append(el('span',label),el('strong',value));root.append(card);}
 get('stockVolumeNote').textContent=activity?`今日買進 ${number(activity.todayBuyVolume)} 股／賣出 ${number(activity.todaySellVolume)} 股，共 ${number(activity.todayTrades)} 筆。成交量統計玩家與系統的每筆買賣，不是撮合市場的雙邊重複計量；金額不含手續費。今日以台灣時間計算，五分區間隨行情時段切換。`:'';
 const holders=data.shareholders,ready=holders?.symbol===selected,body=get('stockShareholders');body.replaceChildren();
 get('stockShareholderSummary').textContent=ready?`${number(holders.total)} 位持有人 · 玩家合計持有 ${number(holders.totalShares)} 股`:'正在載入這檔股票的持有人…';
 if(ready)for(const h of holders.rows){const row=el('tr');row.append(el('td',h.name+(h.playerId===data.player.id?'（你）':'')),el('td','#'+h.playerId.slice(-8)),el('td',number(h.quantity)),el('td',number(h.percent,2)+'%'));body.append(row);}
 get('stockShareholderEmpty').hidden=!ready||!!holders.rows.length;
 get('stockHolderPage').textContent=ready?`第 ${holders.page+1}／${Math.max(1,Math.ceil(holders.total/holders.pageSize))} 頁`:'';
 const history=data.tradeHistory;get('stockTradePage').textContent=history?`第 ${history.page+1}／${Math.max(1,Math.ceil(history.total/history.pageSize))} 頁 · 共 ${number(history.total)} 筆`:'';
 const value=data.positions.reduce((n,p)=>n+p.quantity*(data.market.stocks.find(s=>s.symbol===p.symbol)?.price||0),0),cost=data.positions.reduce((n,p)=>n+p.cost_basis,0),realized=data.performance?.realized??data.positions.reduce((n,p)=>n+p.realized,0);
 const performance=get('stockProfitSummary');performance.replaceChildren();
 for(const [label,n] of [['今日已實現損益',data.performance?.todayRealized||0],['累計總損益',realized+value-cost+(data.margin?.unrealized||0)]]){const card=el('div',undefined,'stock-stat');card.append(el('span',label),el('strong',signed(n),changeClass(n)));performance.append(card);}
 get('stockFeeSummary').textContent=`累計已付手續費 ${number(data.performance?.fees||0)} Token。已實現損益已計入買賣手續費；未實現損益尚未扣除未來賣出費用。損益與交易明細僅本人可見。`;
}

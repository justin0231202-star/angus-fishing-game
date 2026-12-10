export function paintStockMargin(data,{get,el,number,signed,time,close}){
 const m=data.margin;if(!m)return;
 get('stockMarginSummary').textContent=`已鎖保證金 ${number(m.collateral)} Token · 淨權益 ${number(m.equity)} · 未實現 ${signed(m.unrealized)} · 已實現 ${signed(m.realized)}`;
 const body=get('stockMarginOpen');body.replaceChildren();
 for(const p of m.open){const tr=el('tr');for(const text of [data.market.stocks.find(s=>s.symbol===p.symbol).name,p.side==='long'?'融資買進':'融券做空',number(p.quantity),number(p.entry_price),number(p.price),number(p.collateral),number(p.side==='long'?p.debt:p.quantity)+(p.side==='long'?' Token':' 股'),number(p.interest),number(p.ratio*100,1)+'%',number(p.equity),signed(p.unrealized)])tr.append(el('td',text));
 const td=el('td'),b=el('button','全部平倉');b.type='button';b.dataset.marginClose=p.id;b.dataset.symbol=p.symbol;b.onclick=()=>close(p);td.append(b);tr.append(td);body.append(tr);}
 get('stockMarginEmpty').hidden=!!m.open.length;
 const history=get('stockMarginHistory');history.replaceChildren();for(const p of m.closed){const row=el('tr');for(const text of [time(p.closed_at),data.market.stocks.find(s=>s.symbol===p.symbol).name,p.side==='long'?'融資':'做空',p.status==='delisted'?'下市清算':p.status==='liquidated'?'強制平倉':'已平倉',number(p.quantity),number(p.entry_price),number(p.close_price),number(p.interest),number(p.entry_fee+p.close_fee),number(p.payout),signed(p.realized)])row.append(el('td',text));history.append(row);}
 get('stockMarginPage').textContent=`第 ${m.page+1}／${Math.max(1,Math.ceil(m.total/50))} 頁 · ${m.total} 筆已結清`;
}

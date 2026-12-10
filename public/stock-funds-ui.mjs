import {drawStockChart} from './stock-chart.mjs';
export function paintMarketIndex(data,{get,el,number,signed,changeClass,chartMode}){
 const index=data.market.index,root=get('stockIndex');root.replaceChildren();if(!index)return;
 root.append(el('span','海灣大盤指數 · 等權基準'),el('strong',number(index.price,2)),el('b',`${signed(index.points)} 點（${signed(index.change)}%）`,changeClass(index.change)),el('small',`${index.components} 檔成分股 · 基期 10,000 點 · ${index.weighting}`));
 drawStockChart(get('stockIndexChart'),index,data.market.indexChart,chartMode);
}
export function paintFundComposition(stock,{get,el,number,stocks}){
 const root=get('stockFundDetails');root.replaceChildren();root.hidden=!stock.etf;if(!stock.etf)return;
 root.append(el('h4','ETF 成分與目前比重'),el('p',`追蹤淨值 ${number(stock.nav,2)} Token；可成交價取整數、最低 1 Token。上市時等權配置，之後比重隨股價變動；不額外抽取管理費、不另行隨機漲跌。`));
 if(!stock.components?.length)root.append(el('p','目前無上市成分股，基金暫時保留現金。'));
 const list=el('ul');for(const c of stock.components||[])list.append(el('li',`${stocks.find(s=>s.symbol===c.symbol)?.name||c.symbol} · ${number(c.weight,2)}%`));root.append(list);
}

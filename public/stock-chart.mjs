import {STOCK_PERIODS} from './stock-history.mjs';
const number=n=>Number(n).toLocaleString('zh-TW');
export function stockCandleLabel(t,period){return new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',...(period!=='month'?{day:'2-digit'}:{}),...(['hour','five'].includes(period)?{hour:'2-digit',...(period==='five'?{minute:'2-digit'}:{}),hour12:false}:{})});}
export function drawStockChart(holder,stock,chart,mode='candles'){
 holder.replaceChildren();const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 if(!chart||chart.symbol!==stock.symbol){holder.append(el('p','正在讀取圖表…'));return;}
 const candles=chart.candles,line=mode==='line',label=STOCK_PERIODS[chart.period].label.replace(' K','')+(line?'曲線':' K');
 if(!candles.length){holder.append(el('p','這段期間尚無已保存行情。'));return;}
 const W=680,H=270,left=62,right=16,top=18,bottom=42,min=Math.min(...candles.map(c=>c.l)),max=Math.max(...candles.map(c=>c.h)),padding=Math.max(1,(max-min)*.1),lo=min-padding,hi=max+padding;
 const y=p=>top+(hi-p)/(hi-lo)*(H-top-bottom),step=(W-left-right)/Math.max(candles.length,8),body=Math.max(3,Math.min(24,step*.65));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','group');svg.setAttribute('aria-label',`${stock.name} ${label}，${candles.length} 筆，紅漲綠跌。可點選查看開高低收。`);
 const shape=(tag,attrs,text)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;svg.append(n);return n;};
 for(let i=0;i<5;i++){const price=hi-(hi-lo)*i/4,py=y(price);shape('line',{x1:left,x2:W-right,y1:py,y2:py,stroke:'#dce9e4'});shape('text',{x:left-8,y:py+4,'text-anchor':'end','font-size':11,fill:'#547066'},number(Math.round(price)));}
 const info=el('p');info.className='stock-candle-info';info.setAttribute('aria-live','polite');
 const describe=c=>`${stockCandleLabel(c.t,chart.period)} · 開 ${number(c.o)} ／ 高 ${number(c.h)} ／ 低 ${number(c.l)} ／ 收 ${number(c.c)} · ${c.n} 筆報價`;
 if(line)shape('polyline',{points:candles.map((c,i)=>`${left+(i+.5)*step},${y(c.c)}`).join(' '),fill:'none',stroke:'#286f91','stroke-width':2.5,'stroke-linejoin':'round','stroke-linecap':'round'});
 candles.forEach((c,i)=>{const x=left+(i+.5)*step,color=c.c>c.o?'#bc4238':c.c<c.o?'#16805b':'#657b71';if(!line){shape('line',{x1:x,x2:x,y1:y(c.h),y2:y(c.l),stroke:color,'stroke-width':1.5});shape('rect',{x:x-body/2,y:Math.min(y(c.o),y(c.c)),width:body,height:Math.max(2,Math.abs(y(c.o)-y(c.c))),fill:color});}else shape('circle',{cx:x,cy:y(c.c),r:3,fill:'#286f91'});
 const hit=shape('rect',{x:x-step/2,y:top,width:step,height:H-top-bottom,fill:'transparent',tabindex:0,role:'button','aria-label':describe(c)});hit.addEventListener('pointerenter',()=>info.textContent=describe(c));hit.addEventListener('focus',()=>info.textContent=describe(c));hit.addEventListener('click',()=>info.textContent=describe(c));hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();info.textContent=describe(c);}});
 if(i===0||i===candles.length-1||i===Math.floor(candles.length/2)){const label=stockCandleLabel(c.t,chart.period);shape('text',{x,y:H-14,'text-anchor':i===0?'start':i===candles.length-1?'end':'middle','font-size':10,fill:'#547066'},label);}});
 info.textContent=describe(candles.at(-1));holder.append(svg,info);
 const caption=el('p',`${label} · ${line?'曲線連接各期收盤價；點選資料點查看明細。':'點選 K 棒查看開高低收。'}${chart.period==='five'?'5 分 K 以相鄰兩次報價作開、收，高低取已知報價；未模擬區間內波動。':'當期尚未結束時會持續更新。'}休市不產生新報價。`);caption.className='stock-chart-caption';holder.append(caption);
 const details=el('details'),summary=el('summary','查看本頁行情明細'),wrap=el('div');wrap.className='stock-table-wrap';const table=el('table'),head=el('thead'),hr=el('tr');for(const title of ['時間（台灣）','開盤','最高','最低','收盤','報價筆數'])hr.append(el('th',title));head.append(hr);const tbody=el('tbody');for(const c of [...candles].reverse()){const row=el('tr');for(const value of [stockCandleLabel(c.t,chart.period),c.o,c.h,c.l,c.c,c.n])row.append(el('td',typeof value==='number'?number(value):value));tbody.append(row);}table.append(head,tbody);wrap.append(table);details.append(summary,wrap);holder.append(details);
}

import {INDUSTRIES,JOBS,ATTRIBUTES,companyOrderUnitPrice,companyResearchQuote,COMPANY_EXHAUSTION,RECOVERY_COST_PER_POINT} from './company-rules.mjs';
import {drawPet} from './pet-art.mjs';
const n=v=>Number(v||0).toLocaleString('zh-TW'),date=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function initCompanies(cloud,{enabled,open,notice,assets}){
 const $=id=>document.getElementById(id),dialog=$('companiesDialog'),root=$('companyContent');let data=null,busy=false,pending=null,owner=null,selected='',tab='overview',page=0,generation=0;
 const key=()=>`angus-company:${owner}`;
 function identify(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;generation++;selected='';data=null;tab='overview';try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}}
 function stash(p){pending=p;try{if(p)localStorage.setItem(key(),JSON.stringify(p));else localStorage.removeItem(key());}catch{}}
 const btn=(text,fn,disabled=false)=>{const b=E('button',text);b.type='button';b.disabled=disabled||busy||!!pending;b.onclick=fn;return b;};
 function field(parent,label,type='number',value='',max){const wrap=E('label',label),input=E('input');input.type=type;input.value=value;if(type==='number'){input.min='1';input.step='1';}if(max)input.max=max;if(type==='text')input.maxLength=24;wrap.append(input);parent.append(wrap);return input;}
 function select(parent,label,items){const wrap=E('label',label),s=E('select');for(const [v,text] of items){const o=E('option',text);o.value=v;s.append(o);}wrap.append(s);parent.append(wrap);return s;}
 function action(text,input,confirmation){return btn(text,()=>{if(!confirmation||confirm(confirmation))void send(typeof input==='function'?input():input);},!!cloud.player?.isGm||!!data?.company?.catchupPending);}
 function card(title){const x=E('section',undefined,'company-card');if(title)x.append(E('h3',title));return x;}
 function table(headers,rows){const wrap=E('div',undefined,'company-table'),t=E('table'),head=E('thead'),tr=E('tr');for(const h of headers)tr.append(E('th',h));head.append(tr);t.append(head);const body=E('tbody');for(const values of rows){const tr=E('tr');for(const v of values)tr.append(E('td',v));body.append(tr);}t.append(body);wrap.append(t);return wrap;}
 function strikePanel(c) {
  const panel = card('罷工中');
  panel.classList.add('company-strike');
  const list = E('ul');
  let total = 0;
  for (const petId of c.strikingPetIds) {
   const pet = data.pets.find(candidate => candidate.id === petId);
   if (!pet) continue;
   const fee = pet.business.fatigue * RECOVERY_COST_PER_POINT;
   total += fee;
   const job = JOBS.find(role => c.data.staff[role.id] === petId);
   list.append(E('li', `${job?.name || '員工'}・${pet.name}（疲勞 ${pet.business.fatigue}） · ${n(fee)} Token`));
  }
  panel.append(E('p','接單、生產與交貨已暫停，訂單進度會保留。'), list,
   E('p', `全員復工所需休養費合計 ${n(total)} Token，由公司支付。`),
   btn('前往寵物團隊安排休養', () => {
    tab = 'staff';
    paint();
    dialog.querySelector('[data-company-tab="staff"]')?.focus();
   }));
  return panel;
 }
 function orderQueue(c) {
  const orders = c.data.orders;
  const panel = card(`訂單佇列（${orders.length}／5）`);
  if (!orders.length) {
   panel.append(E('p', '目前沒有待交貨的訂單。'));
   return panel;
  }
  const list = E('ol', undefined, 'company-orders');
  orders.forEach(order => {
   const row = E('li');
   const shipped = order.quantity - order.remaining;
   const state = c.strikingPetIds?.length ? '罷工停工' : c.data.paused ? '已暫停' : shipped ? '部分交貨' : '待交貨';
   row.append(E('strong', `${state} · 訂單 #${order.id.slice(-6)}`),
    E('span', `已交 ${n(shipped)}／${n(order.quantity)} 單位，剩 ${n(order.remaining)} 單位 · 單價 ${n(order.price)} Token`));
   const progress = E('progress');
   progress.max = order.quantity;
   progress.value = shipped;
   progress.setAttribute('aria-label', '訂單交貨進度');
   row.append(progress);
   if (Number.isFinite(order.readyAt)) {
    row.append(E('small', `最早可交貨（台灣時間） ${date(order.readyAt)}，實際依存貨與營運狀態結算。`));
   }
   list.append(row);
  });
  panel.append(list);
  return panel;
 }
 function researchPanel(c) {
  const d = c.data;
  const researcher = data.pets.find(pet => pet.id === d.staff.research);
  const quote = companyResearchQuote(d.product, researcher?.business.abilities.research ?? 0);
  const panel = card('產品研發');
  if (!quote) {
   panel.append(E('p','下一級的報價超過公司帳務可結算的金額。'));
   return panel;
  }
  const hours = researcher?.business.hours.research ?? 0;
  const priceType = researcher ? '研發費' : '未折扣研發費';
  panel.append(E('p',`產品 Lv.${d.product} 升至 Lv.${quote.nextLevel} · ${priceType} ${n(quote.cost)} Token`),
   E('p',`升級後的新單每單位 ${n(quote.unitPrice)} Token，比目前多 ${n(quote.unitPriceGain)}。累計交付 ${n(quote.breakEvenUnits)} 單位新單，增加的收入即可抵回這筆研發費。`));
  if (!researcher) {
   panel.append(E('p',`請先派任研發主任。升級需要該寵物累計 ${n(quote.requiredHours)} 小時研發經驗。`));
   return panel;
  }
  panel.append(E('p',`${researcher.name} · 研發經驗 ${n(hours)}／${n(quote.requiredHours)} 小時`));
  const button = action(`研發 Lv.${quote.nextLevel}`, {action:'research', expectedLevel:d.product, expectedCost:quote.cost},
   `確認使用公司資金 ${n(quote.cost)} Token，將產品升至 Lv.${quote.nextLevel}？新單單價為 ${n(quote.unitPrice)} Token。`);
  button.disabled ||= hours < quote.requiredHours || d.cash < quote.cost || Boolean(c.strikingPetIds?.length);
  panel.append(button);
  if (d.cash < quote.cost) panel.append(E('p',`公司資金還差 ${n(quote.cost - d.cash)} Token。`));
  return panel;
 }
 function overview(c){
  if(!data.mine){const form=card('從 1,000 萬開始，讓寵物成為你的經營團隊');form.append(E('p','200 萬成立費＋800 萬公司資金。公司帳戶獨立，營運支出不會扣到個人錢包。每位玩家限一家公司。'));const name=field(form,'公司名稱','text',''),industry=select(form,'產業',INDUSTRIES.map(i=>[i.id,i.icon+' '+i.name+' · '+i.product])),logo=select(form,'商標',INDUSTRIES.map(i=>[i.icon,i.icon]));form.append(action('成立公司 · 1,000 萬 Token',()=>({action:'create',name:name.value,industry:industry.value,logo:logo.value}),'確認支出 1,000 萬 Token 創辦公司？'));root.append(form);}
  if(!c){root.append(E('p','可先查看公司名錄，或建立你的第一家公司。'));return;}
  const d=c.data,hero=E('section',undefined,'company-hero');hero.append(E('span',c.logo,'company-logo'),E('h3',c.name),E('p',`董事長 ${c.chairman} · ${INDUSTRIES.find(i=>i.id===c.industry)?.name} · ${c.status==='closed'?'已下市清算':c.status==='listed'?'上市公司':['','小型工作室','成長企業','大型企業'][c.tier]}`));root.append(hero);
  const stats=E('div',undefined,'company-stats');for(const [label,value] of [['公司淨資產',n(c.assets)],['營運現金',n(d.cash)],['近 7 天合格淨利',n(c.profit7)],['完成訂單',n(d.completed)]]){const x=E('div');x.append(E('small',label),E('strong',value));stats.append(x);}root.append(stats);
  if(c.catchupPending)root.append(E('p','正在分批補算離線營運，完成後即可操作。','company-alert'));
  if(c.own&&c.status!=='closed'){
   const strike = Boolean(c.strikingPetIds?.length);
   if (strike) root.append(strikePanel(c));
   const orderButton = action('承接系統訂單 · 每單位 '+n(companyOrderUnitPrice(d.product))+' Token', {action:'order'});
   orderButton.disabled ||= strike || d.orders.length >= 5;
   const ops=card('營運控制');ops.append(E('p',`${d.stopReason} 原料 ${n(d.raw)}／成品 ${n(d.goods)}／待交貨 ${d.orders.reduce((a,o)=>a+o.remaining,0)}。設備 Lv.${d.equipment}，產品 Lv.${d.product}。`));const cash=field(ops,'董事長注資 Token','number',1000000);ops.append(action('注入公司資金',()=>({action:'deposit',amount:Number(cash.value)}),'確認從個人錢包注資？此款不計營業獲利。'));const raw=field(ops,'採購原料數量（每單位 5,000＋採購服務費）','number',100,10000);ops.append(action('採購原料',()=>({action:'raw',quantity:Number(raw.value)}),'確認使用公司資金採購原料？'));ops.append(action(d.paused?'恢復生產':'暫停／休息',{action:'pause'}),orderButton);
   const stock=field(ops,'備貨目標（供其他公司採購）','number',d.stockTarget||0,1000);stock.min='0';ops.append(action('設定備貨量',()=>({action:'stock-target',quantity:Number(stock.value)})));
   ops.append(action('升級設備',{action:'equipment'},`提升產能，支出 ${n(d.equipment*2000000)} 公司 Token，確認？`));
   ops.append(E('p','公司每天接單不限筆數，同時最多排 5 筆。產業訂單量每小時補充。每筆接滿 1 小時後可在整點交貨。每小時依接單順序交付最多 5 筆，共用當時的庫存與產能，離線照常結算。'),
    E('p',`生產需要原料，成品可直接交貨。請派任生產、業務與財務寵物並備妥薪資。員工疲勞達 ${COMPANY_EXHAUSTION} 會罷工，請到「寵物團隊」安排付費休養。設備每級每小時維護費 1,000 Token。`));
   root.append(ops, orderQueue(c), researchPanel(c));
   const ipo=card(c.status==='listed'?'股東分紅':'上市進度');for(const r of data.ipo)ipo.append(E('p',(r.met?'✓ ':'○ ')+r.label));if(c.status==='private')ipo.append(action('申請上市',{action:'ipo'},'符合條件後立即掛牌：創辦人 70 萬股，公開認購 30 萬股，募資款歸公司。確認？'));const amount=field(ipo,'分紅總額 Token','number',100000);ipo.append(E('p',`可分紅合格利潤：${n(Math.max(0,d.retained))}，須保留 100 萬營運資金。`),action('發放分紅',()=>({action:'dividend',amount:Number(amount.value)}),'確認依已發行股權發放分紅？'));root.append(ipo);
  }
  root.append(E('h3','財務日報'),table(['日期','營收','費用／銷貨成本','合格營業淨利'],[...d.days].reverse().slice(0,30).map(x=>[new Date(x.day*86400000).toISOString().slice(0,10),n(x.revenue),n(x.expense),n(x.qualified)])));
  if(c.own)root.append(E('h3','公司資金紀錄'),table(['時間','事項','資金變動'],data.ledger.map(x=>[date(x.created_at),x.message,n(x.amount)])));
 }
 function staff(c){
  if(!c?.own){root.append(E('p','選擇「我的公司」後可管理自己的寵物團隊。'));return;}
  // Match the code on the pet roster. Expand it only when two owned pets share a short code.
  const seenCodes = new Set(), sharedCodes = new Set();
  for (const pet of data.pets) {
   const code = pet.id.slice(-5);
   if (seenCodes.has(code)) sharedCodes.add(code);
   seenCodes.add(code);
  }
  const label = pet => {
   const short = pet.id.slice(-5);
   return pet.name + ' #' + (sharedCodes.has(short) ? pet.id : short);
  };
  const grid=E('div',undefined,'company-grid');for(const job of JOBS){const x=card(job.name),pet=data.pets.find(p=>p.id===c.data.staff[job.id]);x.append(E('p',job.attrs.map(a=>ATTRIBUTES[a]).join('＋')+` · ${job.tier===1?'創業即開放':job.tier===2?'成長企業解鎖':'大型企業解鎖'}`));
   if(pet){const canvas=E('canvas');canvas.width=260;canvas.height=130;canvas.setAttribute('aria-label',pet.name);try{drawPet(canvas.getContext('2d'),assets(),pet.target,130,65,90,pet.stage,0,-1,true,pet.zombie);}catch{}x.append(canvas,E('h4',`${label(pet)} · Lv.${pet.level}`),E('p',`${pet.business.title} · 專長 ${pet.business.specialty} · 忠誠 ${pet.loyalty}`));const meters=E('div',undefined,'company-attributes');for(const [key,value] of Object.entries(pet.business.abilities))meters.append(E('span',`${ATTRIBUTES[key]} ${value}`));const fatigue = pet.business.fatigue;
    const cost = fatigue * RECOVERY_COST_PER_POINT;
    const exhausted = fatigue >= COMPANY_EXHAUSTION;
    const recover = action(`付費休養 · ${n(cost)} Token`, {
     action:'recover', petId:pet.id, expectedFatigue:fatigue
    }, `確認從公司帳戶支付 ${n(cost)} Token，讓「${pet.name}」的疲勞從 ${fatigue} 恢復至 0？`);
    recover.disabled ||= !fatigue || c.data.cash < cost || c.status === 'closed';
    const remove = action('解除派任', {action:'unassign',role:job.id});
    remove.disabled ||= exhausted;
    x.append(meters, E('p',`疲勞 ${fatigue}/100 · 此崗位 ${n(pet.business.hours[job.id])} 小時`), recover, remove);
    if (exhausted) x.append(E('p', '罷工中，休養後可復工或解除派任。', 'company-alert'));
    if (c.data.cash < cost) x.append(E('p', `公司現金不足，還差 ${n(cost - c.data.cash)} Token。`));
   }
   else{const eligible=data.pets.filter(p=>!p.dead&&!p.companyJob),s=select(x,'派任寵物',eligible.map(p=>[p.id,`${label(p)} Lv.${p.level} · ${job.attrs.map(a=>ATTRIBUTES[a]+p.business.abilities[a]).join('／')}`]));const b=action('任命',()=>({action:'assign',role:job.id,petId:s.value}),'確認派任？此寵物會先召回，任職中不能出海、合成、進化或販賣。');b.disabled||=job.tier>c.tier||!eligible.length||c.status==='closed';x.append(b);}grid.append(x);}root.append(grid);
  const catalog=card('名下寵物商業資質');catalog.append(table(['寵物／編碼','專長',...Object.values(ATTRIBUTES)],data.pets.map(p=>[`${label(p)} Lv.${p.level}`,p.business.specialty,...Object.values(p.business.abilities)])));root.append(catalog);
 }
 function directory(){const grid=E('div',undefined,'company-grid');for(const c of data.directory){const x=card(c.logo+' '+c.name);x.append(E('p',`董事長 ${c.chairman} · ${INDUSTRIES.find(i=>i.id===c.industry)?.name} · ${c.status==='listed'?'上市':c.status==='closed'?'已清算':'未上市'}`),btn('查看公司',()=>{selected=c.id;tab='overview';void load();}),btn('股權交易',()=>{selected=c.id;tab='shares';void load();},c.status!=='listed'));grid.append(x);}root.append(grid,btn('上一頁',()=>{page--;void load();},page===0),E('span',` 第 ${page+1} 頁 `),btn('下一頁',()=>{page++;void load();},!data.hasNext));}
 function offers(kind){const list=data.offers.filter(o=>o.kind===kind&&(kind!=='shares'||o.company_id===data.company?.id));for(const o of list){const x=card(`${o.company_name} · ${kind==='shares'?'股份':INDUSTRIES.find(i=>i.id===o.industry)?.product}`);x.append(E('p',`${n(o.quantity)} ${kind==='shares'?'股':'單位'} × ${n(o.price)} Token = ${n(o.quantity*o.price)} Token · ${o.seller_name}`),action(o.seller===owner?'取消掛單':'購買整批',{action:o.seller===owner?'cancel-offer':'buy-offer',companyId:o.company_id,offerId:o.id},`確認${o.seller===owner?'取消掛單':kind==='shares'?'使用個人 Token 買入股份':'使用公司資金採購營運補給'}？`));root.append(x);}if(!list.length)root.append(E('p','目前沒有待成交掛單。'));}
 function shares(c){if(!c||c.status==='private'){root.append(E('p','請到公司名錄選擇一家上市公司。'));return;}const d=c.data,x=card(c.logo+' '+c.name+' · 股權市場');x.append(E('p',`參考價 ${n(d.quote)} Token／股 · 每 5 分鐘更新 · 公開認購剩餘 ${n(d.primary)} 股`));x.append(E('p','股票由玩家互相買賣，系統不回購。不開放融資／做空，不受核彈直接改價。董事長鎖股 7 天後，每日最多掛賣 5 萬股。'));
  if(d.listing?.state!=='normal')x.append(E('p',`狀態：${({warning:'低價警示',observation:'處置觀察',notice:'下市預告',delisted:'已下市'})[d.listing?.state]||c.status} · 剩餘 ${n((d.listing?.remaining||0)*5)} 個開盤分鐘。公司清算以實際剩餘資產為上限。`,'company-alert'));
  if(c.status==='listed'){const qty=field(x,'股數','number',100),price=field(x,'掛賣單價','number',d.quote);x.append(action('認購新股',()=>({action:'subscribe',quantity:Number(qty.value)}),'確認以發行價認購？資金將進公司。'),action('掛賣持股',()=>({action:'offer-shares',quantity:Number(qty.value),price:Number(price.value)}),'確認保留此筆股份掛賣？需要其他玩家買入才會成交。'));}root.append(x);
  root.append(table(['時間','參考價'],[...(d.history||[])].slice(-12).reverse().map(p=>[date(p.t),n(p.p)])),E('h3','股東名冊'),table(['玩家','持股','占已發行股數','我的成本／已實現損益'],c.holdings.map(h=>[h.name,n(h.quantity),h.percent.toFixed(2)+'%',h.playerId===owner?n(h.cost)+'／'+n(h.realized):'—'])));for(const news of d.news||[])root.append(E('p',date(news.t)+' '+news.text));offers('shares');}
 function goods(c){if(c?.own&&c.status!=='closed'){const x=card('販售公司產品');x.append(E('p',`可用成品 ${n(c.data.goods)}。各產業補給每小時消耗 1 單位、提升產能；生技補給另減疲勞。玩家交易獲利不計上市資格。`));const q=field(x,'上架數量','number',10),p=field(x,'單位售價 Token','number',6000);const listGoods = action('上架公司產品',()=>({action:'offer-goods',quantity:Number(q.value),price:Number(p.value)}),'確認把成品交由市場保管？');
   if (c.strikingPetIds?.length) {
    listGoods.disabled = true;
    x.append(E('p','員工罷工中，復工後可上架與交貨。','company-alert'));
   }
   x.append(listGoods);root.append(x);}offers('goods');}
 function paint(){root.replaceChildren();$('companyRetry').hidden=!pending;$('companyRetry').disabled=busy;for(const b of dialog.querySelectorAll('[data-company-tab]'))b.setAttribute('aria-pressed',String(b.dataset.companyTab===tab));$('companyRefresh').disabled=busy;if(!data){root.append(E('p','正在取得公司資料…'));return;}const c=data.company;if(tab==='directory')directory();else if(tab==='staff')staff(c);else if(tab==='shares')shares(c);else if(tab==='goods')goods(c);else overview(c);}
 async function load(){identify();if(busy||!owner)return;busy=true;const g=generation;try{const r=await cloud.request('companies?company='+encodeURIComponent(selected)+'&page='+page);if(g!==generation||owner!==cloud.player?.id)return;data=r;if(!selected)selected=r.company?.id||'';$('companyStatus').textContent=r.company?.catchupPending?'正在補算營運…':'資料已同步。';}catch(e){$('companyStatus').textContent=e.message;}finally{busy=false;paint();}if(data?.company?.catchupPending&&dialog.open)setTimeout(()=>void load(),800);}
 async function send(payload){identify();if(busy||!enabled())return;if(pending&&payload){notice('請先重試上一筆公司操作。');return;}if(!pending)stash({id:crypto.randomUUID(),companyId:selected||undefined,...payload});busy=true;paint();const g=generation;try{const r=await cloud.mutate('companies?company='+encodeURIComponent(selected)+'&page='+page,pending);if(g!==generation||owner!==cloud.player?.id)return;data=r;selected=r.company?.id||selected;stash(null);$('companyStatus').textContent=r.outcome?.message||'完成';notice(r.outcome?.message||'完成');}catch(e){
  const staleQuote = e.status === 409 && ['recover','research'].includes(pending?.action);
  if([400,401,403,404,409].includes(e.status))stash(null);
  if (staleQuote && owner === cloud.player?.id && g === generation) {
   busy = false;
   await load();
  }
  $('companyStatus').textContent=e.message;
 }finally{busy=false;paint();}}
 for(const b of dialog.querySelectorAll('[data-company-tab]'))b.onclick=()=>{tab=b.dataset.companyTab;paint();};
 function launch(){if(!enabled())return;identify();open('companiesDialog');void load();}
 $('companiesButton').onclick=launch;$('stockCompaniesButton').onclick=()=>{tab='directory';launch();};$('companyMine').onclick=()=>{selected=data?.mine||'';tab='overview';void load();};$('companyRefresh').onclick=()=>void load();$('companyRetry').onclick=()=>void send(null);
}

import {shopItem} from './catalog.mjs';
import {drawPet} from './pet-art.mjs';
import {paintSupplyPortrait} from './supply-portrait.mjs';

export function initPlayerTrading(cloud,{enabled,open,assets}){
 const $=id=>document.getElementById(id),el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};let data=null,busy=false,pending=null,owner=null,page=0;
 const key=()=>`angus-player-trade:${cloud.player?.id}`;
 function identify(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;data=null;page=0;try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}}
 function save(v){pending=v;try{if(v)localStorage.setItem(key(),JSON.stringify(v));else localStorage.removeItem(key());}catch{}}
 const petPortraits=new WeakMap();
 function paintPet(canvas){
  const pet=petPortraits.get(canvas),ctx=canvas.getContext('2d');
  if(!ctx||!pet?.target||!assets())return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawPet(ctx,assets(),pet.target,160,104,190,pet.stage,0,-1,true,pet.zombie);
 }
 function portrait(itemId,pet,name){
  const canvas=el('canvas');
  canvas.width=320;canvas.height=210;canvas.className='trade-portrait';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',name+'的商品圖');
  if(pet){petPortraits.set(canvas,pet);canvas.dataset.petPortrait='';paintPet(canvas);}
  else paintSupplyPortrait(canvas,shopItem(itemId));
  return canvas;
 }
 function paintSelection(){
  const value=$('playerTradeItem').value,preview=$('playerTradePreview');
  const pet=value.startsWith('pet:')?data?.pets.find(p=>p.id===value.slice(4)):null;
  const item=value.startsWith('item:')?shopItem(value.slice(5)):null;
  preview.hidden=!pet&&!item;preview.replaceChildren();
  if(pet||item)preview.append(portrait(item?.id,pet,pet?.name||item.name));
 }
 function offerCard(o){
  const card=el('section');card.className='pet-card';
  const itemId=o.itemId||data.items.find(i=>i.name===o.name)?.id;
  card.append(portrait(itemId,o.pet,o.name),el('strong',`${o.name} ×${o.quantity}`),
   el('p',`賣家 ${o.sellerName} · 整批 ${o.price.toLocaleString()} Token`));
  if(o.pet)card.append(el('p',`Lv.${o.pet.level} · 進化階 ${o.pet.stage} · HP ${o.pet.hp}/${o.pet.maxHp} · 忠誠 ${o.pet.loyalty}${o.pet.zombie?' · 喪屍':''}`));
  const own=o.seller===owner,b=el('button',own?'下架取回':'購買整批');
  b.disabled=busy||!!pending||!!cloud.player?.isGm;
  b.onclick=()=>{if(confirm(own?'下架並取回商品？':`支付 ${o.price.toLocaleString()} Token 購買整批 ${o.name}？`))void send({action:own?'cancel':'buy',offerId:o.id});};
  card.append(b);return card;
 }
 function paint(){
  const list=$('playerTradeOffers');list.replaceChildren();if(!data)return;
  page=Math.min(page,Math.max(0,Math.ceil(data.offers.length/50)-1));
  $('playerTradePage').textContent=`第 ${page+1} 頁 · 共 ${data.offers.length} 筆`;
  $('playerTradePrev').disabled=busy||page===0;$('playerTradeNext').disabled=busy||(page+1)*50>=data.offers.length;
  for(const offer of data.offers.slice(page*50,(page+1)*50))list.append(offerCard(offer));
  if(!data.offers.length)list.append(el('p','目前沒有上架商品。'));
 const select=$('playerTradeItem'),selected=select.value;select.replaceChildren();for(const i of data.items.filter(i=>i.count>0)){const o=el('option',`${i.name} · 持有 ${i.count}`);o.value='item:'+i.id;select.append(o);}for(const p of data.pets.filter(p=>!p.dead&&!p.companyJob)){const o=el('option',`${p.name} Lv.${p.level} #${p.id.slice(-6)}`);o.value='pet:'+p.id;select.append(o);}
 if([...select.options].some(o=>o.value===selected))select.value=selected;
 paintSelection();
 $('playerTradeList').disabled=busy||!!pending||!select.options.length||!!cloud.player?.isGm;$('playerTradeRetry').hidden=!pending;$('playerTradeRetry').disabled=busy;
 }
 async function load(){identify();if(busy)return;busy=true;const account=owner;try{const result=await cloud.request('trading');if(account!==cloud.player?.id)return;data=result;}catch(e){$('playerTradeStatus').textContent=e.message;}finally{busy=false;paint();}}
 async function send(input){if(busy)return;identify();if(!pending)save({id:crypto.randomUUID(),...input});busy=true;paint();const account=owner;try{const result=await cloud.mutate('trading',pending);if(account!==cloud.player?.id)return;data=result;save(null);$('playerTradeStatus').textContent=data.outcome.message;}catch(e){$('playerTradeStatus').textContent=e.message;if(e.status&&e.status<500)save(null);}finally{busy=false;paint();}}
 $('playerTradeItem').addEventListener('change',paintSelection);
 let redrawFrame=0;
 window.addEventListener('pet-art-ready',()=>{
  if(!$('playerTradeDialog').open||redrawFrame)return;
  redrawFrame=requestAnimationFrame(()=>{
   redrawFrame=0;
   for(const canvas of $('playerTradeDialog').querySelectorAll('[data-pet-portrait]'))paintPet(canvas);
  });
 });
 $('playerTradePrev').onclick=()=>{page--;paint();};$('playerTradeNext').onclick=()=>{page++;paint();};
 $('playerTradeButton').onclick=()=>{if(enabled()){open('playerTradeDialog');void load();}};$('playerTradeRefresh').onclick=()=>void load();$('playerTradeRetry').onclick=()=>void send(pending);
 $('playerTradeList').onclick=()=>{const value=$('playerTradeItem').value,kind=value.slice(0,value.indexOf(':')),item=value.slice(value.indexOf(':')+1),quantity=kind==='pet'?1:Number($('playerTradeQuantity').value),price=Number($('playerTradePrice').value);if(!Number.isSafeInteger(price)||price<1||!Number.isSafeInteger(quantity)||quantity<1){$('playerTradeStatus').textContent='請輸入正整數售價與數量。';return;}if(confirm(`整批售價 ${price.toLocaleString()} Token、數量 ${quantity}。上架後由交易所保管，確定？`))void send({action:'list',kind,item,quantity,price});};
 $('weeklyAssetsButton').onclick=async()=>{if(!enabled())return;open('weeklyAssetsDialog');$('weeklyAssetsRows').replaceChildren(el('p','載入本週快照…'));try{const r=await cloud.request('wealth');$('weeklyAssetsTime').textContent='快照時間：'+new Date(r.created_at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'});$('weeklyAssetsRows').replaceChildren();r.data.forEach((p,i)=>{const row=el('p',`${i+1}. ${p.name} · ${Math.round(p.total).toLocaleString()} Token（現金 ${p.cash.toLocaleString()}／股票 ${Math.round(p.stocks).toLocaleString()}／槓桿淨權益 ${Math.round(p.margin).toLocaleString()}）`);$('weeklyAssetsRows').append(row);});}catch(e){$('weeklyAssetsRows').textContent=e.message;}};
 let incomeBusy=false;async function heartbeat(){if(incomeBusy||!enabled()||!cloud.player||cloud.mutating||cloud.flushing)return;incomeBusy=true;try{const r=await cloud.mutate('income',{});$('petIncomeStatus').textContent=r.income.rate?`寵物收益 +5 Token／秒 · 累計 ${r.income.total.toLocaleString()}`:'寵物收益：帶一隻存活寵物出海即可啟動';}catch{}finally{incomeBusy=false;}}
 setInterval(()=>void heartbeat(),15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void heartbeat();});
}

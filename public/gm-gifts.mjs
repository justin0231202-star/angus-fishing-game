import {fishingLevel} from './xp-equipment.mjs';
import {jobProgress,professionById} from './professions.mjs';
import {GM_GIFT_ITEMS,MAX_GIFT_QUANTITY} from './catalog.mjs';
import {eventId} from './cloud.mjs';
const STORE='angus-gm-gift-v1';
const read=()=>{try{const item=JSON.parse(localStorage.getItem(STORE)||'null');return item&&typeof item==='object'?{...item,action:['reclaim','gift-item'].includes(item.action)?item.action:'gift'}:null;}catch{return null;}};
const write=value=>{try{if(value)localStorage.setItem(STORE,JSON.stringify(value));else localStorage.removeItem(STORE);}catch{}};

export function initGmGifts(cloud,{enabled,setBusy,get=id=>document.getElementById(id)}){
  let pending=read(),draft=null,busy=false,listing=false,offset=0,hasMore=false,entries=[];
  const label=action=>action==='reclaim'?'收回':action==='gift-item'?'贈送道具':'贈送';
  for(const item of GM_GIFT_ITEMS){const option=document.createElement('option');option.value=item.id;option.textContent=item.name+(item.consumable?'':'（永久造型）');get('gmItemSelect').append(option);}
  get('gmItemSelect').value=GM_GIFT_ITEMS[0].id;
  const selectedItem=()=>GM_GIFT_ITEMS.find(x=>x.id===get('gmItemSelect').value);
  function itemQuantity(delta=0){const max=selectedItem()?.consumable?MAX_GIFT_QUANTITY:1;get('gmItemQuantity').value=String(Math.max(1,Math.min(max,(Math.trunc(Number(get('gmItemQuantity').value))||1)+delta)));paint();}
  get('gmItemSelect').addEventListener('change',()=>itemQuantity());get('gmItemQuantity').addEventListener('change',()=>itemQuantity());get('gmItemMinus').addEventListener('click',()=>itemQuantity(-1));get('gmItemPlus').addEventListener('click',()=>itemQuantity(1));
  function paint(){
    const locked=busy||!!pending||!!draft;
    for(const id of ['gmGiftTarget','gmGiftAmount','gmGiftSearch','gmGiftSearchButton','gmItemSelect','gmItemQuantity'])get(id).disabled=locked||listing;
    get('gmGiftPrev').disabled=locked||listing||offset===0;get('gmGiftNext').disabled=locked||listing||!hasMore;
    for(const [id,action] of [['gmGiftSubmit','gift'],['gmReclaimSubmit','reclaim']]){
      get(id).disabled=busy||listing||!!draft||!cloud.player?.isGm||!!pending&&pending.action!==action;
      get(id).textContent=busy&&pending?.action===action?`正在${label(action)}…`:pending?.action===action?`重試確認這筆${label(action)}`:`${label(action)} Token`;
    }
    const max=selectedItem()?.consumable?MAX_GIFT_QUANTITY:1;get('gmItemQuantity').max=String(max);
    get('gmItemMinus').disabled=locked||listing||Number(get('gmItemQuantity').value)<=1;get('gmItemPlus').disabled=locked||listing||Number(get('gmItemQuantity').value)>=max;
    get('gmItemSubmit').disabled=busy||listing||!!draft||!cloud.player?.isGm||!!pending&&pending.action!=='gift-item';get('gmItemSubmit').textContent=pending?.action==='gift-item'?(busy?'正在贈送…':'重試確認這筆道具贈送'):'贈送道具';
    get('gmItemHint').textContent=selectedItem()?.consumable?'可贈送 1～9,999 個；直接存入所選玩家背包。':'永久造型每人限 1 件，贈送後不會自動換裝。';
    get('gmReclaimConfirm').hidden=!draft;
    get('gmReclaimConfirmButton').disabled=busy||!draft;
    get('gmReclaimCancel').disabled=busy;
    get('gmGiftPage').textContent=`第 ${Math.floor(offset/30)+1} 頁`;
  }
  function populate(){
    const select=get('gmGiftTarget'),selected=pending?.targetId||select.value;select.replaceChildren();
    const rows=pending&&!entries.some(p=>p.id===pending.targetId)?[{id:pending.targetId,name:pending.targetName},...entries]:entries;
    const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=rows.length?'請選擇玩家':'沒有符合的玩家';select.append(placeholder);
    for(const player of rows){const option=document.createElement('option');option.value=player.id;option.textContent=`${player.name} · ${player.id.slice(0,8)}${player.profession?' · '+professionById(player.profession)?.name+' Lv.'+jobProgress(player.jobXp).level:' · Lv.'+fishingLevel(player.fishingXp).level}${Number.isFinite(player.score)?' · '+player.score.toLocaleString()+' Token':''}`;select.append(option);}
    select.value=rows.some(p=>p.id===selected)?selected:'';
    if(pending?.action==='gift-item'){get('gmItemSelect').value=pending.itemId;get('gmItemQuantity').value=String(pending.quantity);}else if(pending)get('gmGiftAmount').value=String(pending.amount);
  }
  async function list(){
    if(listing||busy||draft||!cloud.player?.isGm)return;listing=true;paint();
    try{const data=await cloud.request('gm',{method:'POST',body:JSON.stringify({action:'players',search:get('gmGiftSearch').value,offset})});entries=data.entries;hasMore=data.hasMore;populate();}
    catch(error){get('gmGiftStatus').textContent=error.message;}
    finally{listing=false;paint();}
  }
  get('gmGiftSearchForm').addEventListener('submit',event=>{event.preventDefault();if(pending||draft||busy||listing)return;offset=0;void list();});
  get('gmGiftPrev').addEventListener('click',()=>{if(pending||draft||busy||listing||!offset)return;offset=Math.max(0,offset-30);void list();});
  get('gmGiftNext').addEventListener('click',()=>{if(pending||draft||busy||listing||!hasMore)return;offset+=30;void list();});
  async function send(){
    if(!pending||busy||!cloud.player?.isGm||pending.playerId!==cloud.player.id||!enabled())return;
    const operation=pending.action,verb=label(operation);
    busy=true;setBusy(true);paint();get('gmGiftStatus').textContent=`正在確認${verb}結果…`;
    try{
      const data=await cloud.mutate('gm',{action:operation,id:pending.id,targetId:pending.targetId,...(operation==='gift-item'?{itemId:pending.itemId,quantity:pending.quantity}:{amount:pending.amount})}),result=operation==='gift-item'?data.itemGift:data[operation];
      const target=entries.find(p=>p.id===result.targetId);if(target&&Number.isFinite(data.balance))target.score=data.balance;
      pending=null;write(null);populate();get('gmGiftStatus').textContent=operation==='gift-item'?`已贈送 ${result.targetName}（${result.targetId.slice(0,8)}）${result.itemName} × ${result.quantity.toLocaleString()}。`:`已${verb} ${result.targetName}（${result.targetId.slice(0,8)}）${result.amount.toLocaleString()} Token。${Number.isFinite(data.balance)?`目前餘額 ${data.balance.toLocaleString()} Token。`:''}`;
    }catch(error){
      if([400,401,403,409].includes(error.status)){pending=null;write(null);}
      get('gmGiftStatus').textContent=error.message+(pending?` 請重試確認同一筆${verb}，不會重複${operation==='reclaim'?'扣除 Token':operation==='gift-item'?'贈送道具':'增加 Token'}。`:'');
    }finally{busy=false;setBusy(false);paint();}
  }
  get('gmGiftForm').addEventListener('submit',async event=>{
    event.preventDefault();if(busy||listing||draft||!cloud.player?.isGm||!enabled())return;
    if(pending?.playerId!==cloud.player.id){pending=null;write(null);}
    const action=event.submitter?.id==='gmReclaimSubmit'?'reclaim':event.submitter?.id==='gmGiftSubmit'?'gift':pending?.action||'gift';
    if(pending){if(pending.action===action)await send();return;}
    const target=entries.find(p=>p.id===get('gmGiftTarget').value),amount=Number(get('gmGiftAmount').value);
    if(!target||!Number.isSafeInteger(amount)||amount<1||amount>1000000000){get('gmGiftStatus').textContent='請選擇玩家，並輸入 1～1,000,000,000 的整數 Token。';return;}
    const request={id:eventId(),playerId:cloud.player.id,action,targetId:target.id,targetName:target.name,amount};
    if(action==='reclaim'){
      if(Number.isFinite(target.score)&&target.score<amount){get('gmGiftStatus').textContent='收回數量超過目前顯示的餘額，請按「查詢」更新餘額後再試。';return;}
      draft=request;get('gmReclaimTarget').textContent=`${target.name}（${target.id.slice(0,8)}）`;
      get('gmReclaimAmount').textContent=`−${amount.toLocaleString()} Token`;
      get('gmReclaimBalance').textContent=Number.isFinite(target.score)?`目前 ${target.score.toLocaleString()} → 預計剩餘 ${(target.score-amount).toLocaleString()} Token`:'確認後依玩家的最新餘額扣除。';
      get('gmGiftStatus').textContent='請確認下方玩家與收回數量。';paint();get('gmReclaimCancel').focus();return;
    }
    pending=request;write(pending);await send();
  });
  get('gmItemGiftForm').addEventListener('submit',async event=>{
    event.preventDefault();if(busy||listing||draft||!cloud.player?.isGm||!enabled())return;
    if(pending?.playerId!==cloud.player.id){pending=null;write(null);}
    if(pending){if(pending.action==='gift-item')await send();return;}
    const target=entries.find(p=>p.id===get('gmGiftTarget').value),item=selectedItem(),quantity=Number(get('gmItemQuantity').value);
    if(!target||!item||!Number.isSafeInteger(quantity)||quantity<1||quantity>(item.consumable?MAX_GIFT_QUANTITY:1)){get('gmGiftStatus').textContent='請先選擇玩家，並輸入有效的道具數量。';return;}
    pending={id:eventId(),action:'gift-item',playerId:cloud.player.id,targetId:target.id,targetName:target.name,itemId:item.id,quantity};write(pending);await send();
  });
  get('gmReclaimCancel').addEventListener('click',()=>{if(busy)return;draft=null;paint();get('gmGiftStatus').textContent='已取消收回，玩家 Token 未變動。';get('gmReclaimSubmit').focus();});
  get('gmReclaimConfirmButton').addEventListener('click',async()=>{
    if(!draft||busy||!cloud.player?.isGm||draft.playerId!==cloud.player.id||!enabled())return;
    pending=draft;draft=null;write(pending);await send();
  });
  get('gmDialog').addEventListener('close',()=>{draft=null;paint();});
  return {paint,open(){
    if(!cloud.player?.isGm)return;
    draft=null;
    if(pending?.playerId!==cloud.player.id){pending=null;write(null);}
    if(pending){populate();get('gmGiftStatus').textContent=`有一筆待確認的${label(pending.action)}，請按重試取得結果。`;}
    void list();
  }};
}

import {ROBBERY_MAX_AMOUNT,ROBBERY_PAGE_SIZE} from './robbery-rules.mjs';
import {eventId} from './cloud.mjs';
const fmt=n=>Number(n||0).toLocaleString('zh-TW');
const when=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
export function initRobbery(cloud,{enabled,open,notice}){
 const $=id=>document.getElementById(id),dialog=$('robberyDialog');
 let owner=null,data=null,pending=null,busy=false,loading=false,listing=false,mode='rob',currentCase=null,selected=null,casePage=0,playerPage=0,players=[],hasPlayers=false,generation=0,rosterGeneration=0,lastLoad=0;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const key=()=>`angus-robbery:${owner}`;
 function identify(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;data=null;selected=null;currentCase=null;casePage=0;playerPage=0;generation++;rosterGeneration++;$('robberyPicker').hidden=true;$('robberyCases').replaceChildren();$('robberyPlayers').replaceChildren();$('robberySummary').replaceChildren();try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}}
 function stash(value){pending=value;try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{}}
 function controls(){
  const locked=busy||!!pending,amount=Number($('robberyAmount').value),valid=Number.isSafeInteger(amount)&&amount>0&&amount<=ROBBERY_MAX_AMOUNT;
  $('robberyNew').disabled=locked||!cloud.player?.robberyCards||!!cloud.player?.isGm;
  $('robberyRefresh').disabled=busy||loading;$('robberyRetry').hidden=!pending;$('robberyRetry').disabled=busy;
  $('robberyCasePrev').disabled=busy||casePage===0;$('robberyCaseNext').disabled=busy||!data?.hasMore;$('robberyCasePage').textContent=`第 ${casePage+1} 頁`;
  $('robberyPlayerPrev').disabled=locked||listing||playerPage===0;$('robberyPlayerNext').disabled=locked||listing||!hasPlayers;$('robberyPlayerPage').textContent=`第 ${playerPage+1} 頁`;
  $('robberyAmount').disabled=locked;$('robberyPickerCancel').disabled=busy;
  $('robberySelection').textContent=selected?`已選擇：${selected.name} · ${selected.profession} Lv.${selected.level} · #${selected.id.slice(-8)}`:'尚未選擇玩家。';
  $('robberyConfirm').textContent=mode==='guess'?'確認指認 · 只有一次機會':'消耗 1 張強劫卡並凍結雙方款項';
  $('robberyConfirm').disabled=locked||!selected||(mode==='guess'?!currentCase:!valid||amount>cloud.player?.score||!cloud.player?.robberyCards);
  $('robberyAmountHint').textContent=valid?`你的可用 Token：${fmt(cloud.player?.score)}。使用後，你與對方各凍結 ${fmt(amount)} Token，合計 ${fmt(2*amount)} Token；對方餘額由系統確認。`:'請填入有效的正整數金額。';
  for(const b of $('robberyCases').querySelectorAll('button'))b.disabled=locked;
  for(const b of $('robberyPlayers').querySelectorAll('button'))b.disabled=locked;
 }
 function paint(){
  if(!data){controls();return;}
  const summary=$('robberySummary');summary.replaceChildren();
  for(const [label,value] of [['可用 Token',fmt(cloud.player?.score)],['我被保管的 Token',fmt(data.held)],['待我猜人',`${data.awaiting} 件`],['強劫卡',`${cloud.player?.robberyCards||0} 張`]]){const n=el('div');n.append(el('small',label),el('strong',value));summary.append(n);}
  const holder=$('robberyCases');holder.replaceChildren();
  if(!data.cases.length)holder.append(el('p','目前沒有強劫案件。收到強劫通知後，可以從這裡選人猜測。','robbery-empty'));
  for(const c of data.cases){const incoming=c.role==='victim',card=el('article',undefined,'robbery-case '+(c.status==='pending'?'is-pending':'')),header=el('div',undefined,'robbery-case-heading');
   header.append(el('h4',incoming?'有人對你發動強劫':`你對 ${c.victimName} 發動強劫`),el('span',c.status==='pending'?(incoming?'等你指認':'等待對方'):(c.status==='caught'?'強劫者被認出':'強劫者得逞'),'robbery-badge'));card.append(header,el('small',`${when(c.createdAt)} · 案件 #${c.id.slice(-8)}`),el('p',`雙方各 ${fmt(c.amount)} Token · 總保管款 ${fmt(2*c.amount)} Token`));
   if(c.status==='pending'){
    card.append(el('p',incoming?'對方身分保密。猜對取得自己的款項與對方保證金；猜錯兩筆款項都歸對方。':'你的保證金與對方款項由系統保管，等待對方選出嫌疑人。'));
    if(incoming){const b=el('button','選擇嫌疑人 · 只能猜一次','primary');b.type='button';b.onclick=()=>void picker('guess',c);card.append(b);}
   }else{card.append(el('p',`強劫者：${c.attackerName||'身分未揭露'} · 受害者：${c.victimName}`),el('p',`指認：${c.guessedName} · ${when(c.settledAt)} 結算`),el('strong',c.received?`你收到 ${fmt(c.received)} Token（包含取回的款項）`:`你原先保管的 ${fmt(c.amount)} Token 已交給對方。`,c.received?'robbery-win':'robbery-loss'));}
   holder.append(card);
  }
  controls();
 }
 async function load(){
  if(loading||!cloud.player)return;identify();loading=true;lastLoad=Date.now();const turn=++generation,pid=owner,revision=cloud.revision;controls();
  try{const result=await cloud.request('robbery?offset='+casePage*ROBBERY_PAGE_SIZE);if(turn!==generation||cloud.player?.id!==pid)return;data=result;
   if(cloud.revision===revision&&!cloud.mutating&&!cloud.flushing&&!cloud.queue?.length){cloud.player=result.player;cloud.revision++;cloud.onRecord(result.player);}
   paint();if(currentCase){const updated=data.cases.find(c=>c.id===currentCase.id);if(updated&&updated.status!=='pending'){$('robberyPicker').hidden=true;selected=null;currentCase=null;$('robberyStatus').textContent='此案件已在其他頁面結算。';}}
  }catch(e){$('robberyStatus').textContent=e.message;}finally{loading=false;controls();}
 }
 async function roster(){
  identify();if(busy||pending)return;listing=true;const turn=++rosterGeneration,pid=owner;controls();
  try{const params=new URLSearchParams({mode:'players',search:$('robberySearch').value,offset:String(playerPage*ROBBERY_PAGE_SIZE)});if(mode==='guess'&&currentCase)params.set('case',currentCase.id);
   const result=await cloud.request('robbery?'+params);if(turn!==rosterGeneration||cloud.player?.id!==pid)return;players=result.players;hasPlayers=result.hasMore;paintPlayers();
  }catch(e){$('robberyStatus').textContent=e.message;}finally{if(turn===rosterGeneration){listing=false;controls();}}
 }
 function paintPlayers(){const holder=$('robberyPlayers');holder.replaceChildren();for(const p of players){const b=el('button',undefined,'robbery-player');b.type='button';b.setAttribute('aria-pressed',String(selected?.id===p.id));b.append(el('strong',p.name),el('span',`${p.profession} Lv.${p.level}`),el('small','#'+p.id.slice(-8)));b.onclick=()=>{selected=p;paintPlayers();controls();};holder.append(b);}if(!players.length)holder.append(el('p','沒有符合的玩家；可清空搜尋瀏覽所有人。'));}
 async function picker(kind,c=null){
  if(busy||pending)return;identify();mode=kind;currentCase=c;selected=null;playerPage=0;players=[];hasPlayers=false;$('robberySearch').value='';$('robberyPicker').hidden=false;
  $('robberyPickerTitle').textContent=kind==='guess'?'你認為是誰？':'挑選強劫目標';$('robberyPickerHint').textContent=kind==='guess'?`案件 #${c.id.slice(-8)} · 你的 ${fmt(c.amount)} Token 與對方同額保證金等待判定。選完後還會再確認一次，確認後不能改答案。`:'可搜尋暱稱或翻頁瀏覽所有可選玩家，包含離線玩家；每人顯示職業與目前等級。';
  $('robberyAmountRow').hidden=kind==='guess';paintPlayers();controls();$('robberyPicker').scrollIntoView?.({block:'nearest'});await roster();
 }
 async function send(payload){
  if(busy||!enabled())return;identify();if(pending&&payload){notice('請先確認上一筆強劫操作的結果。');return;}if(!pending)stash(payload);if(!pending)return;
  busy=true;generation++;controls();const pid=owner;
  try{const result=await cloud.mutate('robbery',pending);if(cloud.player?.id!==pid)return;stash(null);data=result;casePage=0;selected=null;currentCase=null;$('robberyPicker').hidden=true;
   const c=result.outcome,message=c.status==='pending'?`強劫已成立，雙方各 ${fmt(c.amount)} Token 已交由系統保管。`:c.role==='attacker'?(c.status==='escaped'?`對方猜錯了！已收到 ${fmt(c.received)} Token，包含強劫款與退回的保證金。`:'對方猜對了！你的保證金已交給對方。'):c.received?`你猜對了！強劫者是「${c.attackerName}」。已收到 ${fmt(c.received)} Token，包含返還款項與對方保證金。`:`你猜錯了，強劫者身分不公布，系統已將保管款交給對方。`;$('robberyStatus').textContent=message;notice(message);paint();
  }catch(e){$('robberyStatus').textContent=e.message;notice(e.message);if(e.status&&e.status<500){stash(null);await load();}}
  finally{busy=false;controls();}
 }
 function confirm(){
  if(!selected||busy||pending)return;
  if(mode==='guess'){const c=currentCase;if(!c)return;if(!window.confirm(`你確定「${selected.name} · ${selected.profession} Lv.${selected.level} · #${selected.id.slice(-8)}」就是強劫者？\n只有一次機會，不能改答案。\n猜對：收到 ${fmt(2*c.amount)} Token。\n猜錯：你被保管的 ${fmt(c.amount)} Token 交給對方。`))return;void send({id:eventId(),action:'guess',caseId:c.id,suspectId:selected.id});}
  else{const amount=Number($('robberyAmount').value);if(!Number.isSafeInteger(amount)||amount<1||amount>ROBBERY_MAX_AMOUNT)return;if(!window.confirm(`對「${selected.name} · #${selected.id.slice(-8)}」使用 1 張強劫卡？\n你押 ${fmt(amount)} Token，對方也凍結 ${fmt(amount)} Token。\n對方猜對，兩筆款項歸對方；猜錯，兩筆款項歸你。\n未猜前持續保管，卡片用掉不退還。`))return;void send({id:eventId(),action:'rob',targetId:selected.id,amount});}
 }
 async function show(useCard=false){if(!enabled())return;identify();for(const id of ['backpackDialog','noticeDialog'])if($(id).open)$(id).close();open('robberyDialog');$('robberyStatus').textContent=pending?'上一筆操作尚待確認，請使用重試按鈕。':'凍結款與結果由系統保管，離線不會遺失。';await load();if(useCard&&!pending&&cloud.player?.robberyCards)await picker('rob');}
 $('backpackRobbery').onclick=()=>void show();$('noticeRobbery').onclick=()=>void show();$('robberyNew').onclick=()=>void picker('rob');$('robberyRefresh').onclick=()=>void load();$('robberyConfirm').onclick=confirm;$('robberyRetry').onclick=()=>void send();$('robberyAmount').oninput=controls;
 $('robberyPickerCancel').onclick=()=>{$('robberyPicker').hidden=true;rosterGeneration++;listing=false;selected=null;currentCase=null;controls();};
 $('robberySearchForm').onsubmit=e=>{e.preventDefault();playerPage=0;void roster();};$('robberyPlayerPrev').onclick=()=>{playerPage=Math.max(0,playerPage-1);void roster();};$('robberyPlayerNext').onclick=()=>{playerPage++;void roster();};
 $('robberyCasePrev').onclick=()=>{casePage=Math.max(0,casePage-1);void load();};$('robberyCaseNext').onclick=()=>{casePage++;void load();};
 setInterval(()=>{if(dialog.open&&!document.hidden&&!busy){controls();if(Date.now()-lastLoad>15000)void load();}},1000);
 return {open:show};
}

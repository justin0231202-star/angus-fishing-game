import {COMPANIES} from './stock-rules.mjs';
import {BACKPACK_SIZE,backpackStacks} from './backpack-rules.mjs';
export function initBackpack(cloud,{enabled,open,activate,used}){
 const $=id=>document.getElementById(id);let data=null,busy=false,pending=null,owner=null,signature='';
 const key=()=>`angus-backpack-use:${cloud.player?.id}`;
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function identify(){if(owner===cloud.player?.id)return;owner=cloud.player?.id;data=null;try{pending=JSON.parse(localStorage.getItem(key())||'null');}catch{pending=null;}}
 function stash(v){pending=v;try{if(v)localStorage.setItem(key(),JSON.stringify(v));else localStorage.removeItem(key());}catch{}}
 function paint(){const stacks=backpackStacks(cloud.player),next=JSON.stringify([owner,stacks.map(i=>[i.id,i.count]),busy,pending?.id,data?.health]);if(next===signature)return;signature=next;const grid=$('backpackGrid');grid.replaceChildren();$('backpackCount').textContent=`${stacks.length} / ${BACKPACK_SIZE} 格 · 同類物品自動堆疊`;
  for(let i=0;i<BACKPACK_SIZE;i++){const item=stacks[i],cell=el('button');cell.type='button';cell.className='backpack-slot';cell.disabled=busy||!item||!!pending;cell.setAttribute('aria-label',item?`${item.name}，持有 ${item.count===Infinity?'無限':item.count}，點選使用`:`空格 ${i+1}`);
   if(item){const icon=el('span',item.icon),name=el('strong',item.name),count=el('small',item.count===Infinity?'∞':'×'+item.count.toLocaleString());icon.className='backpack-icon';if(['red-potion','pet-red-potion'].includes(item.id)){const img=el('img');img.src='./'+item.id+'.svg';img.alt='';img.className='backpack-potion';cell.append(img,name,count);}else cell.append(icon,name,count);cell.title=item.description;cell.onclick=()=>select(item);}else cell.append(el('span','空'));grid.append(cell);}
  $('backpackRetry').hidden=!pending;$('backpackRetry').disabled=busy;$('backpackRefresh').disabled=busy;
  if(data?.health)$('backpackHealth').textContent=`人物 HP ${data.health.hp} / ${data.health.maxHp}`;
 }
 async function load(){if(busy||!cloud.player)return;identify();busy=true;paint();const pid=owner,revision=cloud.revision;try{const value=await cloud.request('backpack');if(owner!==pid||cloud.player?.id!==pid)return;data=value;if(cloud.revision===revision&&!cloud.mutating&&!cloud.flushing&&!cloud.queue?.length){cloud.player=value.player;cloud.revision++;cloud.onRecord(value.player);}}catch(e){$('backpackStatus').textContent=e.message;}finally{busy=false;paint();}}
 async function use(itemId,petId,extra={}){if(busy)return;if(!pending)stash({id:crypto.randomUUID(),action:itemId==='fake-news'?'publish-rumor':itemId==='stock-bottle'?'use-bottle':'use-potion',itemId,...extra,...(petId?{petId}:{})});const pid=owner;busy=true;paint();$('backpackPets').replaceChildren();try{const value=await cloud.mutate('backpack',pending);if(cloud.player?.id!==pid)return;data=value;stash(null);$('backpackStatus').textContent=value.outcome.message;used(value);}catch(e){$('backpackStatus').textContent=e.message;if(e.status&&e.status<500)stash(null);}finally{busy=false;paint();}}
 function select(item){$('backpackStatus').textContent=item.description;$('backpackPets').replaceChildren();
  if(item.id==='fake-news'){const box=$('backpackPets'),select=el('select');select.setAttribute('aria-label','傳聞公司');for(const c of COMPANIES){const o=el('option',c.name);o.value=c.symbol;select.append(o);}box.append(select);for(const [direction,label] of [['good','發布利多傳聞'],['bad','發布利空傳聞']]){const b=el('button',label);b.onclick=()=>{if(confirm('消耗 1 張假情報卡發布未證實傳聞？不會直接改變股價。'))void use(item.id,null,{symbol:select.value,direction});};box.append(b);}return;}
  if(item.id==='stock-bottle'){if(confirm('使用 1 個瓶中信，發布隨機利多或利空消息？全服會公告你的暱稱及影響。'))void use(item.id);return;}
  if(item.id==='red-potion'){if(confirm('是否使用 1 罐人物紅色藥水，恢復 50 HP？'))void use(item.id);return;}
  if(item.id==='pet-red-potion'){const holder=$('backpackPets');holder.append(el('h3','要替名下哪一隻寵物補血？'));for(const pet of data?.pets||[]){const b=el('button',`${pet.name} · Lv.${pet.level} · HP ${pet.hp}/${pet.maxHp}${pet.dead?' · 已死亡':pet.hp>=pet.maxHp?' · 已滿血':''} · #${pet.id.slice(-6)}`);b.type='button';b.className='secondary';b.disabled=busy||pet.dead||pet.hp>=pet.maxHp;b.onclick=()=>{if(confirm(`使用 1 罐寵物紅色藥水，為「${pet.name}」恢復 50 HP？`))void use(item.id,pet.id);};holder.append(b);}if(!data?.pets?.length)holder.append(el('p','尚未擁有寵物。'));return;}
  $('backpackDialog').close();activate(item.id);
 }
 $('backpackButton').onclick=()=>{if(!enabled())return;identify();signature='';$('backpackStatus').textContent='點選物品使用；每種物品只占一格。';$('backpackPets').replaceChildren();open('backpackDialog');paint();void load();};$('backpackRefresh').onclick=()=>void load();$('backpackRetry').onclick=()=>{if(pending)void use(pending.itemId,pending.petId);};
 return {paint(){$('backpackButton').disabled=!enabled();if($('backpackDialog').open){identify();paint();}}};
}

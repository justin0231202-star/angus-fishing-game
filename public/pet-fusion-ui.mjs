import {captureSprite} from './capture-rules.mjs';
import {FUSION_RECIPES,FUSION_LEVEL} from './fusion-data.mjs';
import {SPECIES} from './engine.mjs';
import {PET_STAGES} from './pet-rules.mjs';
import {drawPet} from './pet-art.mjs';
export function initPetFusion(options){
 const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
 let recipeId='free',chosen=['',''],scene=null,lastPaint=0,frame=0;
 const dialog=document.getElementById('petFusionScene'),canvas=document.getElementById('petFusionCanvas'),status=document.getElementById('petFusionStatus');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 document.getElementById('petFusionDone').onclick=()=>{scene=null;cancelAnimationFrame(frame);frame=0;dialog.close();};
 function reset(){cancelAnimationFrame(frame);frame=0;scene=null;dialog.close();chosen=['',''];}
 function paint(root,{pets,equipped,busy,pending,art,send}){
  root.replaceChildren();root.classList.add('fusion-workshop');
  root.append(node('h3','寵物合成工坊'),node('p','兩隻 Lv.20 以上的存活寵物，可依配方合成新的縫合夥伴。成功率 60%。不另外收取 Token。'));
  const warning=node('p','無論成功或失敗，兩隻材料都會永久消失；失敗不會產生新寵物，也無法用死者甦醒找回。');warning.className='pet-feed-warning';root.append(warning);
  const label=node('label','選擇配方 '),select=node('select');select.setAttribute('aria-label','合成配方');
  const free=node('option','自由合成 — 任意兩隻物種／人物／合成寵物');free.value='free';free.selected=recipeId==='free';select.append(free);
  for(const r of FUSION_RECIPES){const o=node('option',r.name+' — '+r.parents.map(id=>SPECIES.find(s=>s.id===id).name).join(' ＋ '));o.value=r.id;o.selected=r.id===recipeId;select.append(o);}select.disabled=busy||!!pending;
  select.onchange=()=>{recipeId=select.value;chosen=['',''];paint(root,{pets,equipped,busy,pending,art,send});};label.append(select);root.append(label);
  const recipe=FUSION_RECIPES.find(r=>r.id===recipeId)||{name:'隨機縫合夥伴',parents:[null,null],skill:'繼承第一隻的戰鬥風格'},target={kind:'fish',index:Math.max(0,SPECIES.findIndex(s=>s.id===recipe.speciesId))},preview=node('div');preview.className='fusion-preview';
  if(recipeId!=='free')preview.append(art(target,0,320,220));preview.append(node('h4',recipe.name),node('p','專屬絕招：'+recipe.skill));root.append(preview);
  const materialBox=node('div');materialBox.className='fusion-materials';
  const summary=node('p'),confirmButton=node('button','確認材料並合成');confirmButton.className='primary';
  const update=()=>{const picked=chosen.map(id=>pets.find(p=>p.id===id));confirmButton.disabled=busy||!!pending||(picked.some(p=>!p)||chosen[0]===chosen[1]);summary.textContent=picked.every(Boolean)?`成功後 Lv.${Math.floor((picked[0].level+picked[1].level)/2)} · 幼生 · 忠誠度 50 · 生命全滿。原本的進化與喪屍狀態不繼承。`:'請選擇兩隻材料。新寵物等級取平均（小數捨去），忠誠度 50。';};
  recipe.parents.forEach((speciesId,i)=>{
   const box=node('label',`材料 ${i+1} · ${speciesId?SPECIES.find(s=>s.id===speciesId).name:'不限物種'}`),picker=node('select');picker.setAttribute('aria-label',`合成材料 ${i+1}`);picker.append(node('option','請選擇寵物'));picker.firstChild.value='';
   const eligible=pets.filter(p=>(!speciesId||p.key==='fish:'+speciesId)&&!p.dead&&p.level>=FUSION_LEVEL);if(!eligible.some(p=>p.id===chosen[i]))chosen[i]='';
   for(const p of eligible){const o=node('option',`${p.name} · Lv.${p.level} · ${PET_STAGES[p.stage].name}${p.zombie?' · 喪屍':''} · 忠誠 ${p.loyalty} · #${p.id.slice(-8)}${p.id===equipped?' · 出戰中':''}`);o.value=p.id;o.selected=p.id===chosen[i];picker.append(o);}
   picker.disabled=busy||!!pending;picker.onchange=()=>{chosen[i]=picker.value;update();};box.append(picker,node('small',eligible.length?`可用 ${eligible.length} 隻`:'沒有符合條件的寵物，需先捕獲並升到 Lv.20。'));materialBox.append(box);
  });root.append(materialBox,summary);
  confirmButton.onclick=()=>{const materialIds=[...chosen],picked=materialIds.map(id=>pets.find(p=>p.id===id));if(picked.some(p=>!p))return;const list=picked.map(p=>`${p.name} Lv.${p.level} #${p.id.slice(-8)}`).join('\n');if(confirm(`將永久消耗：\n${list}\n\n60% 成功產生「${recipe.name}」；40% 失敗兩隻都消失。出戰材料會自動收回。確定合成？`))void send('fuse','',{materialIds});};root.append(confirmButton);
  if(pending){const retry=node('button','確認上次操作結果（不重新抽獎）');retry.className='secondary';retry.disabled=busy;retry.onclick=()=>void send(pending.action,pending.petId);root.append(retry);}
  root.append(node('p','開放全物種自由合成，含人物、同種不同個體與合成寵物；保留 10 組特殊配方。自由合成隨機左右或上下縫合，技能繼承第一隻戰鬥風格。'));update();
 }
 function play(event){scene={event,start:performance.now()};lastPaint=0;options.open('petFusionScene');tick();}
 function tick(){
  if(!scene||!dialog.open||document.hidden)return;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;tick();});
  const now=performance.now();if(now-lastPaint<1000/30)return;lastPaint=now;
  const elapsed=(now-scene.start)/1000,e=scene.event,loading=e.success&&!captureSprite(options.assets(),e.target)&&elapsed<12,t=loading?Math.min(2,elapsed):reduced?4:Math.min(4,elapsed),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.clearRect(0,0,w,h);const bg=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.7);bg.addColorStop(0,'#463765');bg.addColorStop(1,'#101c31');c.fillStyle=bg;c.fillRect(0,0,w,h);
  if(t<2){e.parents.forEach((p,i)=>{const x=w/2+(i?1:-1)*(w*.3)*(1-t/2);c.save();c.globalAlpha=1-t*.25;drawPet(c,options.assets(),p.target,x,h*.5,180,p.stage,t,i?-1:1,reduced,p.zombie);c.restore();});}
  if(t>=1&&t<3.2){c.strokeStyle='#b7fff1';c.lineWidth=3;c.globalAlpha=Math.min(1,(t-1)*2,3.2-t);for(let i=0;i<12;i++){const a=i*Math.PI/6+t*2,x=w/2+Math.cos(a)*100,y=h/2+Math.sin(a)*70;c.beginPath();c.moveTo(x-8,y-8);c.lineTo(x+8,y+8);c.moveTo(x+8,y-8);c.lineTo(x-8,y+8);c.stroke();}c.globalAlpha=1;}
  if(t>=2.8){if(e.success){c.globalAlpha=Math.min(1,(t-2.8)/.6);drawPet(c,options.assets(),e.target,w/2,h*.48,280,0,t,-1,reduced);c.globalAlpha=1;}else{c.fillStyle='#ad78d5';for(let i=0;i<9;i++){c.globalAlpha=Math.max(.08,1-(t-2.8)/1.5);c.beginPath();c.arc(w/2+Math.sin(i*2.3)*(30+45*(t-2.8)),h*.5+Math.cos(i*2.3)*45,20+i*2,0,Math.PI*2);c.fill();}c.globalAlpha=1;}}
  const done=t>=4;status.textContent=loading&&elapsed>2?'正在載入合成外觀…':done?(e.success?`合成成功！${e.name} · Lv.${e.level}，已加入你的寵物與水族箱。`:'合成失敗。兩隻材料已消失，沒有產生新寵物。'):t<2?'兩道生命正在交織…':'縫合之光正在凝聚…';
  document.getElementById('petFusionDone').hidden=!done;
  // No animation loop after completion; tick is driven by the existing game loop.
  if(done){scene=null;cancelAnimationFrame(frame);frame=0;}
 }
 return {paint,play,tick,reset};
}

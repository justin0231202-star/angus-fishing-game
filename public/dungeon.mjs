import {resourceLabel} from './gm.mjs';
import {DungeonSession} from './dungeon-session.mjs';
import {DUNGEON_PERIODS,dungeonPhase,bindDungeonStrike} from './dungeon-timing.mjs';
import {drawAvatar} from './wardrobe.mjs';
import {FrameClock,setChanged} from './performance.mjs';
export const BOSSES=[
 {name:'雷霆海龍',subtitle:'TEMPEST LEVIATHAN',color:'#63e4ff',period:DUNGEON_PERIODS[0],description:'雷鳴撕裂天空，巨龍自深海甦醒。'},
 {name:'深淵巨鯊',subtitle:'ABYSSAL PREDATOR',color:'#52aaff',period:DUNGEON_PERIODS[1],description:'利齒破浪，深淵之王正高速逼近。'},
 {name:'觸手海皇',subtitle:'KRAKEN EMPEROR',color:'#db9bff',period:DUNGEON_PERIODS[2],description:'漩渦之下，千條觸手封鎖你的航道。'},
 {name:'裝甲巨龜',subtitle:'ANCIENT COLOSSUS',color:'#84ffd2',period:DUNGEON_PERIODS[3],description:'你以為是島嶼，直到整片海床開始移動。'},
 {name:'三頭海蛇',subtitle:'TRINITY HYDRA',color:'#e77aff',period:DUNGEON_PERIODS[4],description:'三頭齊鳴，紫色風暴吞沒最後的光。'}
];
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function drawDungeon(ctx,{boss,image,time,age,run,now,aimAt,fx,fxAge,assets,equipment,reduced}){
 const w=1200,h=700,b=BOSSES[boss],motion=reduced?0:time;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#030b1c';ctx.fillRect(0,0,w,h);
 ctx.save();
 const impact=!reduced&&fxAge<.7&&fx?Math.sin(fxAge*60)*(1-fxAge/.7)*8:0;
 ctx.translate(impact,impact*.4);
 // Moving bands give the sea its own undulation; slow camera push adds scale.
 if(image){const zoom=1.07+Math.sin(motion*.3)*.025,iw=w*zoom,ih=iw*image.height/image.width,ox=(w-iw)/2,oy=(h-ih)/2;
 for(let y=0;y<h;y+=8){const sy=clamp((y-oy)/ih)*image.height,sh=Math.min(image.height-sy,8/ih*image.height);if(sh>0)ctx.drawImage(image,0,sy,image.width,sh,ox+(y>320?Math.sin(y*.035-motion*2)*3:0),y,iw,9);}}
 const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#030919df');shade.addColorStop(.25,'#03091900');shade.addColorStop(.7,'#03091933');shade.addColorStop(1,'#030919ef');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
 // Ocean spray, drifting embers, and rain retain a coherent palette per boss.
 ctx.save();ctx.globalCompositeOperation='screen';
 for(let i=0;i<(reduced?12:90);i++){const x=((i*139.7-motion*100)%w+w)%w,y=((i*87+motion*260)%h+h)%h;ctx.strokeStyle=i%3?'#bceeff38':b.color+'88';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-8,y+22);ctx.stroke();}
 for(let i=0;i<30;i++){const x=(i*127+motion*35)%w,y=380+Math.sin(i*3+motion*1.4)*60;ctx.fillStyle=b.color+'80';ctx.beginPath();ctx.arc(x,y,1+i%3,0,Math.PI*2);ctx.fill();}
 const burst=fx&&fxAge<2.5,centerX=fx==='shock'?200:730,centerY=fx==='shock'?530:330;
 if(burst){const p=fxAge/2.5;ctx.globalAlpha=1-p;ctx.shadowColor=fx==='shock'?'#fff7a3':b.color;ctx.shadowBlur=20;
 for(let ring=0;ring<4;ring++){ctx.strokeStyle=fx==='shock'?'#ffffb9':b.color;ctx.lineWidth=4-ring*.7;ctx.beginPath();ctx.ellipse(centerX,centerY,30+p*(350+ring*60),15+p*(120+ring*30),-.15,0,Math.PI*2);ctx.stroke();}
 for(let i=0;i<65;i++){const angle=i*2.399,r=40+fxAge*(70+i%13*16),x=centerX+Math.cos(angle)*r,y=centerY+Math.sin(angle)*r*.65+fxAge*fxAge*35;ctx.fillStyle=i%3?'#fff6d5':b.color;ctx.beginPath();ctx.arc(x,y,2+i%4,0,Math.PI*2);ctx.fill();}
 if(fx==='shock'){ctx.strokeStyle='#eafaff';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(670,-20);ctx.lineTo(510,170);ctx.lineTo(560,175);ctx.lineTo(330,350);ctx.lineTo(390,340);ctx.lineTo(200,530);ctx.stroke();}
 else if(fx==='hit'||fx==='win'){ctx.strokeStyle='#f3ffff';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(190,490);ctx.quadraticCurveTo(450,70,850,370);ctx.stroke();}
 }
 ctx.restore();
 // Player's equipped avatar is part of the battle, including the shock skeleton.
 const bob=Math.sin(motion*3)*7;
 ctx.save();ctx.translate(190,560+bob);ctx.rotate(reduced?0:Math.sin(motion*2)*.04);
 ctx.fillStyle='#874c26';ctx.strokeStyle='#ffe8a4';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-110,0);ctx.lineTo(110,0);ctx.lineTo(75,40);ctx.lineTo(-70,40);ctx.closePath();ctx.fill();ctx.stroke();
 if(assets)drawAvatar(ctx,assets,equipment||{},0,40,180);
 if(fx==='shock'&&fxAge<2.5){ctx.fillStyle='#eaffff';ctx.shadowColor='#63ddff';ctx.shadowBlur=25;ctx.beginPath();ctx.arc(0,-98,22,0,Math.PI*2);ctx.fill();ctx.fillStyle='#142144';for(const x of [-8,8]){ctx.beginPath();ctx.arc(x,-100,5,0,Math.PI*2);ctx.fill();}ctx.strokeStyle='#eaffff';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(0,-72);ctx.lineTo(0,-20);ctx.moveTo(-27,-55);ctx.lineTo(27,-55);ctx.moveTo(0,-20);ctx.lineTo(-20,0);ctx.moveTo(0,-20);ctx.lineTo(20,0);ctx.stroke();for(let y=-62;y<-27;y+=10){ctx.beginPath();ctx.moveTo(-13,y);ctx.lineTo(13,y);ctx.stroke();}}
 ctx.restore();ctx.restore();
 ctx.fillStyle='#030b1cf0';ctx.fillRect(0,0,w,110);ctx.textAlign='left';ctx.fillStyle=b.color;ctx.font='600 14px sans-serif';ctx.fillText(b.subtitle,38,37);ctx.fillStyle='#fff';ctx.font='bold 30px sans-serif';ctx.fillText(b.name,38,76);
 ctx.fillStyle='#ffffff33';ctx.fillRect(38,94,1124,8);ctx.fillStyle=b.color;ctx.fillRect(38,94,1124*(1-(run?.progress||0)/8),8);
 ctx.font='18px sans-serif';ctx.fillStyle='#eaf4ff';ctx.fillText('船體 '+ '♥'.repeat(Math.max(0,run?.hull??3))+'   收線 '+(run?.progress||0)+'/8',38,135);ctx.textAlign='right';ctx.fillText(Math.max(0,Math.ceil(((run?.expires||now)-now)/1000))+' 秒',1160,135);
 if(run?.status==='active'){
 const aim=aimAt??now,waiting=aim<run.beat,phase=dungeonPhase(boss,run.beat,aim);
 ctx.fillStyle='#051122e8';ctx.fillRect(340,566,600,92);ctx.strokeStyle=b.color+'55';ctx.strokeRect(340,566,600,92);
 ctx.fillStyle='#c6d7e6';ctx.font='17px sans-serif';ctx.textAlign='center';ctx.fillText(aimAt!==undefined?'已收線 · 等待確認結果':waiting?'等待海怪露出破綻…':'指針進入綠區時，按「收線攻擊」或空白鍵',640,591);
 ctx.fillStyle='#ffffff25';ctx.fillRect(370,611,540,17);ctx.fillStyle='#5bffc1';ctx.fillRect(370+540*.35,611,540*.3,17);
 ctx.fillStyle='#fff';ctx.shadowColor='#fff';ctx.shadowBlur=12;ctx.fillRect(370+540*phase-3,605,6,29);ctx.shadowBlur=0;
 }
 // Portal vignette opens onto the giant; reduced-motion uses a steady reveal.
 if(age<4.5){const p=clamp(age/4.5);ctx.fillStyle=`rgba(1,5,16,${(1-p)*.85})`;ctx.fillRect(0,0,w,h);ctx.save();ctx.globalAlpha=Math.sin(p*Math.PI);ctx.strokeStyle=b.color;ctx.shadowColor=b.color;ctx.shadowBlur=30;ctx.lineWidth=5;ctx.beginPath();ctx.ellipse(600,350,100+p*600,100+p*300,0,0,Math.PI*2);ctx.stroke();ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='bold 52px sans-serif';ctx.fillText(b.name,600,335);ctx.font='18px sans-serif';ctx.fillText('深 淵 遠 征  /  ABYSS EXPEDITION',600,378);ctx.restore();}
 if(run?.status==='won'||run?.status==='lost'){ctx.fillStyle='#030919b0';ctx.fillRect(0,180,w,320);ctx.textAlign='center';ctx.fillStyle=run.status==='won'?'#ffe0a0':'#d8e8ff';ctx.shadowColor=b.color;ctx.shadowBlur=25;ctx.font='bold 60px sans-serif';ctx.fillText(run.status==='won'?'征服深淵':'挑戰結束',600,310);ctx.shadowBlur=0;ctx.font='bold 27px sans-serif';ctx.fillText(run.status==='won'?'+200,000 Token':'海怪仍潛伏在深處…',600,370);ctx.font='18px sans-serif';ctx.fillText(run.status==='won'?'已解鎖海怪圖鑑':'入場費不退還，可以回海灣重新整備。',600,415);}
}
export function initDungeon(cloud,{enabled,pause,assets,equipment,notice,sound,onEnter}){
 const dialog=document.createElement('dialog');dialog.id='dungeonDialog';dialog.className='dungeon-dialog';dialog.setAttribute('aria-label','五大海怪副本 · 深淵遠征');
 dialog.innerHTML='<div class="dungeon-header"><div><small>ABYSS EXPEDITION</small><h2>深淵遠征</h2></div><button class="dungeon-close">返回海灣</button></div><div class="dungeon-select"><p>選擇海怪，每次挑戰花費 <b>100,000 Token</b>。90 秒內完成 8 次收線，船可承受 3 次失誤。完成收線後有 20% 機率捕獲；成功獎勵 200,000 Token 與自選龍珠一顆；離開或逾時不退入場費。</p><div class="boss-grid"></div><p class="dungeon-balance"></p></div><div class="dungeon-stage" hidden><canvas tabindex="0" width="1200" height="700" aria-label="海怪副本戰鬥與收線指針"></canvas><div class="dungeon-controls"><button class="dungeon-strike">收線攻擊 · SPACE</button><button class="dungeon-storm">ϟ 召喚雷雲</button></div></div><div class="dungeon-reward" hidden><h3>捕獲獎勵 · 自選一顆龍珠</h3><p>選擇想要的一星至七星龍珠；已持有的星數不重複增加。</p><div class="dungeon-stars"></div></div><button class="dungeon-again" hidden>選擇下一隻海怪</button><div class="dungeon-status-tools"><button class="dungeon-sync">同步戰況</button></div><p class="dungeon-message" role="status" aria-live="polite"></p>';
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),images=[];
 let time=0,fx='',fxTime=-100,selected=0,refreshAt=0,raf=0,lastAimAt;
 const clock=new FrameClock();document.addEventListener('visibilitychange',()=>{clock.reset();lastAimAt=undefined;});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,key=()=>`angus-dungeon-pending:${cloud.player?.id}`;
 const session=new DungeonSession(cloud,{
  readPending(){try{return JSON.parse(localStorage.getItem(key())||'null');}catch{return null;}},
  writePending(value){try{if(value)localStorage.setItem(key(),JSON.stringify(value));else localStorage.removeItem(key());}catch{}},
  changed(){renderState();renderButtons();renderReward();}
 });
 function renderState(){const run=session.run;if(run)selected=run.boss;$('.dungeon-select').hidden=!!run;$('.dungeon-stage').hidden=!run;}
 function renderReward(){
  const {run,busy,pending}=session,won=run?.status==='won';$('.dungeon-reward').hidden=!won||run.choice>=0;
  $('.dungeon-again').hidden=!run||run.status==='active'||(won&&run.choice<0);$('.dungeon-again').disabled=busy||!!pending;
  $('.dungeon-stars').replaceChildren();
  if(won&&run.choice<0)for(let star=0;star<7;star++){const b=document.createElement('button');b.textContent=(star+1)+'★';b.disabled=busy||!!pending;b.setAttribute('aria-label','選擇 '+(star+1)+' 星龍珠');b.onclick=()=>send('claim',star);$('.dungeon-stars').append(b);}
 }
 function renderButtons(){
  const {run,busy,pending}=session,active=run?.status==='active',canAct=session.canAct();
  setChanged($('.dungeon-strike'),'disabled',!canAct);
  setChanged($('.dungeon-strike'),'textContent',pending?.action==='strike'?(busy?'收線判定中…':'收線結果待確認'):'收線攻擊 · SPACE');
  setChanged($('.dungeon-storm'),'disabled',!canAct||Math.floor((cloud.player?.earned||0)/1000)-(cloud.player?.stormUses||0)<1);
  setChanged($('.dungeon-sync'),'disabled',busy);setChanged($('.dungeon-sync'),'textContent',pending?'重試上次操作':'同步戰況');
  setChanged($('.dungeon-close'),'disabled',busy);setChanged($('.dungeon-close'),'textContent',active&&!pending?'離開副本（不退費）':'返回海灣');
  for(const b of dialog.querySelectorAll('[data-boss]'))setChanged(b,'disabled',busy||!!pending||session.needsSync||(cloud.player?.score||0)<100000);
  setChanged($('.dungeon-balance'),'textContent',`目前持有 ${resourceLabel(cloud.player,'score')} Token`+(pending?' · 請按下方「重試上次操作」確認結果。':''));
 }
 function present(result){
  if(!result)return;const {data,action}=result,run=session.run;
  if(action==='enter'&&run?.status==='active'){lastAimAt=undefined;onEnter();canvas.focus();sound('thunder');}
  if(data.outcome){fx=data.outcome;fxTime=time;sound(['shock'].includes(data.outcome)?'thunder':['hit','win'].includes(data.outcome)?'land':'escape');}
  const messages={hit:'命中破綻！繼續收線。',miss:'海怪反擊，船體 −1！',shock:'雷擊失控！你被電到了，−5,000 Token！',win:'成功捕獲！200,000 Token 已入帳。',leave:'已離開副本。',escaped:'海怪掙脫了！這次未能捕獲。',claimed:'自選龍珠已放入收藏！'};
  $('.dungeon-message').textContent=messages[data.outcome]||(run?.status==='lost'?'這次挑戰已結束，可以選擇下一隻海怪。':run?.status==='won'?(run.choice<0?'捕獲成功！選擇一顆龍珠領取獎勵。':'獎勵已領取。'):run?'等指針進入綠區，再按下收線。':'選擇想挑戰的海怪。');
 }
 async function send(action,value){
  if(session.busy)return;
  $('.dungeon-message').textContent=action==='strike'?'已收線，正在確認命中…':'正在同步…';
  try{present(await session.send(action,value));}
  catch(error){$('.dungeon-message').textContent=error.message+(session.pending?' 按「重試上次操作」確認，不會重複扣款。':session.needsSync?' 請按「同步戰況」。':' 戰況已同步。');}
 }
 async function sync(){
  if(session.busy)return;
  $('.dungeon-message').textContent=session.pending?'正在確認上次操作…':'正在同步戰況…';
  try{present(await session.sync());}catch(error){$('.dungeon-message').textContent=error.message+(session.pending?' 可按「重試上次操作」，不會重複扣款。':' 請稍後同步戰況。');}
 }
 BOSSES.forEach((b,i)=>{
  const button=document.createElement('button');button.dataset.boss=i;button.style.setProperty('--boss',b.color);
  button.innerHTML=`<img src="/assets/bosses/${i}.webp" alt="${b.name}" loading="lazy"><div><small>0${i+1} / ${b.subtitle}</small><h3>${b.name}</h3><p>${b.description}</p><strong>花費 100,000 Token 進入 →</strong></div>`;
  button.onclick=()=>send('enter',i);$('.boss-grid').append(button);const img=new Image();img.onload=()=>images[i]=img;img.src=`/assets/bosses/${i}.webp`;
 });
 async function close(){
  if(session.busy)return;
  if(session.pending){if(!confirm('上次操作尚待確認，返回海灣會保留紀錄；若已入場，副本時間仍會繼續。要返回嗎？'))return;}
  else if(session.run?.status==='active'){
   if(!confirm('要離開這次副本嗎？入場費不會退還。'))return;
   await send('leave');if(session.run?.status==='active'||session.pending||session.needsSync)return;
  }
  cancelAnimationFrame(raf);raf=0;clock.reset();dialog.close();pause();
 }
 $('.dungeon-again').onclick=()=>{session.run=null;lastAimAt=undefined;fx='';$('.dungeon-message').textContent='';renderState();renderReward();renderButtons();};
 $('.dungeon-close').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();void close();});
 bindDungeonStrike($('.dungeon-strike'),dialog,()=>send('strike',lastAimAt));
 $('.dungeon-storm').onclick=()=>send('storm');$('.dungeon-sync').onclick=sync;
 const button=document.getElementById('dungeonButton'),entryStatus=document.getElementById('dungeonEntryStatus');
 button.onclick=async()=>{
  if(!enabled())return;
  session.restore();lastAimAt=undefined;fx='';renderState();renderReward();renderButtons();dialog.showModal();clock.reset();
  if(!raf)raf=requestAnimationFrame(frame);pause();await sync();
 };
 function frame(t){
  raf=0;if(!dialog.open)return;
  const step=clock.step(t,document.hidden);
  if(step){
   time+=step.dt;if(step.ui)renderButtons();
   const run=session.run,now=session.clock.now();
   if(run){
    const aimAt=session.pending?.action==='strike'?session.pending.pressedAt:undefined;
    if(aimAt===undefined)lastAimAt=now;
    drawDungeon(ctx,{boss:selected,image:images[selected],time,age:Math.max(0,(now-run.started)/1000),run,now,aimAt,fx,fxAge:time-fxTime,assets:assets(),equipment:equipment(),reduced});
    if(run.status==='active'&&now>=run.expires&&Date.now()>refreshAt){refreshAt=Date.now()+5000;void sync();}
   }
  }
  raf=requestAnimationFrame(frame);
 }
 return {tick(){
  setChanged(button,'disabled',!enabled());const balance=cloud.player?.score||0;
  const status=!cloud.player?'加入海灣後即可查看':balance>=100000?`持有 ${resourceLabel(cloud.player,'score')} Token · 可以挑戰`:`還差 ${(100000-balance).toLocaleString()} Token · 可先查看海怪`;
  if(entryStatus.textContent!==status)entryStatus.textContent=status;
 },images};
}

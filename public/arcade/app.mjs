import {ArcadeClient} from './client.mjs';
import {GAMES,SYMBOLS,FISH,WHEEL,TILE_MULTIPLIERS,diceMultiplier} from './core.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=n=>new Intl.NumberFormat('zh-TW').format(n);
const svg=(body,view='0 0 100 100')=>`<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const stroke='stroke-linecap="round" stroke-linejoin="round"';
function icon(name){
  const names=['fish','shell','chest','bolt','ball','turtle','skull','puffer','swordfish','ray'];
  return `<img class="symbol-art art-${name}" src="assets/symbols/${names.includes(name)?name:'ball'}.webp" alt="" draggable="false" width="256" height="256">`;
}
const lineIcon=name=>svg(name==='sound'?`<path d="M18 38h19l23-19v62L37 62H18Z" fill="none" stroke="currentColor" stroke-width="7" ${stroke}/><path d="M72 32q20 18 0 36" fill="none" stroke="currentColor" stroke-width="7" ${stroke}/>`:name==='muted'?`<path d="M18 38h19l23-19v62L37 62H18Z" fill="none" stroke="currentColor" stroke-width="7" ${stroke}/><path d="m74 39 17 23m0-23L74 62" stroke="currentColor" stroke-width="7" ${stroke}/>`:`<path d="M50 14v12m0 48v12M14 50h12m48 0h12M24 24l9 9m34 34 9 9M24 76l9-9m34-34 9-9" stroke="currentColor" stroke-width="10" ${stroke}/><circle cx="50" cy="50" r="25" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="50" cy="50" r="8" fill="currentColor"/>`);

let storage;try{storage=window.localStorage;}catch{storage=null;}
const engine=new ArcadeClient();
let reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
try{reduced=JSON.parse(storage?.getItem('angus-arcade-motion')||String(reduced));}catch{}
document.body.classList.toggle('reduced-motion',reduced);
let soundOn=false,audioCtx,toastTimer;
let game=GAMES.find(g=>g.id===location.hash.slice(1))||GAMES[0],busy=false,fishChoice=2,diceChoice='large',exactChoice=12,wheelAngle=0;
let activeTimers=new Set();
function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').classList.add('show');toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4200);}
function tone(type='click'){
  if(!soundOn)return;
  try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();const notes=type==='win'?[523,659,784,1047]:type==='loss'?[220,165]:type==='flip'?[440,660]:[460];notes.forEach((f,i)=>{const osc=audioCtx.createOscillator(),gain=audioCtx.createGain(),t=audioCtx.currentTime+i*.09;osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.065,t+.01);gain.gain.exponentialRampToValueAtTime(.001,t+.22);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(t);osc.stop(t+.25);});}catch{}
}
function later(fn,ms){const id=setTimeout(()=>{activeTimers.delete(id);fn();},ms);activeTimers.add(id);return id;}
const sleep=ms=>new Promise(resolve=>later(resolve,reduced?30:ms));
function showModal(content){$('#modal-content').innerHTML=content;if(!$('#modal').open)$('#modal').showModal();}
$('#modal').addEventListener('click',event=>{if(event.target===$('#modal')){const r=$('#modal').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('#modal').close();}});

function orb(star,missing=false,count=0){return `<span class="orb${missing?' missing':''}" aria-label="${star} 星龍珠${count?'，'+count+' 顆':''}" title="${star} 星龍珠${count?' × '+count:'・尚未取得'}">${star>4?'★'.repeat(Math.ceil(star/2))+'<br>'+'★'.repeat(Math.floor(star/2)):'★'.repeat(star)}${count>1?`<em>${count}</em>`:''}</span>`;}
function renderWallet(){
  const state=engine.presenting||engine.state;
  $('#balance').textContent=state.isGm?'∞':fmt(state.balance);
  $('#collection').innerHTML=Array.from({length:7},(_,i)=>{const n=state.balls.filter(x=>x===i+1).length;return orb(i+1,!n,n);}).join('');
  $('#ball-count').textContent=`${state.balls.length} 顆`;
  $('#claim-ball').hidden=!state.unclaimed;
  $('#history').innerHTML=state.history.length?state.history.slice(0,3).map(r=>`<div class="history-row"><span class="history-dot ${r.net>0?'good':''}"></span><span>${GAMES.find(g=>g.id===r.game)?.name||'挑戰'}</span><small>投入 ${fmt(r.bet)}</small><strong class="${r.net<0?'loss':''}">${r.net>0?'+':''}${fmt(r.net)}</strong></div>`).join(''):'<div class="empty-history"><span>≈</span>第一場冒險，等你出發。</div>';
}
function renderNav(){
  $('#game-nav').innerHTML=GAMES.map((g,i)=>`<button class="nav-game ${g.id===game.id?'active':''}" data-game="${g.id}" style="--accent:${g.color}" aria-pressed="${g.id===game.id}"><img src="/assets/bosses/${g.asset}.webp" alt=""><span><b>${g.boss}</b><small>${g.name}</small></span>${g.id===game.id?'<span class="nav-arrow">›</span>':''}</button>`).join('');
  $$('.nav-game').forEach(b=>b.addEventListener('click',()=>switchGame(b.dataset.game)));
}
function switchGame(id){
  if(busy||engine.state.pending){toast('先完成這一局，就可以切換海怪。');return;}
  const next=GAMES.find(g=>g.id===id);if(!next)return;cancelAnimationFrame(fxFrame);$('#fx-canvas').getContext('2d').clearRect(0,0,$('#fx-canvas').width,$('#fx-canvas').height);
  game=next;history.replaceState(null,'','#'+id);tone();renderGame();
}
function setStatus(s){$('#stage-status').textContent=s;}
function clearResult(){const banner=$('#result-banner');banner.className='result-banner';banner.replaceChildren();banner.removeAttribute('title');}
const hints={slots:'兩個相同 ×1 · 三個相同 ×3～15',race:'選中冠軍 ×3.6 · 冠軍另有 5% 機率送龍珠',wheel:'十二個獎勵區域 · 指針停在哪格就領哪份獎勵',tiles:'九格裡有四個陷阱 · 找到寶藏後可隨時領獎',dice:'猜大小 ×1.8 · 猜指定點數最高 ×100'};
function renderGame(){
  document.documentElement.style.setProperty('--accent',game.color);
  $('#game-eyebrow').textContent=`${String(GAMES.indexOf(game)+1).padStart(2,'0')} / ${game.en}`;
  $('#game-title').textContent=game.name;$('#game-desc').textContent=game.desc;
  $('#boss-backdrop').src=game.id==='slots'?'assets/dragon-palace.webp':`/assets/bosses/${game.asset}.webp`;$('#boss-name').textContent=game.boss;$('#boss-number').textContent=`BOSS ${String(GAMES.indexOf(game)+1).padStart(2,'0')}`;
  $('#stage').dataset.game=game.id;$('#game-hint').textContent=hints[game.id];clearResult();$('#stage').classList.remove('celebrate');
  $('#game-area').className='game-area'+(game.id==='race'?' race-area':'');
  setStatus('選擇投入 · 開啟海怪挑戰');$('#round-win').textContent='0';
  renderNav();
  if(game.id==='slots')renderSlots();if(game.id==='race')renderRace();if(game.id==='wheel')renderWheel();if(game.id==='tiles')renderTiles();if(game.id==='dice')renderDice();
  updateControls();
}
function updateControls(){
  const pending=engine.state.pending,locked=busy||!!pending||engine.needsSync||!engine.state.unlocked;
  parent.postMessage({channel:'angus-arcade',type:'busy',value:busy},location.origin);
  $('#sync-game').disabled=busy;$('#exit-game').disabled=busy;
  $('#access-note').textContent=engine.needsSync?'正在確認進度；連線中斷可按同步／重試。':engine.state.unlocked?'已解鎖 · 每局投入 100～100,000 Token':'累積獲得 100,000 Token 後永久解鎖。';
  if(!engine.needsSync&&!engine.state.unlocked)setStatus('累積 100,000 Token 後永久解鎖');
  $('#bet-input').disabled=locked;$$('[data-bet]').forEach(b=>{b.disabled=locked;b.classList.toggle('selected',Number(b.dataset.bet)===Number($('#bet-input').value));});
  $('#focus-mode').disabled=busy;
  $('#play').disabled=locked;$('#play-label').textContent=pending?.game==='tiles'?'請選擇一片龜甲':busy?'挑戰進行中…':game.action;
  $('#play').hidden=!!(pending?.game==='tiles'&&pending.outcome.revealed.length);
  $('#cashout').hidden=!(pending?.game==='tiles'&&pending.outcome.revealed.length);
  $('#cashout').disabled=busy;
  if(pending?.game==='tiles')$('#cashout').textContent=`領取 ${fmt(Math.floor(pending.bet*pending.outcome.multiplier))} Token`;
  $('#claim-ball').disabled=busy||engine.needsSync;
  $$('.fish-option,.dice-choice,#exact-total').forEach(b=>b.disabled=locked);
  $$('.nav-game').forEach(b=>b.setAttribute('aria-disabled',String(locked)));
  $('#stage').classList.toggle('is-playing',busy);
  if($('#top-prize'))$('#top-prize').textContent=fmt((Number($('#bet-input').value)||0)*15);
  renderWallet();
}
function reelWindow(final,i=0){return [(final+2+i)%5,final,(final+4-i+5)%5];}
function reelCells(values){return values.map(s=>`<div class="reel-cell">${icon(SYMBOLS[s].id)}</div>`).join('');}
function renderSlots(){
  $('#game-area').innerHTML=`<div class="slot-machine">
    <div class="machine-crown"><span>✦</span><div><small>TEMPEST TREASURES</small><b>雷霆秘寶</b></div><span>✦</span></div>
    <div class="prize-strip"><div><small>金魚三連線</small><b>×3</b></div><div class="grand-prize"><small>龍珠三連線 · 最高領回</small><b id="top-prize">${fmt(Number($('#bet-input').value)*15)}</b></div><div><small>雷電三連線</small><b>×10</b></div></div>
    <div class="reel-frame"><i class="frame-gem left"></i><i class="frame-gem right"></i><div class="slot-reels">${[0,3,4].map((s,i)=>`<div class="slot-reel"><div class="reel-strip" id="reel-${i}">${reelCells(reelWindow(s,i))}</div></div>`).join('')}<div class="slot-line"></div></div></div>
    <div class="slot-payline"><span>◆</span> 中間金線為得獎線 <span>◆</span></div>
  </div>`;
}
async function animateSlots(round){
  $('.slot-machine').classList.remove('winner');
  const promises=round.outcome.symbols.map((final,i)=>new Promise(resolve=>{
    const strip=$(`#reel-${i}`),count=reduced?2:18+i*5;
    const end=reelWindow(final,i),sequence=Array.from({length:count},()=>Math.floor(Math.random()*SYMBOLS.length));sequence.push(...end);
    strip.style.transition='none';strip.style.willChange='transform';strip.style.transform='translateY(0)';strip.innerHTML=reelCells(sequence);
    const h=strip.firstElementChild.getBoundingClientRect().height;void strip.offsetHeight;
    const duration=reduced?40:1700+i*470;
    strip.style.transition=`transform ${duration}ms cubic-bezier(.12,.62,.16,1)`;strip.style.transform=`translateY(${-count*h}px)`;
    later(()=>{tone('flip');strip.style.transition='none';strip.style.willChange='auto';strip.innerHTML=reelCells(end);strip.style.transform='none';strip.parentElement.classList.add('reel-stopped');later(()=>strip.parentElement.classList.remove('reel-stopped'),500);resolve();},duration+30);
  }));
  await Promise.all(promises);
  if(round.outcome.multiplier>1)$('.slot-machine').classList.add('winner');
}
function renderRace(){
  $('#game-area').innerHTML=`<div class="race-track"><div class="track-heading"><span>DEEP SEA GRAND PRIX</span><b>選中冠軍 ×3.6</b></div>${FISH.map((f,i)=>`<div class="race-lane ${fishChoice===i?'picked':''}" style="--fish:${f.color}"><span class="lane-number">${i+1}</span><div class="race-swimmer" id="racer-${i}">${icon(f.icon,f.color)}</div></div>`).join('')}<div class="finish-line"></div></div><div class="fish-options">${FISH.map((f,i)=>`<button class="fish-option ${fishChoice===i?'selected':''}" data-fish="${i}" style="--fish:${f.color}">${icon(f.icon,f.color)}<span>${f.name}</span></button>`).join('')}</div><div class="race-countdown" id="countdown"></div>`;
  $$('.fish-option').forEach(b=>b.onclick=()=>{if(busy)return;fishChoice=Number(b.dataset.fish);tone();renderRace();});
}
async function animateRace(round){
  $$('.race-lane').forEach(l=>l.classList.remove('champion'));
  $$('.race-swimmer').forEach(e=>e.style.transform='translateX(0)');
  for(const n of reduced?['GO']:['3','2','1','GO']){$('#countdown').textContent=n;tone();await sleep(n==='GO'?250:430);}
  $('#countdown').textContent='';
  const w=$('.finish-line').getBoundingClientRect().left-$('.race-swimmer').getBoundingClientRect().right+30;
  const positions=FISH.map((_,i)=>i===round.outcome.winner?1:.78+Math.random()*.14);
  const phases=FISH.map(()=>Math.random()*Math.PI*2);
  await new Promise(resolve=>{
    const start=performance.now(),duration=reduced?80:5500;
    function frame(now){const t=Math.min(1,(now-start)/duration);FISH.forEach((_,i)=>{const wobble=Math.sin(t*12+phases[i])*.075*Math.sin(t*Math.PI);const progress=Math.max(0,Math.min(1,t*positions[i]+wobble));$(`#racer-${i}`).style.transform=`translate(${(progress*w).toFixed(1)}px,${Math.sin(t*45+i)*2}px)`;});if(t<1)requestAnimationFrame(frame);else resolve();}requestAnimationFrame(frame);
  });
  $$('.race-lane')[round.outcome.winner].classList.add('champion');
  setStatus(`${FISH[round.outcome.winner].name}率先衝線！`);
}
function wheelSvg(){
  const r=151,c=170,step=360/WHEEL.length,rad=d=>d*Math.PI/180;
  let body=`<defs><radialGradient id="wheel-blue"><stop stop-color="#294a62"/><stop offset=".55" stop-color="#0e263c"/><stop offset="1" stop-color="#1b3d50"/></radialGradient><radialGradient id="wheel-teal"><stop stop-color="#4ea5aa"/><stop offset=".6" stop-color="#1b5765"/><stop offset="1" stop-color="#347985"/></radialGradient><radialGradient id="wheel-purple"><stop stop-color="#bc83d3"/><stop offset=".6" stop-color="#503060"/><stop offset="1" stop-color="#8953a0"/></radialGradient><radialGradient id="wheel-gold"><stop stop-color="#fff0a4"/><stop offset=".5" stop-color="#a96d27"/><stop offset="1" stop-color="#f3bc4c"/></radialGradient><linearGradient id="wheel-metal" x2="1" y2="1"><stop stop-color="#fff0bb"/><stop offset=".3" stop-color="#a47132"/><stop offset=".65" stop-color="#ffebae"/><stop offset="1" stop-color="#b18a3d"/></linearGradient></defs><circle cx="170" cy="170" r="164" fill="#2c1941" stroke="url(#wheel-metal)" stroke-width="8"/>`;
  WHEEL.forEach((v,i)=>{const a=-90-step/2+i*step,b=a+step,mid=(a+b)/2;const x1=c+r*Math.cos(rad(a)),y1=c+r*Math.sin(rad(a)),x2=c+r*Math.cos(rad(b)),y2=c+r*Math.sin(rad(b));const color=v==='ball'?'url(#wheel-gold)':v===0?'url(#wheel-blue)':v>=2?'url(#wheel-purple)':'url(#wheel-teal)';body+=`<path d="M170 170L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z" fill="${color}" stroke="#d8bb70aa" stroke-width="1.4"/>`;const x=c+119*Math.cos(rad(mid)),y=c+119*Math.sin(rad(mid));body+=`<text x="${x}" y="${y}" fill="${v==='ball'?'#ffe394':v===0?'#8ba7b6':'#fff1c6'}" text-anchor="middle" dominant-baseline="central" font-size="${v==='ball'?20:19}" font-family="Georgia,serif" transform="rotate(${i*step} ${x} ${y})">${v==='ball'?'★':v+'×'}</text>`;});
  for(let i=0;i<24;i++){const a=i*Math.PI/12;body+=`<circle cx="${170+159*Math.cos(a)}" cy="${170+159*Math.sin(a)}" r="2.4" fill="${i%2?'#a98d53':'#ffe2a0'}"/>`;}
  body+=`<circle cx="170" cy="170" r="151" fill="none" stroke="#ffe8ac" stroke-width="1.7"/><circle cx="170" cy="170" r="88" fill="none" stroke="#ddbd7355" stroke-width="1"/>`;
  return svg(body,'0 0 340 340');
}
function renderWheel(){
  wheelAngle=0;
  $('#game-area').innerHTML=`<div class="wheel-wrap"><div class="wheel-pointer">${svg('<path d="M50 95 10 12h80Z" fill="#f9d38b" stroke="#fff1c5" stroke-width="4"/><path d="m50 68-21-45h42Z" fill="#8d6331"/>')}</div><div class="wheel" id="wheel">${wheelSvg()}</div><div class="wheel-hub">${icon("ball")}<small>命運之眼</small></div><div class="wheel-base"><span>✦</span> KRAKEN’S FORTUNE <span>✦</span></div></div>`;
}
async function animateWheel(round){
  const wheel=$('#wheel'),step=360/WHEEL.length;
  const correction=((360-wheelAngle%360)-round.outcome.index*step+360)%360;
  wheelAngle+=360*5+correction;
  wheel.style.transition=`transform ${reduced?50:4500}ms cubic-bezier(.12,.63,.14,1)`;wheel.style.transform=`rotate(${wheelAngle}deg)`;
  if(!reduced){for(let i=0;i<20;i++)later(()=>tone(),150+i*80+i*i*5);}
  await sleep(4560);
}
function renderTiles(finished=null){
  const pending=engine.state.pending?.game==='tiles'?engine.state.pending:null,o=pending?.outcome||finished?.outcome,bet=pending?.bet||finished?.bet||Number($('#bet-input').value);
  const revealed=o?.revealed||[],safe=revealed.filter(i=>!o?.traps.includes(i)).length;
  const amount=o?Math.floor(bet*o.multiplier):0;
  $('#game-area').innerHTML=`<div class="tile-game"><div class="game-plaque"><small>ANCIENT TREASURES</small><b>秘境尋寶</b></div><div class="tile-status"><span>${o?`已找到 ${safe} 份寶藏`:'五份寶藏・四個陷阱'}</span><strong>${fmt(amount)} <small>Token</small></strong></div><div class="tile-grid">${Array.from({length:9},(_,i)=>{const open=revealed.includes(i),trap=o?.traps.includes(i);return `<button class="tile ${!o?'unstarted':''} ${open?(trap?'trap':'safe'):''}" data-tile="${i}" ${!pending||open?'disabled':''} aria-label="第 ${i+1} 片龜甲${open?(trap?'，陷阱':'，寶藏'):''}">${icon(open?(trap?'skull':i%2?'chest':'shell'):'turtle')}<span class="tile-num">${open?(trap?'陷阱':'寶藏'):'0'+(i+1)}</span></button>`;}).join('')}</div><div class="tile-summary">${safe>0&&safe<7&&pending?`下一格安全 → ×${TILE_MULTIPLIERS[safe+1]}`:pending?'點一片龜甲，開始尋寶':'找到寶藏就能選擇領取獎勵'}</div></div>`;
  $$('[data-tile]').forEach(b=>b.onclick=()=>revealTile(Number(b.dataset.tile)));
  if(pending)setStatus(`尋寶中・本局投入 ${fmt(bet)} Token`);
}
async function revealTile(index){
  if(busy||engine.needsSync)return;busy=true;updateControls();$$('[data-tile]').forEach(b=>b.disabled=true);
  try{const outcome=await engine.reveal(index);busy=false;if(outcome.result){renderTiles(outcome.result);showResult(outcome.result);}else{tone('flip');renderTiles();burst('small');}}
  catch(e){toast(e.message);setStatus('請按同步／重試確認結果');}
  finally{busy=false;updateControls();}
}
const pipPositions={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
function dieHTML(n){return Array.from({length:9},(_,i)=>`<span class="${pipPositions[n].includes(i)?'pip':''}"></span>`).join('');}
function renderDice(){
  $('#game-area').innerHTML=`<div class="dice-game"><div class="game-plaque"><small>TRINITY’S PROPHECY</small><b>海蛇的預言</b></div><div class="dice-table">${[2,4,6].map((n,i)=>`<div class="die-platform"><div class="die hidden-die" id="die-${i}">${dieHTML(n)}</div><div class="dice-cup" id="cup-${i}"><img class="cup-art" src="assets/serpent-cup.webp" alt="" draggable="false"></div></div>`).join('')}</div><div class="dice-total" id="dice-total">你的預言，會是什麼？</div><div class="dice-options"><button class="dice-choice ${diceChoice==='small'?'selected':''}" data-dice="small">小<small>3–10 點 · ×1.8</small></button><button class="dice-choice ${diceChoice==='large'?'selected':''}" data-dice="large">大<small>11–18 點 · ×1.8</small></button><button class="dice-choice ${diceChoice==='exact'?'selected':''}" data-dice="exact">猜點數<small>指定總和</small></button></div><div class="dice-exact" ${diceChoice==='exact'?'':'hidden'}><label for="exact-total">預言</label><select id="exact-total">${Array.from({length:16},(_,i)=>`<option value="${i+3}" ${i+3===exactChoice?'selected':''}>${i+3} 點</option>`).join('')}</select><span>猜中 <b id="exact-mult">×${diceMultiplier('exact',exactChoice)}</b></span></div></div>`;
  $$('[data-dice]').forEach(b=>b.onclick=()=>{if(busy)return;diceChoice=b.dataset.dice;tone();renderDice();});
  $('#exact-total').onchange=()=>{exactChoice=Number($('#exact-total').value);$('#exact-mult').textContent=`×${diceMultiplier('exact',exactChoice)}`;};
}
async function animateDice(round){
  $$('.die').forEach(d=>d.classList.add('hidden-die'));
  $$('.dice-cup').forEach(c=>c.classList.remove('lifted'));$('.dice-table').classList.add('rolling');$('#dice-total').textContent='海蛇正在搖動骰盅…';
  await sleep(1300);$('.dice-table').classList.remove('rolling');
  for(let i=0;i<3;i++){$(`#die-${i}`).innerHTML=dieHTML(round.outcome.dice[i]);$(`#die-${i}`).classList.remove('hidden-die');$(`#cup-${i}`).classList.add('lifted');tone('flip');await sleep(400);}
  $('#dice-total').innerHTML=`總點數 <strong>${round.outcome.sum}</strong>`;
}

async function play(){
  if(busy||engine.state.pending||engine.needsSync)return;
  const bet=Number($('#bet-input').value);
  if(!Number.isSafeInteger(bet)||bet<100||bet>100000){toast('請輸入 100～100,000 的整數 Token。');return;}
  if(!engine.state.isGm&&bet>engine.state.balance){toast('Token 不足，請降低本局投入或回釣場累積。');return;}
  busy=true;setStatus('正在確認本局投入…');updateControls();
  let round;
  try{round=await engine.begin(game.id,Number($('#bet-input').value),{fish:fishChoice,choice:diceChoice,total:exactChoice});}
  catch(e){busy=false;toast(e.message);setStatus('請按同步／重試確認結果');updateControls();return;}
  clearResult();$('#stage').classList.remove('celebrate');$('#round-win').textContent='0';tone();
  if(game.id==='tiles'){busy=false;renderTiles();updateControls();return;}
  busy=true;setStatus('挑戰進行中');updateControls();
  try{
    if(game.id==='slots')await animateSlots(round);
    if(game.id==='race')await animateRace(round);
    if(game.id==='wheel')await animateWheel(round);
    if(game.id==='dice')await animateDice(round);
  }catch(e){console.error('Animation error',e);toast('動畫暫時中斷，本局仍會正常結算。');}
  const result=engine.settle();busy=false;if(result)showResult(result);else updateControls();
}
function showResult(result){
  engine.presenting=null;
  const win=result.net>0||result.outcome.dragon;
  const banner=$('#result-banner');banner.className=`result-banner show ${win?'win':''}`;
  banner.innerHTML=`<span class="win-kicker">${win?(result.outcome.multiplier>=10?'LEGENDARY WIN':'TREASURE FOUND'):'ROUND COMPLETE'}</span><span>${result.outcome.label}</span><strong>${result.net>0?'+':''}${fmt(result.net)}</strong>`;
  banner.title=`投入 ${fmt(result.bet)}，領回 ${fmt(result.payout)} Token，淨變動 ${fmt(result.net)} Token`;
  setStatus(result.outcome.dragon?'龍珠大獎！選一顆帶走':result.net>0?`領回 ${fmt(result.payout)} Token`:result.net===0?'本局投入已返還':'這一局結束，再試一次？');
  $('#round-win').textContent=fmt(result.payout);
  tone(win?'win':'loss');if(win){burst(result.outcome.dragon?'dragon':'win');$('#stage').classList.add('celebrate');}
  else if(result.outcome.multiplier===0)burst('loss');
  updateControls();
  if(result.outcome.dragon)later(showBallPicker,reduced?100:900);
}
function showSettledOutcome(result){
 const o=result.outcome;
 if(result.game==='slots')o.symbols.forEach((s,i)=>{$(`#reel-${i}`).innerHTML=reelCells(reelWindow(s,i));});
 if(result.game==='race'){$$('.race-lane')[o.winner].classList.add('champion');setStatus(`${FISH[o.winner].name}奪冠`);}
 if(result.game==='wheel'){$('#wheel').style.transform=`rotate(${-o.index*360/WHEEL.length}deg)`;wheelAngle=-o.index*360/WHEEL.length;}
 if(result.game==='tiles')renderTiles(result);
 if(result.game==='dice'){o.dice.forEach((n,i)=>{$(`#die-${i}`).innerHTML=dieHTML(n);$(`#die-${i}`).classList.remove('hidden-die');$(`#cup-${i}`).classList.add('lifted');});$('#dice-total').textContent=`總點數 ${o.sum}`;}
}

// Draw at most 110 particles; no continuous canvas loop between effects.
let fxFrame=0,particles=[],fxStart=0;
function burst(mode='win'){
  if(reduced)return;
  cancelAnimationFrame(fxFrame);fxStart=performance.now();
  const canvas=$('#fx-canvas'),rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  const cx=rect.width*(rect.width<600?.5:game.id==='race'?.5:.66),cy=rect.height*.49;
  const win=mode==='win'||mode==='dragon',count=win?110:mode==='small'?24:18;
  particles=Array.from({length:count},(_,i)=>{const a=Math.random()*Math.PI*2,v=mode==='small'?70+Math.random()*120:130+Math.random()*280;return{x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-150,size:win&&i<42?7+Math.random()*7:1+Math.random()*3,coin:win&&i<42,life:1.1+Math.random()*1.15,phase:Math.random()*6.3,color:mode==='loss'?'#82b7d1':i%3===0?'#fff4ce':i%3===1?'#eac26d':game.color};});
  if(win){$('#stage').classList.add('impact');later(()=>$('#stage').classList.remove('impact'),500);}
  const lightning=Array.from({length:4},(_,j)=>Array.from({length:10},(_,k)=>({x:cx+(k===9?0:(Math.random()-.5)*180)+j*18,y:k*cy/9})));
  function frame(now){const t=(now-fxStart)/1000;ctx.clearRect(0,0,rect.width,rect.height);
    if(t<1.05&&mode!=='loss'){
      const fade=1-t/1.05;
      const glow=ctx.createRadialGradient(cx,cy,8,cx,cy,150+t*160);glow.addColorStop(0,win?'#ffe6a685':'#94f3ec65');glow.addColorStop(1,'#ffe6a600');ctx.globalAlpha=fade;ctx.fillStyle=glow;ctx.fillRect(0,0,rect.width,rect.height);
      for(let ring=0;ring<3;ring++){const radius=25+t*(170+ring*65);ctx.beginPath();ctx.ellipse(cx,cy,radius,radius*.62,0,0,Math.PI*2);ctx.strokeStyle=ring%2?'#ffdf86':game.color;ctx.globalAlpha=fade*(.6-ring*.14);ctx.lineWidth=ring===0?3:1;ctx.stroke();}
      if(win){ctx.save();ctx.translate(cx,cy);ctx.rotate(t*.18);ctx.globalAlpha=fade*.18;ctx.fillStyle='#fff0ba';for(let j=0;j<12;j++){ctx.rotate(Math.PI/6);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(390,-9);ctx.lineTo(390,9);ctx.fill();}ctx.restore();}
    }
    if(t<.55&&win&&(game.id==='slots'||mode==='dragon')){ctx.globalAlpha=(1-t/.55)*.8;ctx.lineWidth=2;ctx.strokeStyle='#dbf8ff';for(const bolt of lightning){ctx.beginPath();bolt.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();}}
    particles.forEach(p=>{if(t>p.life)return;ctx.globalAlpha=Math.min(1,(p.life-t)*2);const x=p.x+p.vx*t,y=p.y+p.vy*t+170*t*t;ctx.save();ctx.translate(x,y);ctx.rotate(p.phase+t*3);
      if(p.coin){const squash=.3+.7*Math.abs(Math.cos(p.phase+t*7));ctx.scale(squash,1);ctx.beginPath();ctx.arc(0,0,p.size,0,Math.PI*2);ctx.fillStyle='#a76b21';ctx.fill();ctx.beginPath();ctx.arc(-1,-1,p.size-1.5,0,Math.PI*2);ctx.fillStyle='#f5ce73';ctx.fill();ctx.strokeStyle='#ffedb3';ctx.lineWidth=1.2;ctx.stroke();ctx.beginPath();ctx.arc(-1,-1,p.size*.65,0,Math.PI*2);ctx.strokeStyle='#b68437';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#966421';ctx.font=`bold ${p.size}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('T',-1,0);}
      else{ctx.fillStyle=p.color;ctx.beginPath();ctx.moveTo(0,-p.size*2);ctx.lineTo(p.size*.5,-p.size*.5);ctx.lineTo(p.size*2,0);ctx.lineTo(p.size*.5,p.size*.5);ctx.lineTo(0,p.size*2);ctx.lineTo(-p.size*.5,p.size*.5);ctx.lineTo(-p.size*2,0);ctx.lineTo(-p.size*.5,-p.size*.5);ctx.closePath();ctx.fill();}
      ctx.restore();
    });ctx.globalAlpha=1;
    if(t<2.3)fxFrame=requestAnimationFrame(frame);else{ctx.clearRect(0,0,rect.width,rect.height);particles=[];fxFrame=0;}}
  fxFrame=requestAnimationFrame(frame);
}
function showBallPicker(){
  if(!engine.state.unclaimed||busy||engine.state.pending)return;
  showModal(`<div class="eyebrow">DRAGON BALL REWARD</div><h2>這顆龍珠，由你決定。</h2><p>選擇一顆 1～7 星龍珠，加入你的龍珠收藏。<br>還有 ${engine.state.unclaimed} 次選擇機會。</p><div class="ball-choices">${Array.from({length:7},(_,i)=>`<button class="ball-choice" data-star="${i+1}" aria-label="選擇 ${i+1} 星龍珠">${orb(i+1)}</button>`).join('')}</div><p class="modal-note">已持有的星數不重複增加；集齊七星召喚神龍，獲得 100,000 Token。</p>`);
  $$('[data-star]').forEach(b=>b.onclick=async()=>{
    if(busy)return;busy=true;updateControls();$$('[data-star]').forEach(e=>e.disabled=true);
    try{await engine.claimBall(Number(b.dataset.star));tone('win');$('#modal').close();toast(`已獲得 ${b.dataset.star} 星龍珠！`);if(engine.state.unclaimed)later(showBallPicker,400);}
    catch(e){toast(e.message);$('#modal').close();setStatus('請按同步／重試確認龍珠領取結果');}
    finally{busy=false;updateControls();}
  });
}
function rules(){
  const heads=`<div class="eyebrow">${game.en}</div><h2>${game.name} · 怎麼玩</h2><p>${game.desc}</p>`;
  const body={
    slots:`<ul><li>轉軸呈現 5 種圖案，依本局開出的組合結算。</li><li>只有中間金色橫線的三個圖案參與結算，上下列只呈現轉軸。</li><li>任何兩個相同：領回 ×1，沒有相同：×0。</li><li>三個相同依照下表領獎；三顆龍珠另送自選龍珠。</li></ul><table><thead><tr><th>三連線</th><th>領回倍率</th></tr></thead><tbody>${SYMBOLS.map(s=>`<tr><td>${s.name}</td><td>×${s.payout}</td></tr>`).join('')}</tbody></table>`,
    race:`<ul><li>先選一隻魚，再按「開始競速」。</li><li>四隻魚競逐冠軍；外型與領先動畫不影響本局結果。</li><li>押中冠軍領回投入的 ×3.6，沒押中領回 ×0。</li><li>押中後有 5% 機率額外獲得一顆自選龍珠。</li></ul>`,
    wheel:`<ul><li>12 個獎勵區域採不同權重，停在指針下的區域為結果。</li><li>6 格 ×0、3 格 ×1、1 格 ×2、1 格 ×3，以及 1 格龍珠。</li><li>龍珠格會返還投入的 Token，並讓你選一顆龍珠。</li></ul>`,
    tiles:`<ul><li>每局隨機藏入 4 個陷阱、5 份寶藏；已開始的舊局沿用原本配置。</li><li>找到寶藏後，可以繼續翻，或領取目前獎勵。</li><li>翻中陷阱，本局領回 ×0；安全翻完全部寶藏另送龍珠。</li><li>重新整理會保留這一局，可以接著翻。</li></ul><table><thead><tr><th>安全翻開</th><th>領回倍率</th></tr></thead><tbody>${TILE_MULTIPLIERS.slice(1,6).map((m,i)=>`<tr><td>${i+1} 格</td><td>×${m}</td></tr>`).join('')}</tbody></table>`,
    dice:`<ul><li>三顆六面骰；小是 3～10 點，大是 11～18 點。</li><li>猜大小命中領回 ×1.8，猜指定點數依下表領回。</li><li>猜中而且三顆相同，額外獲得一顆自選龍珠。</li></ul><table><thead><tr><th>總點數</th><th>猜中領回倍率</th></tr></thead><tbody>${[[3,18],[4,17],[5,16],[6,15],[7,14],[8,13],[9,12],[10,11]].map(([a,b])=>`<tr><td>${a} 或 ${b}</td><td>×${diceMultiplier('exact',a)}</td></tr>`).join('')}</tbody></table>`
  };
  showModal(heads+body[game.id]+'<p class="modal-note">倍率表示「領回總額」，包含原本投入。例如投入 1,000、領回 ×3，總共拿回 3,000，淨增加 2,000 Token。獲得正收益或龍珠大獎會解鎖該海怪圖鑑。</p>');
}
function settings(){
  showModal(`<div class="eyebrow">ABYSS SETTINGS</div><h2>照你的節奏玩</h2><div class="settings-row"><label for="motion-toggle">精簡動畫<small>加快等待，關閉畫面震動與粒子</small></label><input type="checkbox" id="motion-toggle" ${reduced?'checked':''}></div><div class="settings-row"><label for="sound-toggle">遊戲音效<small>轉動、開獎與獲得寶藏的聲音</small></label><input type="checkbox" id="sound-toggle" ${soundOn?'checked':''}></div><p class="modal-note">使用你的正式 Token，投入會影響排行榜。未完成的尋寶與待領龍珠會自動保留。</p>`);
  $('#motion-toggle').onchange=e=>{reduced=e.target.checked;document.body.classList.toggle('reduced-motion',reduced);try{storage?.setItem('angus-arcade-motion',String(reduced));}catch{}};
  $('#sound-toggle').onchange=e=>{soundOn=e.target.checked;updateSound();tone();};
}
function updateSound(){$('#sound').innerHTML=lineIcon(soundOn?'sound':'muted');$('#sound').setAttribute('aria-label',soundOn?'關閉音效':'開啟音效');$('#sound').title=soundOn?'音效開啟':'音效關閉';}
$('#focus-mode').onclick=()=>{const active=document.body.classList.toggle('focus-mode');$('#focus-mode').setAttribute('aria-pressed',String(active));$('#focus-mode').textContent=active?'↙ 返回總覽':'⛶ 沉浸模式';};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('focus-mode'))$('#focus-mode').click();});
$('#play').onclick=play;$('#cashout').onclick=async()=>{
  if(busy||engine.needsSync)return;busy=true;updateControls();
  try{const r=await engine.cashout();busy=false;renderTiles(r);showResult(r);}catch(e){toast(e.message);setStatus('請按同步／重試確認領獎結果');}
  finally{busy=false;updateControls();}
};
$$('[data-bet]').forEach(b=>b.onclick=()=>{$('#bet-input').value=b.dataset.bet;updateControls();tone();});
$('#bet-input').addEventListener('input',updateControls);
$('#rules-button').onclick=rules;$('#settings').onclick=settings;$('#sound').onclick=()=>{soundOn=!soundOn;updateSound();tone();};$('#claim-ball').onclick=showBallPicker;
$('#settings').innerHTML=lineIcon('settings');updateSound();
async function syncGame(){
 if(busy)return;busy=true;updateControls();setStatus('正在同步進度…');
 try{
  const data=await engine.sync(),round=data.round||engine.state.pending||engine.state.history[0];
  if(round){game=GAMES.find(g=>g.id===round.game);$('#bet-input').value=round.bet;fishChoice=round.options?.fish??fishChoice;diceChoice=round.options?.choice??diceChoice;exactChoice=round.options?.total??exactChoice;}
  busy=false;renderGame();
  if(engine.state.pending){renderTiles();setStatus('已接續上次尋寶，選一片龜甲繼續');}
  else if(data.result||engine.state.history[0]){const result=data.result||engine.state.history[0];showSettledOutcome(result);showResult(result);setStatus('上一局已結算 · 可以開始新的挑戰');}
  else setStatus(engine.state.unlocked?'準備就緒 · 選擇投入開始挑戰':'累積 100,000 Token 解鎖海怪秘境');
  if(engine.state.unclaimed)showBallPicker();
 }catch(e){toast(e.message);setStatus('連線尚未完成，請按同步／重試');}
 finally{busy=false;updateControls();}
}
$('#sync-game').onclick=syncGame;
$('#exit-game').onclick=()=>parent.postMessage({channel:'angus-arcade',type:'close'},location.origin);
renderWallet();renderGame();void syncGame();
window.addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(busy||engine.state.pending)history.replaceState(null,'','#'+game.id);else switchGame(id);});

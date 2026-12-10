import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameClock,setChanged,setAttributeChanged,setStyleChanged} from '../public/performance.mjs';
import {GameRenderer} from '../public/render.mjs';
import {FishingEngine} from '../public/engine.mjs';
import {Multiplayer} from '../public/multiplayer.mjs';
import {drawCachedLabel} from '../public/render-cache.mjs';

test('moving pet labels reuse raster text, while level and color changes refresh it',t=>{
 const previous=globalThis.document;let textDraws=0,composites=0,buffers=0;
 const bitmap={scale(){},strokeText(){textDraws++;},fillText(){textDraws++;}};
 globalThis.document={createElement(){buffers++;return {getContext:()=>bitmap};}};
 t.after(()=>{globalThis.document=previous;});
 const ctx={save(){},restore(){},measureText(){return {width:120,actualBoundingBoxAscent:12,actualBoundingBoxDescent:3};},drawImage(){composites++;}};
 for(let frame=0;frame<600;frame++)drawCachedLabel(ctx,'效能測試的寵物 · Lv.1',frame,70,'bold 11px system-ui','#fff','#143442');
 assert.equal(textDraws,2);assert.equal(buffers,1);assert.equal(composites,600);
 drawCachedLabel(ctx,'效能測試的寵物 · Lv.2',0,70,'bold 11px system-ui','#fff','#143442');
 drawCachedLabel(ctx,'效能測試的寵物 · Lv.2',0,70,'bold 11px system-ui','#ffa','#143442');
 assert.equal(buffers,3);assert.equal(textDraws,6);
});

test('30–240 Hz displays keep the same simulation speed with at most 60 drawn frames per second',()=>{
  for(const hz of [30,60,90,120,144,165,240]){
    const clock=new FrameClock();let elapsed=0,frames=0,ui=0;
    for(let i=0;i<=hz*10;i++){const step=clock.step(i*1000/hz);if(step){frames++;elapsed+=step.dt;ui+=Number(step.ui);}}
    assert(frames<=602,`${hz} Hz: ${frames} frames`);
    assert(frames>=Math.min(hz,60)*10-2,`${hz} Hz skipped too many frames`);
    assert(Math.abs(elapsed-10)<.04,`${hz} Hz advanced ${elapsed} seconds`);
    assert(ui<=102,`${hz} Hz updated controls ${ui} times`);
  }
});

test('hidden and resumed tabs never fast-forward fishing or cinematics',()=>{
  const clock=new FrameClock();clock.step(0);clock.step(17);
  for(const time of [34,1000,100000])assert.equal(clock.step(time,true),null);
  assert.equal(clock.step(200000).dt,0);
  assert(clock.step(200017).dt<=.018);
  clock.reset();assert.equal(clock.step(900000).dt,0);
});

test('unchanged HUD text, attributes and gradients produce no repeated DOM writes',()=>{
  let writes=0,value='',attributes=new Map();
  const node={get textContent(){return value;},set textContent(v){writes++;value=v;},getAttribute:k=>attributes.get(k),setAttribute(k,v){writes++;attributes.set(k,v);},style:new Proxy({},{set(target,k,v){writes++;target[k]=v;return true;}})};
  for(let i=0;i<6000;i++){setChanged(node,'textContent','召喚雷雲');setAttributeChanged(node,'aria-valuenow','50');setStyleChanged(node,'background','linear-gradient(#65b39b,#f4c764)');}
  assert.equal(writes,3);
  setChanged(node,'textContent','雷雲施放中');setAttributeChanged(node,'aria-valuenow','51');setStyleChanged(node,'background','linear-gradient(#f4c764,#e16f5b)');assert.equal(writes,6);
});

test('the static sea background is rasterized once, replaced on travel, and rebuilt on actual resize only',t=>{
  let backgroundDraws=0,composites=0,buffers=0,rect={width:800,height:450};
  const backdropContext={setTransform(){},drawImage(){backgroundDraws++;}};
  // DOM-free graphics adapter counts source-image work without claiming GPU FPS.
  const oldDocument=globalThis.document,oldDpr=globalThis.devicePixelRatio,oldMatch=globalThis.matchMedia;
  globalThis.matchMedia=()=>({matches:false});
  globalThis.document={createElement(){buffers++;return {width:0,height:0,getContext:()=>backdropContext};}};
  globalThis.devicePixelRatio=2;
  t.after(()=>{globalThis.document=oldDocument;globalThis.devicePixelRatio=oldDpr;globalThis.matchMedia=oldMatch;});
  const canvas={width:0,height:0,getContext:()=>({setTransform(){},drawImage(){composites++;}}),getBoundingClientRect:()=>rect};
  const engine={realm:'sunny'},assets={background:{naturalWidth:1536,naturalHeight:1024},hellBackground:{naturalWidth:1536,naturalHeight:1024}};
  const renderer=new GameRenderer(canvas,engine,assets);
  for(let i=0;i<600;i++)renderer.drawBackground();
  assert.equal(backgroundDraws,2);assert.equal(buffers,1);assert.equal(composites,600);
  renderer.resize();renderer.drawBackground();assert.equal(backgroundDraws,2);
  const previous=renderer.background;engine.realm='hell';renderer.drawBackground();assert.equal(backgroundDraws,4);assert.notEqual(renderer.background,previous);
  rect={width:390,height:300};renderer.resize();renderer.drawBackground();assert.equal(backgroundDraws,6);assert.equal(renderer.background.canvas.width,488);
  assert.equal(renderer.needsRedraw,true);
});

test('shared fish reuse objects across frames and preserve flights, hooks and cooldowns',()=>{
  const e=new FishingEngine({random:()=>.8}),now=Date.now(),room=Object.create(Multiplayer.prototype);
  e.fish=[];e.remotePlayers=[];e.sharedEnabled=true;
  Object.assign(room,{engine:e,cloud:{player:{id:'self'},queue:[]},claim:null,lastSync:now,offset:0,nextRam:Infinity,realm:e.realm,rows:[{kind:'fish',uid:'first',index:0,born:now,start:.2,speed:.04,depth:.6,phase:0}]});
  room.tick(1/60);const original=e.fish[0];original.cooldown=2;original.flight={time:.2,duration:1};
  for(let i=0;i<60;i++){room.offset=i*17;room.tick(1/60);assert.equal(e.fish[0],original);}
  assert(Math.abs(original.cooldown-1)<1e-6);assert.equal(original.flight.time,.2);assert.equal(e.fish.length,1);
  e.target=original;original.shared={uid:original.uid};e.state='fight';room.rows=[];room.tick(1/60);assert.equal(e.fish[0],original);
  e.target=null;room.tick(1/60);assert.equal(e.fish.length,0);
});

test('a simulated 30-minute session keeps fish and transient effects bounded',()=>{
  let seed=12345;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const engine=new FishingEngine({random});
  for(let frame=0;frame<30*60*60;frame++){
    engine.update(1/60);
    assert(engine.fish.length<=15);assert(engine.swimmers.length<=2);
    assert(engine.splashes.length<=24);assert(engine.bursts.length<=12);
    assert(engine.dragonBalls.length<=3);assert(engine.treasures.length<=1);
    for(const guest of engine.swimmers){assert(guest.trail.length<=12);assert(guest.flashes.length<=10);}
  }
});

test('graphics modes cap raster pixels, frame rate and particle allocations',async()=>{
 const {graphicsMode,canvasResolution,effectDetail}=await import('../public/graphics-quality.mjs');
 for(const mode of ['power','standard','high']){const q=graphicsMode(mode),size=canvasResolution(4000,2000,4,mode);assert(size.width*size.height<=q.pixels+6000);const clock=new FrameClock(q.fps);clock.maxDt=.1;let frames=0,elapsed=0;for(let i=0;i<=1440;i++){const step=clock.step(i*1000/144);if(step){frames++;elapsed+=step.dt;}}assert(frames<=q.fps*10+2);assert(Math.abs(elapsed-10)<.06);}
 assert.equal(effectDetail('standard','other','me',.5),true);assert.equal(effectDetail('standard','me','me',.5),false);assert.equal(effectDetail('high','other','me',.95,.1),true);
 const r=Object.create(GameRenderer.prototype);r.quality=graphicsMode('standard');r.particles=[];r.w=1200;r.h=620;for(let i=0;i<100;i++)r.burst(.5,.5,'#fff',50);assert.equal(r.particles.length,64);
});

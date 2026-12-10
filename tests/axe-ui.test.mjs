import test from 'node:test';
import assert from 'node:assert/strict';
import {initAxeStory} from '../public/axe-story.mjs';
import {drawAxeCinematic,AXE_INTRO_TIMING,axeIntroStage,axeIntroCaption} from '../public/axe-art.mjs';
import {createCinematics} from '../public/cinematics.mjs';
import {playWaterPlop} from '../public/axe-audio.mjs';
import {FishingEngine,tensionZone} from '../public/engine.mjs';
const sprite={width:120,height:200},assets={goddess:sprite,wardrobe:[],wardrobeDefaults:[sprite,sprite,sprite]};
function canvas(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k));};}});}
function dom(){const nodes=new Map();return id=>{if(!nodes.has(id))nodes.set(id,{events:{},open:false,hidden:false,disabled:false,textContent:'',addEventListener(k,fn){this.events[k]=fn;},emit(k){return this.events[k]?.({preventDefault(){}});},close(){this.open=false;}});return nodes.get(id);};}
test('axe catch uses its own tension and result type without awarding fish Token',()=>{
 const e=new FishingEngine({random:()=>.5}),target={kind:'axe',uid:'one',index:1,x:.5,y:.5,shared:{uid:'one',claim:'held'}};
 e.target=target;e.axes=[target];e.state='fight';e.progress=1;e.tension=.5;e.fightDepth=.6;e.holding=true;
 e.update(.016);assert.equal(e.result.kind,'axe');assert.equal(e.result.index,1);assert.equal(e.result.points,0);assert.deepEqual(e.result.shared,target.shared);assert.equal(tensionZone(target).width,.28);
 e.stateTime=2;e.update(.016);assert.equal(e.axes.length,0);assert.equal(e.state,'result');
});
test('all goddess story phases draw finite geometry, including reduced motion and zero distributions',()=>{
 for(const kind of ['axe-intro','axe-judgment','axe-gift'])for(const reduced of [true,false])for(const honest of [true,false])for(const pending of [true,false])for(const time of [0,.6,1.2,1.5,2.34,2.35,2.5,3.49,3.5,4,5.4,7.2,8.1,60])drawAxeCinematic(canvas(),assets,kind,time,{axeIndex:1,pending,honest,total:101,amount:34,recipientCount:3,name:'釣友'},reduced);
});
test('the intro holds the axe before slipping, splashes before the slow rise, and never reveals the goddess or question early',()=>{
 assert.deepEqual([0,1.5,2.4,4,7.4].map(axeIntroStage),['held','falling','splash','rising','ready']);
 assert(AXE_INTRO_TIMING.rise-AXE_INTRO_TIMING.impact>1);assert(AXE_INTRO_TIMING.risen-AXE_INTRO_TIMING.rise>3);
 for(const reduced of [false,true])for(const time of [0,1,1.6,2.35,2.8,3.49]){
  const c=canvas(),images=[];c.drawImage=(image)=>images.push(image);const goddess={width:1064,height:1478};
  drawAxeCinematic(c,{...assets,goddess},'axe-intro',time,{axeIndex:0},reduced);
  assert(!images.includes(goddess));assert(!axeIntroCaption(time).includes('還是銀斧頭'));
 }
 const c=canvas(),positions=[],goddess={width:1064,height:1478};c.drawImage=(image,x,y)=>{if(image===goddess)positions.push(y);};
 for(const time of [3.5,4.5,5.5,6.5,7.2])drawAxeCinematic(c,{...assets,goddess},'axe-intro',time,{});
 assert(positions[0]>435);for(let i=1;i<positions.length;i++)assert(positions[i]<positions[i-1]);
});
test('catch confirmation never opens the goddess dialog before the intro ends, even on slow or rejected requests',()=>{
 const original=globalThis.localStorage;globalThis.localStorage={getItem:()=>null,removeItem(){}};
 try{for(const late of [false,true]){
  const get=dom(),plays=[],opened=[],cloud={player:{id:'actor'}};
  const story=initAxeStory(cloud,{enabled:()=>true,get,equipment:()=>({}),notice(){},onFinish(){},open:id=>opened.push(id),cinematics:{play(kind,data,start,finish){const p={kind,data,finish,skip:finish};plays.push(p);return p;}}});
  story.waiting({index:1});assert.equal(plays.length,1);assert.equal(plays[0].data.axeIndex,1);assert.equal(opened.length,0);
  if(late)plays[0].finish();assert.equal(opened.length,0);
  story.receive({id:'event',axeIndex:1,choice:-1,applied:0,presented:0});assert.equal(plays.length,1);
  if(!late){assert.equal(opened.length,0);plays[0].finish();}
  assert.deepEqual(opened,['axeDialog']);
 }
 const get=dom(),opened=[],plays=[],messages=[];
 const story=initAxeStory({player:{id:'actor'}},{enabled:()=>true,get,equipment:()=>({}),notice:message=>messages.push(message),onFinish(){},open:id=>opened.push(id),cinematics:{play(kind,data,start,finish){const p={skip:finish};plays.push(p);return p;}}});
 story.waiting({index:0});story.failed('已脫鉤');assert.equal(opened.length,0);assert.equal(story.active,false);assert.deepEqual(messages,['已脫鉤']);
 }finally{globalThis.localStorage=original;}
});
test('the splash sound fires once at impact and the intro completes only after emergence, including reduced motion',async()=>{
 const previous={document:globalThis.document,matchMedia:globalThis.matchMedia,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 try{for(const reduced of [false,true]){
  const callbacks=new Map(),roots=[],cues=[];let number=0,time=0,finished=0;
  class Element{constructor(tag){this.children=[];}setAttribute(){}append(...items){this.children.push(...items);}getContext(){return canvas();}remove(){roots.splice(roots.indexOf(this),1);}matches(){return false;}}
  globalThis.document={hidden:false,createElement:tag=>new Element(tag),body:{append:el=>roots.push(el)},addEventListener(){},removeEventListener(){}};globalThis.matchMedia=()=>({matches:reduced});globalThis.requestAnimationFrame=fn=>{const id=++number;callbacks.set(id,fn);return id;};globalThis.cancelAnimationFrame=id=>callbacks.delete(id);
  const advance=async n=>{for(let i=0;i<n;i++){time+=1000/60;const list=[...callbacks.values()];callbacks.clear();for(const fn of list)fn(time);await Promise.resolve();}};
  const manager=createCinematics(()=>assets,()=>{},name=>cues.push({name,time}));manager.play('axe-intro',{axeIndex:1},undefined,()=>finished++);await Promise.resolve();
  await advance(140);assert.equal(cues.length,0);assert.equal(finished,0);await advance(8);assert.equal(cues.length,1);assert.equal(cues[0].name,'water-plop');assert(cues[0].time/1000>=AXE_INTRO_TIMING.impact);
  await advance(285);assert.equal(finished,0);await advance(65);assert.equal(finished,1);assert.equal(cues.length,1);assert.equal(roots.length,0);
 }
 }finally{Object.assign(globalThis,previous);}
});
test('water plop is bounded audio with a low impact, two bubbles and disconnected completed nodes',()=>{
 const nodes=[];const param=()=>({value:0,setValueAtTime(v,t){assert(Number.isFinite(v+t));},linearRampToValueAtTime(v,t){assert(Number.isFinite(v+t));},exponentialRampToValueAtTime(v,t){assert(v>0&&Number.isFinite(v+t));}});
 const make=()=>{const node={frequency:param(),gain:param(),Q:param(),connect(){},disconnect(){this.disconnected=true;},start(t){this.startAt=t;},stop(t){this.stopAt=t;}};nodes.push(node);return node;};
 playWaterPlop({currentTime:10,sampleRate:48000,destination:{},createOscillator:make,createGain:make,createBufferSource:make,createBiquadFilter:make,createBuffer:(channels,length)=>{assert(length<=48000);return {getChannelData:()=>new Float32Array(length)};}});
 const sources=nodes.filter(n=>n.startAt!==undefined);assert.equal(sources.length,4);for(const node of sources){assert(node.stopAt<=10.6);node.onended();}assert(nodes.every(n=>n.disconnected));
});
test('story preserves its answer on timeout and reload, blocks double submits, and resumes final animation after a lost response',async()=>{
 const original=globalThis.localStorage,store=new Map();globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const encounter={id:'encounter',axeIndex:0,name:'漁夫',choice:-1,applied:0,presented:0},calls=[],plays=[];
 let server={...encounter},get=dom(),fail=true,resolve;
 const cloud={player:{id:'actor'},request:async()=>({axe:server}),mutate:async(route,input)=>{calls.push(input);if(fail)throw new Error('timeout');return new Promise(r=>resolve=r);}};
 const options={enabled:()=>true,equipment:()=>({}),notice(){},onFinish(){},open(id){get(id).open=true;},cinematics:{play(kind,data,start,finish){const animation={kind,data,finish,skip(){finish();},resolve(result){this.data=result;}};plays.push(animation);return animation;}}};
 try{
  let story=initAxeStory(cloud,{...options,get});story.receive(encounter);assert.equal(plays.at(-1).kind,'axe-intro');plays.at(-1).finish();
  await get('axeGold').emit('click');assert.equal(calls.length,1);assert.equal(story.pending.choice,0);assert.equal(get('axeSilver').disabled,true);
  await get('axeSilver').emit('click');assert.equal(calls.length,1);
  get=dom();story=initAxeStory(cloud,{...options,get});await story.resume();plays.at(-1).finish();assert.equal(get('axeSilver').disabled,true);
  fail=false;const answering=get('axeGold').emit('click');get('axeGold').emit('click');assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
  server={...encounter,choice:0,honest:true,total:101,recipientCount:3,applied:1};resolve({axe:server});await answering;assert.equal(story.pending,null);plays.at(-1).finish();assert.equal(get('axeChoices').hidden,true);assert.match(get('axeOutcome').textContent,/101/);
  // A reload after settlement must replay the outcome without submitting again.
  get=dom();story=initAxeStory(cloud,{...options,get});await story.resume();assert.equal(plays.at(-1).kind,'axe-judgment');assert.equal(calls.length,2);
 }finally{globalThis.localStorage=original;}
});

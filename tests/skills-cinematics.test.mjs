import test from 'node:test';
import assert from 'node:assert/strict';
import {skillRank,SKILLS,skillStats} from '../public/skills.mjs';
import {FishingEngine,tensionZone} from '../public/engine.mjs';
import {drawRewardCinematic} from '../public/reward-cinematics.mjs';
import {drawSkillEffects} from '../public/skill-effects.mjs';
import {createCinematics} from '../public/cinematics.mjs';
const xp=level=>60*(level-1)**2;
function context(){return new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){if(k in o)return o[k];return (...args)=>{if(k==='ellipse')assert(args.length>=7,'ellipse requires rotation, start, end');for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),String(k)+' must be finite');};}});}
const image={width:500,height:400,naturalWidth:500,naturalHeight:400};const assets={chests:[image,image],rick:image,map:image,background:image,scenes:{moon:image}};
test('skills including the Lv1 harpoon unlock for free at earned levels, and passive changes actual fight zone',()=>{
 for(const s of SKILLS.filter(s=>!s.profession)){assert.equal(skillRank({fishingXp:xp(s.levels[0]-1)},s.id),s.id==='harpoon'?1:0);assert.equal(skillRank({fishingXp:xp(s.levels[0])},s.id),1);assert.equal(skillRank({fishingXp:xp(50),skillRanks:{[s.id]:5}},s.id),5);assert.equal(skillRank({isGm:true},s.id),5);}
 const target={kind:'swimmer',index:0,form:'blue'},normal=tensionZone(target),boost=tensionZone(target,5);assert.equal(Math.round((boost.width-normal.width)*1000),125);assert(boost.width<tensionZone({kind:'fish',index:0},5).width);
 const e=new FishingEngine({random:()=>.7});e.state='fight';e.target={...target,pull:.8,x:.5,y:.6,weight:1};e.steadyRank=5;e.tension=boost.low+.002;e.progress=.1;e.holding=true;e.strain=0;e.slack=0;const before=e.progress;e.update(.01);assert(e.progress>before);
 for(const s of SKILLS.filter(s=>!s.passive&&!s.profession))for(const rank of [1,5])assert.equal(skillStats(s.id,rank).cooldown,5);
});
test('all chest outcomes and map transitions render bounded finite geometry, including reduced motion',()=>{
 for(const reduced of [false,true])for(const kind of ['chest','travel'])for(const outcome of ['coins','rick','map','pistol','hand'])for(const t of [0,.5,1.2,1.9,2.8,3.6,4.7])drawRewardCinematic(context(),assets,kind,t,{outcome,to:'moon',name:'月球',pending:false},reduced);
 drawRewardCinematic(context(),assets,'chest',30,{pending:true});
});
test('cinematic waiting, skip, completion and queue do not pause or settle rewards',async()=>{
 const previous={document:globalThis.document,matchMedia:globalThis.matchMedia,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const roots=[],callbacks=new Map();let number=0,time=0,finishes=0,pauses=0;
 class Element{constructor(tag){this.tagName=tag;this.children=[];}setAttribute(){}append(...items){this.children.push(...items);}getContext(){return context();}remove(){roots.splice(roots.indexOf(this),1);}matches(){return false;}}
 globalThis.document={hidden:false,createElement:tag=>new Element(tag),body:{append:el=>roots.push(el)},addEventListener(){},removeEventListener(){}};
 globalThis.matchMedia=()=>({matches:false});globalThis.requestAnimationFrame=fn=>{const id=++number;callbacks.set(id,fn);return id;};globalThis.cancelAnimationFrame=id=>callbacks.delete(id);
 const advance=async n=>{for(let i=0;i<n;i++){time+=1000/60;const pending=[...callbacks.values()];callbacks.clear();for(const fn of pending)fn(time);await Promise.resolve();}};
 try{
  const manager=createCinematics(()=>assets,()=>pauses++),handle=manager.play('chest',{pending:true},undefined,()=>finishes++);
  await Promise.resolve();await advance(600);assert.equal(roots.length,1);assert.equal(finishes,0);
  handle.resolve({outcome:'rick',points:-500});await advance(300);assert.equal(finishes,1);assert.equal(roots.length,0);handle.skip();assert.equal(finishes,1);
  const first=manager.play('travel',{to:'moon',name:'月球'},undefined,()=>finishes++);manager.play('chest',{outcome:'coins',points:5000},undefined,()=>finishes++);
  await Promise.resolve();first.skip();first.skip();await advance(300);assert.equal(finishes,3);assert.equal(roots.length,0);assert.equal(callbacks.size,0);assert.equal(pauses,0);
 }finally{Object.assign(globalThis,previous);}
});

test('skill charge and attack renderers keep valid Canvas calls and clean expired effects',()=>{
 for(const reduced of [false,true]){
  const engine={time:0,realm:'sunny',skillCharge:{id:'chain',x:.5,started:0},skillVictims:new Map([['a',1]]),skillEffects:[]};
  const r={ctx:context(),engine,assets:{},w:1000,h:600,reduced,fish(){}};
  drawSkillEffects(r);engine.skillCharge=null;
  for(const id of ['blast','chain','ultimate','helper'])engine.skillEffects.push({id,x:.5,start:0,points:200,targets:[{x:.3,y:.6,index:0}]});
  for(let i=0;i<200;i++){engine.time+=.02;drawSkillEffects(r);}
  assert.equal(engine.skillEffects.length,0);assert.equal(engine.skillVictims.size,0);
 }
});

test('slavery effects follow real target boats, show the victim too and expire without a clone',()=>{
 const labels=[],c=context();c.fillText=(text,x,y)=>{labels.push({text,x,y});assert(Number.isFinite(x)&&Number.isFinite(y));};c.measureText=text=>({width:text.length*10});
 const now=Date.now(),engine={time:2,realm:'sunny',playerId:'self',boat:{x:.2},remotePlayers:[{id:'other',x:.8,drawX:.75}],skillBindings:[{targetId:'other',casterId:'self',realm:'sunny',started:now-1000,until:now+10000}],skillEffects:[]},r={ctx:c,engine,assets:{},w:1000,h:600,reduced:false,fish(){}};
 drawSkillEffects(r);assert.equal(labels.length,1);assert.equal(labels[0].x,750);assert.match(labels[0].text,/奴役中/);
 engine.skillBindings[0].targetId='self';engine.skillBindings[0].casterId='other';labels.length=0;drawSkillEffects(r);assert.equal(labels[0].x,200);
 engine.skillBindings[0].until=now-1;labels.length=0;drawSkillEffects(r);assert.equal(labels.length,0);
});

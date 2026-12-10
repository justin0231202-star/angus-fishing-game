import test from 'node:test';
import assert from 'node:assert/strict';
import {aquariumPose,aquariumPoses,capturePhase,CAPTURE_REVEAL_TIME} from '../public/aquarium-motion.mjs';
import {paintCapture,paintTank} from '../public/aquarium-art.mjs';
import {CAPTURE_BALLS} from '../public/capture-balls.mjs';
import {SPECIES} from '../public/engine.mjs';

test('capture has three distinct bidirectional shakes and a pulsing red LED before revealing the server result',()=>{
 const state={result:{success:true},resultAt:0},shakes=new Map();
 for(let t=0;t<CAPTURE_REVEAL_TIME;t+=.01){const p=capturePhase(t,state);assert.notEqual(p.phase,'success');if(p.shake){if(!shakes.has(p.shake))shakes.set(p.shake,[]);shakes.get(p.shake).push(p);}}
 assert.deepEqual([...shakes.keys()],[1,2,3]);
 for(const phases of shakes.values()){assert(phases.some(p=>p.angle>.1));assert(phases.some(p=>p.angle<-.1));assert(Math.max(...phases.map(p=>p.led))>.9);}
 assert.equal(capturePhase(CAPTURE_REVEAL_TIME,state).phase,'success');assert.equal(capturePhase(CAPTURE_REVEAL_TIME+.91,state).done,true);
 assert.equal(capturePhase(7,{result:{success:false},resultAt:0}).phase,'escape');
});
test('slow replies never invent a result or restart the shakes; reduced motion skips rocking and still reveals the outcome',()=>{
 for(const t of [5,10,80])assert.equal(capturePhase(t,{}).phase,'waiting');
 assert.equal(capturePhase(8,{result:{success:true},resultAt:10}).phase,'waiting');
 assert.equal(capturePhase(10.1,{result:{success:true},resultAt:10}).phase,'success');
 assert.equal(capturePhase(10.5,{result:{success:true},resultAt:10}).done,false);
 assert.equal(capturePhase(11,{result:{success:true},resultAt:10}).done,true);
 for(const t of [.1,.8,1.5])assert.equal(capturePhase(t,{result:{success:true},resultAt:0},true).angle,0);
 assert.equal(capturePhase(2.7,{result:{success:true},resultAt:0},true).done,true);
 assert.equal(capturePhase(6,{failed:true,resultAt:1}).done,true);
});
test('aquarium residents preserve distinct species speed, bottom habitats, zigzags, teleporting forms and NPC motions',()=>{
 const fish=id=>({kind:'fish',index:SPECIES.findIndex(s=>s.id===id)}),slow=aquariumPose(fish('sea-urchin'),0,1),fast=aquariumPose(fish('giant-trevally'),0,1);
 assert(fast.speed>slow.speed*15);assert(slow.y>.8);assert.equal(aquariumPose(fish('lobster'),1,1).mode,'bottom');
 for(const index of [0,1]){
  const normal={kind:'swimmer',index,form:'normal'},modes=new Set();for(let t=0;t<30;t+=.1)modes.add(aquariumPose(normal,index,t).mode);assert(modes.has('zigzag'));
  const gold={...normal,form:'gold'},blue={...normal,form:'blue'};
  const beatCount=form=>{let last=null,n=0;for(let t=0;t<20;t+=.025){const beat=aquariumPose(form,index,t).beat;if(last!==null&&beat!==last)n++;last=beat;}return n;};
  assert(beatCount(blue)>beatCount(gold)*3);assert.equal(aquariumPose(gold,index,5).mode,'teleport');
  const ultra={...normal,form:'ultra'};assert.notEqual(aquariumPose(ultra,index,1).alpha,aquariumPose(ultra,index,2).alpha);
 }
 assert.equal(aquariumPose({kind:'visitor',index:0},0,2).mode,'net');assert.equal(aquariumPose({kind:'visitor',index:1},0,2).mode,'speedboat');
 assert.equal(aquariumPose({kind:'special',index:0,type:'jiarong'},0,2).mode,'repulse');assert.equal(aquariumPose({kind:'special',index:1,type:'morris'},0,2).mode,'flame');
});
test('aquarium animation is finite, bounded, read-only and remains gently active with reduced motion',()=>{
 const targets=[{kind:'fish',index:13},{kind:'fish',index:15},...['normal','gold','blue','ultra'].flatMap(form=>[0,1].map(index=>({kind:'swimmer',form,index}))),{kind:'visitor',index:0},{kind:'visitor',index:1}];
 const occupants=targets.map(target=>Object.freeze({target:Object.freeze(target),count:1}));Object.freeze(occupants);
 const saved=JSON.stringify(occupants);
 for(const reduced of [false,true])for(let t=0;t<=600;t+=.47){
  const poses=aquariumPoses(occupants,t,reduced);assert.equal(poses.length,12);
  for(const p of poses){for(const value of Object.values(p))if(typeof value==='number')assert(Number.isFinite(value));assert(p.x>=.06&&p.x<=.94);assert(p.y>=.09&&p.y<=.9);}
 }
 for(const target of targets){const a=aquariumPose(target,0,1,true),b=aquariumPose(target,0,5,true);assert.notEqual(a.x,b.x);assert.equal(a.burst,0);assert.equal(a.angle,0);}
 assert.equal(JSON.stringify(occupants),saved);
});
function context(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(o,k){return k in o?o[k]:(...args)=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n),String(k));};}});}
test('all ball variants and character effects render at each capture stage without invalid canvas coordinates',()=>{
 const sprite={width:160,height:110},assets={fish:Array(63).fill(sprite),swimmers:Array(4).fill(sprite),superSwimmers:Array(4).fill(sprite),blueSwimmers:Array(4).fill(sprite),ultraSwimmers:Array(4).fill(sprite),akatsuki:[sprite,sprite],npcBoats:Array(4).fill(sprite)};
 const targets=[{kind:'fish',index:13},{kind:'swimmer',index:0,form:'normal'},{kind:'swimmer',index:1,form:'blue'},{kind:'swimmer',index:0,form:'gold'},{kind:'swimmer',index:0,form:'ultra'},{kind:'visitor',index:0},{kind:'visitor',index:1},{kind:'special',index:0,type:'jiarong'},{kind:'special',index:1,type:'morris'}];
 for(const reduced of [false,true])for(const ball of CAPTURE_BALLS)for(const success of [true,false])for(const time of [0,.3,.7,1.1,1.3,1.8,2.2,2.7,3.3,4.1,4.8,5.2,6,80])paintCapture(context(),900,680,time,{target:targets[0],ball,result:{success},resultAt:0},assets,reduced);
 for(let t=0;t<20;t+=.1)paintTank(context(),900,440,t,targets.map(target=>({target})),assets);
});

test('master ball rocks once, waits for the server, then reveals success',()=>{
 const state={ball:{style:'master'},result:{success:true},resultAt:0},shakes=new Set();
 for(let t=0;t<2.7;t+=.01){const p=capturePhase(t,state);assert.notEqual(p.phase,'success');if(p.shake)shakes.add(p.shake);}
 assert.deepEqual([...shakes],[1]);assert.equal(capturePhase(2.7,state).phase,'success');
 const pending={ball:state.ball};for(const t of [2.7,3.1,4,10]){const p=capturePhase(t,pending);assert.equal(p.phase,'waiting');assert.equal(p.shake,0);assert.equal(p.done,false);}
 assert.equal(capturePhase(8,{...state,resultAt:9}).phase,'waiting');assert.equal(capturePhase(9,{...state,resultAt:9}).phase,'success');
 assert.equal(capturePhase(3.7,state).done,true);
 assert.equal(capturePhase(1.7,state,true).phase,'success');
});

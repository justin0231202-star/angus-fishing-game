import test from 'node:test';
import assert from 'node:assert/strict';
import {worldPosition} from '../public/world-state.mjs';
import {fishPosition} from '../lib/room-world.mjs';
import {syncWorldEntities} from '../public/world-sync.mjs';
import {FishingEngine} from '../public/engine.mjs';

const base={kind:'swimmer',uid:'motion',index:0,form:'normal',born:10000,expires:46000,entryDir:1,seed:733,speed:.07,depth:.56,phase:.8};
const at=(f,seconds)=>worldPosition(f,f.born+seconds*1000);
const near=(a,b,epsilon=1e-8)=>assert(Math.abs(a-b)<epsilon,`${a} != ${b}`);

test('ordinary swimmers recover the original 7.5x zigzag bursts and quiet swimming gaps',()=>{
 const intervals=[];let previous=at(base,0),start=null,turns=0,up=false,down=false,normalSamples=0,fastSamples=0;
 assert.equal(previous.x,-.12);
 for(let i=1;i<=2400;i++){
  const time=i/100,p=at(base,time),dx=p.x-previous.x,dy=p.y-previous.y;
  assert(Math.abs(dx)<=base.speed*7.5*.010001,'ordinary swimmers must not teleport');
  if(p.dashTime>0&&previous.dashTime===0)start=time;
  if(p.dashTime===0&&previous.dashTime>0){intervals.push([start,time]);start=null;}
  if(p.dashTime>0&&previous.dashTime>0){
   if(p.dir!==previous.dir)turns++;
   if(p.dir===previous.dir&&Math.abs(Math.abs(dx)-base.speed*7.5*.01)<1e-9)fastSamples++;
   up ||=dy<-.001;down ||=dy>.001;
  }else if(p.dashTime===0&&previous.dashTime===0){near(Math.abs(dx),base.speed*.01);normalSamples++;}
  assert(p.y>.37&&p.y<.85);previous=p;
 }
 assert(intervals.length>=3);assert(turns>=3&&up&&down);assert(normalSamples>500&&fastSamples>50);
 for(const [start,end] of intervals)assert(end-start>=.64&&end-start<=.86);
 for(let i=1;i<intervals.length;i++)assert(intervals[i][0]-intervals[i-1][1]>=1.79&&intervals[i][0]-intervals[i-1][1]<=3.91);
});

test('super swimmers use irregular long teleports, drift and jump; blue preserves exact 4x timing',()=>{
 const gold={...base,form:'gold'},blue={...base,form:'blue'},times=[];let previous=at(gold,0),drift=0,jumping=0;
 for(let i=1;i<=10000;i++){
  const time=i/1000,p=at(gold,time);
  assert.deepEqual(p,at(blue,time/4));
  if(p.beat!==previous.beat){times.push(time);assert(Math.abs(p.x-previous.x)>.229,'teleport destinations remain well separated');}
  else if(p.dir===previous.dir){near(Math.abs(p.x-previous.x),base.speed*1.6*.001,1e-8);drift++;}
  if(p.beat>0&&p.jumpAge<.45)jumping++;
  previous=p;
 }
 assert(times[0]>=.5&&times[0]<=1.201);assert(drift>8000&&jumping>1000);
 const gaps=times.slice(1).map((t,i)=>t-times[i]);for(const gap of gaps)assert(gap>=.499&&gap<=1.051);
 assert(new Set(gaps.map(g=>Math.round(g*100))).size>4,'teleports must not fall back to a fixed cadence');
});

test('late join, different frame rates, cache eviction and server claims use the same seeded positions',async()=>{
 const {swimmerPosition:otherViewer}=await import('../public/swimmer-motion.mjs?independent-viewer');
 for(const form of ['normal','gold','blue','ultra']){
  const f={...base,form};for(let t=0;t<10;t+=1/30)at(f,t);
  const expected=at(f,10);for(let t=0;t<10;t+=1/144)otherViewer(f,t);
  assert.deepEqual(otherViewer(f,10),expected);assert.deepEqual(fishPosition(f,f.born+10000),expected);
  for(let seed=0;seed<100;seed++)at({...f,seed},20);
  assert.deepEqual(at(structuredClone(f),10),expected);assert.deepEqual(otherViewer(f,2),at(f,2));
 }
});

test('normal afterimages appear only during dashes, while teleport skips cannot hook an intervening player',t=>{
 let now=base.born; t.mock.method(Date,'now',()=>now);
 const engine=new FishingEngine();engine.remotePlayers=[];engine.swimmers=[];engine.state='idle';let claims=0;
 const room={engine,rows:[base],offset:0,worldHits:new Set(),cloud:{player:{id:'me'}},notice(){},take(){claims++;}};
 let sawDash=false,sawQuiet=false;
 for(let i=0;i<=600;i++){
  now=base.born+i*20;engine.time=i*.02;syncWorldEntities(room,.02);const f=engine.swimmers[0];
  if(f.dashTime>.1&&f.trail.length)sawDash=true;
  if(i>250&&f.dashTime===0&&f.trail.length===0)sawQuiet=true;
 }
 assert(sawDash&&sawQuiet);
 const gold={...base,uid:'gold-motion',form:'gold'};let before,after;
 for(let i=1;i<2000;i++){const a=at(gold,(i-1)/1000),b=at(gold,i/1000);if(a.beat!==b.beat){before=(i-1)/1000;after=i/1000;break;}}
 room.rows=[gold];engine.swimmers=[];now=base.born+before*1000;engine.time=before;syncWorldEntities(room,.001);
 const a=at(gold,before),b=at(gold,after);engine.hook={x:(a.x+b.x)/2,y:(a.y+b.y)/2};engine.state='sinking';
 now=base.born+after*1000;engine.time=after;syncWorldEntities(room,.001);assert.equal(claims,0);
 engine.hook={x:b.x,y:b.y};syncWorldEntities(room,.001);assert.equal(claims,1,'the actual destination remains catchable');
});

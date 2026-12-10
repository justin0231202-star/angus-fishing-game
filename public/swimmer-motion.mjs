// The original swimming rules, expressed as seeded motion segments. Both the
// server and every viewer can seek to a timestamp without replaying render frames.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const paths=new Map(),MAX_PATHS=64,MAX_AGE=240;
function randomSource(seed){
 let state=(Math.floor(seed*1000000)^0x9e3779b9)>>>0;
 return ()=>{state=(state+0x6d2b79f5)>>>0;let n=Math.imul(state^(state>>>15),1|state);n^=n+Math.imul(n^(n>>>7),61|n);return ((n^(n>>>14))>>>0)/4294967296;};
}
function reflected(x,dir,speed,time,left,right){
 // Allow an offscreen entrance before reflecting at the swimming boundaries.
 const entry=x<left?(left-x)/speed:x>right?(x-right)/speed:0;
 if(entry){if(time<entry)return {x:x+dir*speed*time,dir};time-=entry;x=clamp(x,left,right);}
 const width=right-left,phase=dir===1?x-left:width*2-(x-left),q=((phase+speed*time)%(width*2)+width*2)%(width*2);
 return {x:left+(q<width?q:width*2-q),dir:q<width?1:-1};
}
function pose(segment,time){
 const dt=Math.max(0,time-segment.start);
 if(segment.mode==='super'){
  const jump=segment.beat?Math.min(1,dt/.45):1;
  return {...reflected(segment.x,segment.dir,segment.speed*1.6,dt,.10,.92),y:segment.depth-Math.sin(jump*Math.PI)*.085,
   beat:segment.beat,dashTime:0,jumpAge:segment.beat?dt:1,
   burstBeat:segment.beat-(segment.beat&&dt<.1?1:0)};
 }
 if(segment.mode==='dash')return {x:segment.x+segment.dir*segment.speed*7.5*dt,y:clamp(segment.y+segment.vy*dt,.40,.82),dir:segment.dir,beat:0,dashTime:Math.max(0,segment.dashEnd-time),burstBeat:0};
 return {x:segment.x+segment.dir*segment.speed*dt,y:segment.depth+Math.sin(time*.9+segment.phase)*.013,dir:segment.dir,beat:0,dashTime:0,burstBeat:0};
}
function* normalPath(config,random){
 let {x,dir,speed,depth,phase}=config,time=0,delay=.7+random();
 while(true){
  // The original dash timer runs only while the swimmer is inside the sea.
  const entry=Math.max(0,(dir===1?.04-x:x-.96)/speed),exit=(dir===1?.96-x:x-.04)/speed;
  const wait=entry+delay<=exit?entry+delay:Infinity;
  const glide={mode:'glide',start:time,end:time+wait,x,dir,speed,depth,phase};yield glide;
  if(!Number.isFinite(wait))return;
  let point=pose(glide,glide.end);x=point.x;let y=point.y;time=glide.end;
  const dashEnd=time+.65+random()*.2;let leg=0,vertical=y>.61?-1:1,dashDir=dir,legDuration=.15;
  while(time<dashEnd){
   const segment={mode:'dash',start:time,end:Math.min(dashEnd,time+legDuration),dashEnd,x,y,dir:dashDir,speed,vy:vertical*(.20+leg*.025)};yield segment;
   point=pose(segment,segment.end);x=point.x;y=point.y;time=segment.end;
   if(time<dashEnd){leg++;vertical*=-1;if(leg%2===0)dashDir*=-1;legDuration=.12+random()*.05;}
  }
  depth=y;delay=1.8+random()*2.1;
 }
}
function* superPath(config,random){
 let {x,dir,speed,depth}=config,time=0,beat=0,delay=.5+random()*.7;
 while(true){
  const segment={mode:'super',start:time,end:time+delay,x,dir,speed,depth,beat};yield segment;
  const departure=pose(segment,segment.end);let destination=.12+random()*.78;
  if(Math.abs(destination-departure.x)<.23)destination=clamp(departure.x+(departure.x<.5?.45:-.45),.12,.90);
  time=segment.end;x=destination;depth=.48+random()*.28;dir=random()>.5?1:-1;delay=.5+random()*.55;beat++;
 }
}
export function swimmerPosition(f,age){
 const family=f.form==='gold'||f.form==='blue'?'super':f.form==='ultra'?'ultra':'normal';
 const dir=f.entryDir===1||f.entryDir===-1?f.entryDir:(f.start??.5)<1?1:-1;
 const config={x:dir===1?-.12:1.12,dir,speed:f.speed??.07,depth:f.depth??.54,phase:f.phase??0};
 const time=clamp(age*(f.form==='blue'?4:1),0,MAX_AGE);
 if(family==='ultra')return {...reflected(config.x,dir,config.speed*1.3,time,.06,.94),y:config.depth+Math.sin(time*2+config.phase)*.022,beat:0,dashTime:0,burstBeat:0};
 const key=[family,f.seed??0,dir,config.speed,config.depth,config.phase].join(':');let path=paths.get(key);
 if(!path){
  if(paths.size>=MAX_PATHS)paths.delete(paths.keys().next().value);
  const random=randomSource(f.seed??0);path={segments:[],iterator:(family==='super'?superPath:normalPath)(config,random)};paths.set(key,path);
 }
 while(!path.segments.length||path.segments.at(-1).end<=time)path.segments.push(path.iterator.next().value);
 let lo=0,hi=path.segments.length-1;
 while(lo<hi){const middle=(lo+hi)>>1;if(path.segments[middle].end<=time)lo=middle+1;else hi=middle;}
 return pose(path.segments[lo],time);
}

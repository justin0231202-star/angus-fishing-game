import {SPECIES} from './engine.mjs';
import {swimmerPosition} from './swimmer-motion.mjs';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function seedOf(target,index){
 const key=`${target.kind}:${target.index}:${target.form||target.type||''}:${index}`;
 let n=2166136261;for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619);
 return (n>>>0)/4294967296;
}
function reflect(x,dir=1){const q=((x%2)+2)%2;return {x:.09+.82*(q<=1?q:2-q),dir:dir*(q<=1?1:-1)};}

// Seekable aquarium-only poses reuse the live swimmers' movement solver. They
// never update the fishing world, accounts, rewards or permanent specimens.
export function aquariumPose(target,index,time,reduced=false){
 const seed=seedOf(target,index),phase=seed*Math.PI*2,t=Math.max(0,time),depth=.28+(index%3)*.22;
 const base={alpha:1,angle:Math.sin(t*1.6+phase)*.035,scaleX:1,scaleY:1,burst:0,trail:0,seed,phase,mode:'glide'};
 if(reduced){return {...base,...reflect(seed*2+t*.012),y:depth+Math.sin(t*.7+phase)*.012,angle:0};}
 if(target.kind==='swimmer'){
  const age=t%40+4+seed*3,config={form:target.form,seed:seed*1000,entryDir:index%2?-1:1,speed:.055+seed*.026,depth:.46+seed*.2,phase};
  const p=swimmerPosition(config,age),fold=reflect(p.x,p.dir),superForm=['gold','blue'].includes(target.form);
  const beat=(t+seed*3)%(target.form==='blue'?2.4:3.8),burst=superForm&&beat<.85?1-beat/.85:0;
  return {...base,x:superForm?.09+.82*p.x:fold.x,y:clamp(.2+(p.y-.4)*1.5,.17,.8),dir:superForm?p.dir:fold.dir,
   alpha:target.form==='ultra'?.24+(Math.sin(t*3+phase)+1)*.34:1,
   angle:Math.sin(t*4+phase)*.06,burst,trail:superForm?.55:p.dashTime>0?1:0,beat:p.beat,
   mode:superForm?'teleport':target.form==='ultra'?'phase':p.dashTime>0?'zigzag':'glide',
   scaleX:1+Math.sin(t*(p.dashTime>0?14:5)+phase)*.025,scaleY:1-Math.sin(t*5+phase)*.025};
 }
 if(target.kind==='visitor'){
  const cycle=(t+seed*8)%9,p=cycle/9,fast=target.index===1;
  const movement=reflect(seed*2+t*(fast?.17:.018));
  return {...base,...movement,y:.14+Math.sin(t*3+phase)*.01,angle:Math.sin(t*3+phase)*.055,
   mode:fast?'speedboat':'net',net:!fast&&p>.36&&p<.75?Math.sin((p-.36)/.39*Math.PI):0,trail:fast?.7:0};
 }
 if(target.kind==='special'){
  const beat=(t+seed*8)%8;
  return {...base,...reflect(seed*2+t*.016),y:.32+Math.sin(t*1.4+phase)*.06,
   mode:target.type==='jiarong'?'repulse':'flame',burst:beat<1.5?1-beat/1.5:0,angle:Math.sin(t*2+phase)*.06};
 }
 const species=SPECIES[target.index],range=species?.speed||[.019,.045],speed=range[0]+(range[1]-range[0])*seed;
 const floor=species?.depth?.[0]>=.78,body=Math.sin(t*(2.4+speed*22)+phase);
 return {...base,...reflect(seed*2+t*speed),y:(floor?.83:depth)+Math.sin(t*(floor?.8:1.4)+phase)*(floor?.008:.028),
  angle:body*(floor?.04:.055),scaleX:1+body*.035,scaleY:1-body*.025,trail:speed>.12?.35:0,speed,mode:floor?'bottom':'swim'};
}

export function aquariumPoses(occupants,time,reduced=false){
 const poses=occupants.slice(0,12).map((entry,i)=>aquariumPose(entry.target,i,time,reduced));
 if(reduced)return poses;
 const bursts=poses.filter(p=>p.burst>0&&['teleport','repulse'].includes(p.mode)).slice(0,3);
 return poses.map((p,i)=>{
  if(occupants[i].target.kind!=='fish'||!bursts.length)return p;
  const source=bursts.reduce((a,b)=>a.burst>b.burst?a:b),flight=Math.sin((1-source.burst)*Math.PI);
  return {...p,y:Math.max(.1,p.y-flight*.22),angle:p.angle+flight*(i%2?-.4:.4),lift:flight};
 });
}

export const CAPTURE_REVEAL_TIME=4.75,CAPTURE_RESULT_HOLD=.9;
export function capturePhase(time,state,reduced=false){
 const t=Math.max(0,time),shakes=state.ball?.style==='master'?1:3,ready=reduced?1.65:shakes===1?2.7:CAPTURE_REVEAL_TIME;
 const revealAt=Math.max(ready,state.resultAt??ready),reveal=!!state.result&&t>=revealAt;
 const elapsed=Math.max(0,t-revealAt),readyDone=(state.result||state.failed)&&t>=revealAt+CAPTURE_RESULT_HOLD;
 if(reveal)return {phase:state.result.success?'success':'escape',revealAt,elapsed,done:!!readyDone,angle:0,led:state.result.success?Math.max(0,1-elapsed):0,shake:0};
 if(reduced)return {phase:'waiting',revealAt,elapsed:0,done:!!readyDone,angle:0,led:.3,shake:0};
 if(t<.65)return {phase:'throw',progress:t/.65,done:false,led:0,angle:0,shake:0};
 if(t<1.15)return {phase:'absorb',progress:(t-.65)/.5,done:false,led:1,angle:0,shake:0};
 if(t<1.95)return {phase:'drop',progress:(t-1.15)/.8,done:false,led:.2,angle:0,shake:0};
 const local=t-2.05,shake=Math.floor(local/.9),p=(local-shake*.9)/.56,active=shake>=0&&shake<shakes&&p>=0&&p<=1;
 const motion=active?Math.sin(p*Math.PI*2)*Math.sin(p*Math.PI):0;
 return {phase:active?'shake':'waiting',angle:motion*.31,led:active?.25+Math.sin(p*Math.PI)*.75:(t>=ready?.18+.12*Math.sin(t*2):.08),shake:active?shake+1:0,done:!!readyDone,revealAt,elapsed:0};
}

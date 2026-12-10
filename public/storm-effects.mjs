import {SPECIES,SWIMMERS} from './engine.mjs';
const TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));

// All effects are bounded, time-driven paths. No per-frame particle spawning,
// blur filters, asset downloads or repeated full-screen flashes.
export class StormEffects {
  constructor(renderer,{canvas=()=>document.createElement('canvas')}={}){this.r=renderer;this.canvas=canvas;this.struck=null;this.bolts=[];this.palette=null;}
  clear(){this.struck=null;this.bolts=[];}
  cache(){
    const {ctx,w:W,h:H}=this.r;
    if(this.palette?.w===W&&this.palette.h===H)return;
    const shade=ctx.createLinearGradient(0,0,0,H);
    shade.addColorStop(0,'#070f25ee');shade.addColorStop(.32,'#142b4bc5');shade.addColorStop(1,'#0b334e30');
    const water=ctx.createLinearGradient(0,H*.05,0,H*.35);
    water.addColorStop(0,'#f4ffff');water.addColorStop(.4,'#9af4ffdc');water.addColorStop(1,'#38a5d62b');
    this.palette={w:W,h:H,shade,water};
    if(!this.cloud){
      this.cloud=this.canvas();this.cloud.width=320;this.cloud.height=160;const c=this.cloud.getContext('2d');
      for(let i=0;i<5;i++){const x=42+i*58,y=74+Math.sin(i*2.4)*14,g=c.createRadialGradient(x,y,8,x,y,72);g.addColorStop(0,'#0a1528fa');g.addColorStop(.55,'#111e35d9');g.addColorStop(1,'#1c315200');c.fillStyle=g;c.fillRect(x-72,y-72,144,144);}
      this.glow=this.canvas();this.glow.width=this.glow.height=160;const g=this.glow.getContext('2d'),light=g.createRadialGradient(80,80,2,80,80,80);light.addColorStop(0,'#e6ffffde');light.addColorStop(.25,'#78ddff80');light.addColorStop(1,'#328cff00');g.fillStyle=light;g.fillRect(0,0,160,160);
    }
  }
  path(x1,y1,x2,y2,seed,steps=9){
    const points=[[x1,y1]];
    for(let i=1;i<steps;i++){const p=i/steps,j=Math.sin(i*2.3+seed)*Math.sin(p*Math.PI)*.024;points.push([x1+(x2-x1)*p+j,y1+(y2-y1)*p+j*.3]);}
    points.push([x2,y2]);return points;
  }
  bolt(points,alpha,width=2){
    if(alpha<=0)return;const {ctx,w:W,h:H}=this.r;
    ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x*W,y*H):ctx.moveTo(x*W,y*H));
    ctx.lineJoin='round';ctx.lineCap='round';
    for(const [color,size,opacity] of [['#278ff6',width*5,.16],['#62eaff',width*2.1,.7],['#f2ffff',width,1]]){ctx.globalAlpha=alpha*opacity;ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();}
    ctx.globalAlpha=1;
  }
  shake(){const {engine:e,reduced}=this.r;return reduced||!e.stormTime||e.stormFailed?0:Math.sin(e.stormElapsed*62)*2.5*clamp(1-e.stormElapsed/.45);}
  draw(foreground){
    const r=this.r,{engine:e,ctx,w:W,h:H,reduced}=r,charge=e.stormCharge,active=e.stormTime>0;
    if(!charge&&!active&&!e.monsterTime){if(this.struck)this.clear();return;}
    this.cache();ctx.save();
    const amount=charge?.elapsed!==undefined?clamp(.22+charge.elapsed/.8):active?clamp(e.stormTime/1.2):1;
    if(!foreground){
      ctx.globalAlpha=amount;ctx.fillStyle=this.palette.shade;ctx.fillRect(0,0,W,H);
      // Small cached cloud sprites supply soft edges without runtime blur filters.
      for(let i=0;i<6;i++){const x=(((i*.23+e.time*.012)%1.6)-.3)*W;ctx.drawImage(this.cloud,x-W*.22,-H*.09+(i%2)*H*.022,W*.48,H*.28);}
      ctx.restore();return;
    }
    if(!reduced){
      ctx.globalAlpha=.28*amount;ctx.strokeStyle='#b1dfff';ctx.lineWidth=1.1;ctx.beginPath();
      for(let i=0;i<40;i++){const x=((i*.173+e.time*.20)%1)*W,y=((i*.127+e.time*.62)%1)*H;ctx.moveTo(x,y);ctx.lineTo(x-7,y+18);}ctx.stroke();ctx.globalAlpha=1;
    }
    if(charge){this.charging(charge.elapsed);ctx.restore();return;}
    if(!active){ctx.restore();return;}
    if(this.struck!==e.struck){
      this.struck=e.struck;const center=e.stormCenter??.5;
      this.main=this.path(center+.05,0,center,e.stormFailed?.23:.31,5,12);
      this.bolts=e.struck.slice(0,19).map((t,i)=>this.path(center,.31,t.x,t.y,i*2.3));
    }
    const t=e.stormElapsed,center=e.stormCenter??.5;
    if(t<1.3){
      const alpha=reduced?.45*clamp(1-t/1.3):clamp(1-t/1.1);
      ctx.globalAlpha=alpha*.6;ctx.drawImage(this.glow,center*W-W*.15,H*.31-H*.23,W*.30,H*.46);ctx.globalAlpha=1;
      this.bolt(this.main,alpha,5);
      if(!e.stormFailed)for(let i=0;i<this.bolts.length;i++)this.bolt(this.bolts[i],alpha*.85,1.8);
    }
    if(!e.stormFailed){
      this.waterImpact(t,center);
      for(let i=0;i<Math.min(e.struck.length,19);i++)this.victim(e.struck[i],i,t);
      this.receipt(t,e.stormSummary);
    }
    ctx.restore();
  }
  charging(t){
    const {ctx,w:W,h:H,reduced,engine:e}=this.r,x=W*.5,y=H*.105,fade=clamp(t/.35),slow=e.stormCharge.status==='retry';
    ctx.strokeStyle=slow?'#dfc18b':'#88edff';ctx.lineWidth=2;
    for(let i=0;i<(reduced?1:3);i++){
      const phase=(t*.25+i/3)%1,radius=20+(1-phase)*75;
      ctx.globalAlpha=fade*(.2+phase*.45);ctx.beginPath();ctx.ellipse(x,y,radius,radius*.24,-.15,0,TAU);ctx.stroke();
    }
    if(!reduced){ctx.fillStyle='#d8fbff';for(let i=0;i<12;i++){const a=t*1.5+i*TAU/12,q=(t*.5+i/12)%1;ctx.globalAlpha=(1-q)*fade*.8;ctx.beginPath();ctx.arc(x+Math.cos(a)*(20+q*110),y+Math.sin(a)*(8+q*25),1.7,0,TAU);ctx.fill();}}
    ctx.globalAlpha=.85;ctx.fillStyle=slow?'#ffe3ab':'#d8faff';ctx.font=`700 ${W===720?19:15}px system-ui`;ctx.textAlign='center';ctx.fillText(slow?'雷雲等待重試':t>4?'蓄力中 · 等待回應':'雷 能 匯 聚',x,y+50);
  }
  waterImpact(t,center){
    if(t>2.5)return;const {ctx,w:W,h:H,reduced}=this.r,p=clamp(t/2.5),x=center*W,y=H*.31;
    ctx.save();ctx.globalAlpha=(1-p)*.8;ctx.strokeStyle='#c9fbff';ctx.lineWidth=3*(1-p)+1;
    for(let i=0;i<2;i++){ctx.beginPath();ctx.ellipse(x,y+5,12+Math.min(1,p*2+i*.15)*W*.58,4+p*H*.08,0,0,TAU);ctx.stroke();}
    if(!reduced){
      ctx.fillStyle=this.palette.water;
      for(let i=0;i<5;i++){
        const q=clamp((t-i*.055)/1.5),height=Math.sin(q*Math.PI)*H*(i===2?.29:.17),cx=x+(i-2)*W*.14,width=(16+q*28)*(i===2?1.25:1);
        ctx.globalAlpha=(1-q)*.85;ctx.beginPath();ctx.moveTo(cx-width,y);ctx.quadraticCurveTo(cx-width*.3,y-height*.5,cx-7,y-height);ctx.quadraticCurveTo(cx,y-height-10,cx+8,y-height);ctx.quadraticCurveTo(cx+width*.3,y-height*.5,cx+width,y);ctx.closePath();ctx.fill();
      }
      ctx.fillStyle='#d7fcff';ctx.globalAlpha=clamp(1-t/1.9)*.85;
      for(let i=0;i<40;i++){const speed=50+(i%7)*28,a=i*2.399,dx=Math.cos(a)*speed*t,dy=-Math.abs(Math.sin(a))*speed*t*1.4+110*t*t;ctx.beginPath();ctx.ellipse(x+dx,y+dy,1.5+i%2,3+i%3,-a,0,TAU);ctx.fill();}
    }ctx.restore();
  }
  victim(target,index,time){
    const {ctx,w:W,h:H,reduced}=this.r,t=Math.max(0,time-index*.012);if(t>2.7)return;
    const p=clamp((t-.25)/2.15),fade=1-clamp((p-.62)/.38),x=target.x*W,y=target.y*H;
    const dx=reduced?0:Math.sin(index*2.4)*W*.13*p,dy=reduced?-p*14:(H*.34-y)*p-Math.sin(p*Math.PI)*H*.58;
    let sprite,width;
    if(target.kind==='swimmer'){sprite=this.r.swimmerArtwork(target)[target.index+2];width=SWIMMERS[target.index].size;}
    else if(target.kind==='visitor'){sprite=this.r.assets.npcBoats[target.index];width=88;}
    else{sprite=this.r.assets.fish[target.index];const species=SPECIES[target.index];width=species.size*(.93+(target.weight||species.weight[0])/species.weight[1]*.18);}
    if(!sprite)return;
    const shock=clamp(1-t/.6),jitter=reduced?0:Math.sin(t*85+index)*shock*2;
    ctx.save();
    if(shock){
      ctx.globalAlpha=shock*.7;ctx.strokeStyle='#a8f8ff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,width*.45+t*55,width*.3+t*35,0,0,TAU);ctx.stroke();
      if(!reduced){ctx.beginPath();for(let i=0;i<6;i++){const a=i*TAU/6+index;ctx.moveTo(x+Math.cos(a)*width*.4,y+Math.sin(a)*width*.3);ctx.lineTo(x+Math.cos(a)*(width*.6+t*45),y+Math.sin(a)*(width*.5+t*40));}ctx.stroke();}
    }
    this.r.sprite(sprite,x+dx+jitter,y+dy,width,-1,reduced?0:p*(index%2?3.8:-3.8),fade);
    if(!reduced&&p>.03&&p<.65){
      ctx.globalAlpha=fade*.55;ctx.strokeStyle='#aff7ff';ctx.lineWidth=1.6;ctx.beginPath();
      for(let i=-1;i<=1;i++){ctx.moveTo(x+dx+i*12,y+dy+25);ctx.lineTo(x+dx+i*15-dx*.08,y+dy+45+(i+1)*5);}ctx.stroke();
    }
    ctx.restore();
  }
  receipt(t,summary){
    if(!summary||!summary.count||t<.6||t>3.5)return;
    const {ctx,w:W,h:H,reduced}=this.r,fade=clamp((t-.6)/.3)*clamp((3.5-t)/.65),x=W/2,y=H*.15-(reduced?0:clamp((t-.6)/.25)*6),points=summary.points;
    ctx.save();ctx.globalAlpha=fade;ctx.translate(x,y);ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#0b2943';ctx.lineWidth=6;
    const label=`雷霆連鎖 × ${summary.count}`;ctx.font=`900 ${W===720?26:23}px system-ui`;ctx.strokeText(label,0,0);ctx.fillStyle='#c7fbff';ctx.fillText(label,0,0);
    const reward=`${points>=0?'+':''}${points.toLocaleString()} Token`;ctx.font=`900 ${W===720?34:32}px system-ui`;ctx.strokeText(reward,0,38);ctx.fillStyle=points>=0?'#ffe399':'#ffbea6';ctx.fillText(reward,0,38);ctx.restore();
  }
}

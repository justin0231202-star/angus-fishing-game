import {SPECIES,clamp} from './engine.mjs';
const TAU=Math.PI*2;
const unit=n=>clamp(n,0,1);

export function drawDepthCharge(ctx,retry=false){
    ctx.fillStyle='#254d62';ctx.strokeStyle='#a7e9ed';ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(-10,-13);ctx.lineTo(-21,-26);ctx.lineTo(21,-26);ctx.lineTo(10,-13);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.ellipse(0,2,15,22,0,0,TAU);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ffc56e';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-13,-3);ctx.lineTo(13,-3);ctx.stroke();
    ctx.fillStyle=retry?'#ffba66':'#d5ffec';ctx.beginPath();ctx.arc(0,10,3.5,0,TAU);ctx.fill();
}

// Fixed geometry and cached light textures keep the blast independent of FPS.
export class BombEffects {
  constructor(renderer,{canvas=()=>document.createElement('canvas')}={}){this.r=renderer;this.canvas=canvas;this.palette=null;}
  cache(){
    const {ctx,w:W,h:H}=this.r;
    if(this.palette?.w===W&&this.palette.h===H)return;
    const water=ctx.createLinearGradient(0,H*.04,0,H*.88);
    water.addColorStop(0,'#f2ffff');water.addColorStop(.32,'#c4fbffed');water.addColorStop(.6,'#54dbf3b0');water.addColorStop(1,'#2782c000');
    this.palette={w:W,h:H,water};
    if(!this.glow){
      this.glow=this.canvas();this.glow.width=this.glow.height=192;const c=this.glow.getContext('2d'),g=c.createRadialGradient(96,96,1,96,96,96);
      g.addColorStop(0,'#fffbe4');g.addColorStop(.12,'#ffe1a9ee');g.addColorStop(.34,'#7cecff90');g.addColorStop(1,'#1784cf00');c.fillStyle=g;c.fillRect(0,0,192,192);
    }
  }
  shake(){const {engine:e,reduced}=this.r,t=e.bombEffect?.time;return reduced||t===undefined?0:Math.sin(t*56)*3*unit(1-t/.45);}
  draw(foreground){
    const {engine:e,ctx,w:W,h:H,reduced}=this.r,charge=e.bombCharge,b=e.bombEffect;
    if(!charge&&!b)return;this.cache();ctx.save();
    if(charge){if(foreground)this.drop(charge);ctx.restore();return;}
    const t=b.time,x=b.x*W,y=H*.84,fade=unit(1-t/1.45);
    if(!foreground){
      ctx.globalAlpha=fade*(reduced?.35:.8);const size=(.18+unit(t/.8)*1.05)*W;
      ctx.drawImage(this.glow,x-size/2,y-size*.36,size,size*.72);
      ctx.strokeStyle='#c7fcff';
      for(let i=0;i<(reduced?1:4);i++){
        const p=unit((t-i*.075)/1.25);if(!p)continue;
        ctx.globalAlpha=(1-p)*.65;ctx.lineWidth=(1-p)*5+1;ctx.beginPath();ctx.ellipse(x,y,18+p*W*.95,10+p*H*.65,0,0,TAU);ctx.stroke();
      }
      ctx.restore();return;
    }
    this.plume(t,b.x);
    for(let i=0;i<Math.min(32,b.targets.length);i++)this.victim(b.targets[i],i,t);
    this.receipt(b);ctx.restore();
  }
  drop(c){
    const {ctx,w:W,h:H,reduced}=this.r,t=c.elapsed,p=unit(t/.9),x=c.x*W,y=H*(.25+.59*(1-Math.pow(1-p,1.7))),waiting=p>=1;
    ctx.globalAlpha=.35;const radius=40+(waiting?Math.sin(t*3)*4:p*18);ctx.drawImage(this.glow,x-radius,y-radius,radius*2,radius*2);ctx.globalAlpha=1;
    ctx.save();ctx.translate(x,y);ctx.rotate(reduced?0:Math.sin(p*Math.PI)*.25);
    drawDepthCharge(ctx,c.status==='retry');ctx.restore();
    ctx.strokeStyle='#c5fcff';ctx.lineWidth=1.6;
    if(!reduced)for(let i=0;i<12;i++){const q=(t*.8+i/12)%1;ctx.globalAlpha=(1-q)*.6;ctx.beginPath();ctx.arc(x+Math.sin(i*2.4)*18,y-24-q*H*.18,2+q*5,0,TAU);ctx.stroke();}
    if(waiting){
      for(let i=0;i<(reduced?1:3);i++){const q=(t*.45+i/3)%1;ctx.globalAlpha=(1-q)*.6;ctx.beginPath();ctx.ellipse(x,y,24+q*70,10+q*26,0,0,TAU);ctx.stroke();}
      ctx.globalAlpha=1;ctx.textAlign='center';ctx.font=`700 ${W===720?19:15}px system-ui`;ctx.fillStyle='#e9ffff';ctx.strokeStyle='#123c52';ctx.lineWidth=4;
      const label=c.status==='retry'?'點「重試炸彈」確認結果':t>4?'引信待命 · 等待回應':'深海引爆準備';ctx.strokeText(label,x,y-45);ctx.fillText(label,x,y-45);
    }
  }
  plume(t,center){
    if(t>2.8)return;const {ctx,w:W,h:H,reduced}=this.r,x=center*W,surface=H*.31,p=unit(t/2.8);
    ctx.strokeStyle='#d8fdff';ctx.lineWidth=3;
    for(let i=0;i<(reduced?1:3);i++){const q=unit((t-i*.1)/1.8);ctx.globalAlpha=(1-q)*.85;ctx.beginPath();ctx.ellipse(x,surface,15+q*W*.72,4+q*H*.08,0,0,TAU);ctx.stroke();}
    ctx.fillStyle=this.palette.water;
    for(let i=0;i<(reduced?1:5);i++){
      const n=reduced?0:i-2,age=Math.max(0,t-Math.abs(n)*.055),rise=unit(age/.28),fall=unit((age-.65)/1.75);
      const height=H*(n===0?.78:.22)*(1-Math.pow(1-rise,3))*(1-fall),base=n===0?H*.86:surface,cx=x+n*W*.10,width=(n===0?34:15)+age*17;
      ctx.globalAlpha=(1-fall)*(reduced?.35:.85);ctx.beginPath();ctx.moveTo(cx-width,base);ctx.quadraticCurveTo(cx-width*.35,base-height*.65,cx-6,base-height);ctx.quadraticCurveTo(cx,base-height-14,cx+7,base-height);ctx.quadraticCurveTo(cx+width*.35,base-height*.65,cx+width,base);ctx.closePath();ctx.fill();
    }
    if(!reduced){
      ctx.fillStyle='#c9faff';ctx.globalAlpha=unit(1-t/2.4)*.85;
      for(let i=0;i<48;i++){const a=i*2.399,speed=65+(i%8)*27,dx=Math.cos(a)*speed*t,dy=-Math.abs(Math.sin(a))*speed*t*1.55+130*t*t;ctx.beginPath();ctx.ellipse(x+dx,surface+dy,1.5+i%3,3+i%5,-a,0,TAU);ctx.fill();}
      ctx.strokeStyle='#f1ffff';ctx.lineWidth=1.5;ctx.globalAlpha=unit(1-t/.7)*.6;ctx.beginPath();
      for(let i=0;i<16;i++){const a=i*TAU/16,r=30+t*350;ctx.moveTo(x+Math.cos(a)*r,H*.65+Math.sin(a)*r*.55);ctx.lineTo(x+Math.cos(a)*(r+35),H*.65+Math.sin(a)*(r+35)*.55);}ctx.stroke();
    }
    ctx.globalAlpha=(1-p)*.7;ctx.strokeStyle='#b4faff';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,surface,24+p*W*.48,5+p*18,0,0,TAU);ctx.stroke();
  }
  victim(target,index,time){
    const {assets,ctx,w:W,h:H,reduced}=this.r,t=Math.max(0,time-index*.008),p=unit(t/2.7),fade=unit((1-p)/.3);
    if(!fade)return;let sprite,width=48;
    if(target.kind==='fish'||target.kind==='monster'){sprite=assets.fish[target.index];width=Math.min(140,SPECIES[target.index].size);}
    else if(target.kind==='swimmer'){sprite=this.r.swimmerArtwork(target)[target.index+2];width=80;}
    else if(target.kind==='visitor'){sprite=assets.npcBoats[target.index];width=78;}
    else if(target.kind==='junk')sprite=assets.junk[target.index];else if(target.kind==='treasure')sprite=assets.chests[0];else if(target.kind==='map')sprite=assets.map;else if(target.kind==='dragonball')sprite=assets.dragonBalls[target.index];
    if(!sprite)return;
    const dx=reduced?0:Math.sin(index*2.4)*W*.25*p,dy=reduced?-p*14:(H*.25-(target.y??.65)*H)*p-Math.sin(p*Math.PI)*H*.64;
    const x=(target.x??.5)*W+dx,y=(target.y??.65)*H+dy;
    this.r.sprite(sprite,x,y,width,-1,reduced?0:p*(index%2?6:-6),fade);
    if(!reduced&&p<.65){ctx.globalAlpha=fade*.5;ctx.strokeStyle='#d7fbff';ctx.lineWidth=1.6;ctx.beginPath();for(let k=-1;k<=1;k++){ctx.moveTo(x+k*10,y+20);ctx.lineTo(x+k*13-dx*.07,y+42+k*6);}ctx.stroke();}
  }
  receipt(b){
    const {ctx,w:W,h:H,reduced}=this.r,t=b.time;if(t<.4||t>3.6)return;
    ctx.save();ctx.globalAlpha=unit((t-.4)/.25)*unit((3.6-t)/.65);ctx.translate(W*.5,H*.13-(reduced?0:unit((t-.4)/.3)*7));ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#102c49';ctx.lineWidth=6;
    ctx.font=`900 ${W===720?25:23}px system-ui`;const label=`深 海 爆 破  × ${b.targets.length}`;ctx.strokeText(label,0,0);ctx.fillStyle='#c5faff';ctx.fillText(label,0,0);
    ctx.font=`900 ${W===720?34:32}px system-ui`;const reward=`${b.points>=0?'+':''}${b.points.toLocaleString()} Token`;ctx.strokeText(reward,0,38);ctx.fillStyle=b.points>=0?'#ffe2a0':'#ffb79f';ctx.fillText(reward,0,38);ctx.restore();
  }
}

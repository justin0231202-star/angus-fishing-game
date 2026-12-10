import {nuclearSprite} from './nuclear-art.mjs';
import {drawStockBottle} from './stock-bottle-art.mjs';
import {graphicsMode,canvasResolution,effectDetail} from './graphics-quality.mjs';
import {drawSignature} from './pet-signatures.mjs';
import {hostileArt} from './hostile-art.mjs';
import {hostileState} from './hostile-rules.mjs';
import {drawPlayerHealth} from './player-combat.mjs';
import {drawCachedLabel} from './render-cache.mjs';
import {drawJourneyRod} from './journey-costumes.mjs';
import {drawRoomPets,drawReleasedPets} from './pet-art.mjs';
import {isAxe} from './axe-rules.mjs';
import {drawSkillEffects} from './skill-effects.mjs';
import {boatArt,drawPremiumBoat,drawPremiumRod,drawPremiumHook} from './premium-render.mjs';
import {StormEffects} from './storm-effects.mjs';
import {BombEffects} from './bomb-effects.mjs';
import {drawAvatar,hasWardrobe} from './wardrobe.mjs';
import {shopItem} from './catalog.mjs';
import {MAP_SCENES,isMap,SPECIES,SWIMMERS,MONSTER_INDEX,isUltra,isDragonBall,JUNK_TYPES,TREASURE,clamp,isSwimmer,isJunk,isPenalty,isTreasure,isBlue,swimmerForm} from './engine.mjs';
export class GameRenderer {
  constructor(canvas,engine,assets){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.engine=engine;this.assets=assets;this.w=1200;this.h=620;this.particles=[];this.motionReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.qualityId='standard';this.quality=graphicsMode(this.qualityId);this.reduced=this.motionReduced;this.resize();this.stormEffects=new StormEffects(this);this.bombEffects=new BombEffects(this);}
  setQuality(id){this.qualityId=id;this.quality=graphicsMode(id);this.reduced=this.motionReduced||id==='power';this.particles.length=Math.min(this.particles.length,this.quality.particles);this.resize();this.needsRedraw=true;}
  simpleEffect(owner,x){return this.reduced||effectDetail(this.qualityId,owner,this.engine.playerId,x,this.engine.boat.x);}
  remoteBoats(){
    const ctx=this.ctx,W=this.w,H=this.h;
    for(const p of this.engine.remotePlayers||[]){
      const active=['bite','fight'].includes(p.state),pose=active?1:p.state==='landing'?2:0,skin=shopItem(p.equipment?.boat),art=boatArt(this.assets,skin,pose),width=Math.min(W===720?194:204,H*.33)*.5,height=width*art.height/art.width,x=p.drawX*W,y=H*.337;
      ctx.save();ctx.translate(x,y);if(skin?.premium){drawPremiumBoat(ctx,this.assets,skin,p.equipment,width);}else if((hasWardrobe(p.equipment)||skin?.customHull)&&this.assets.wardrobe){const hull=skin?this.assets.emptyShopBoats[skin.art]:this.assets.emptyBoats[pose];ctx.drawImage(hull,-width/2,-width*hull.height/hull.width,width,width*hull.height/hull.width);drawAvatar(ctx,this.assets,p.equipment,0,0,width);}else ctx.drawImage(art,-width/2,-height,width,height);ctx.restore();
      const tx=x+width*.7,ty=y-height*.8;
      ctx.save();const remoteRod=shopItem(p.equipment?.rod);if(remoteRod?.journey)drawJourneyRod(ctx,this.assets,remoteRod,x+width*.15,y-height*.5,tx,ty);else{ctx.strokeStyle='#52787b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+width*.15,y-height*.5);ctx.quadraticCurveTo(tx-10,ty-25,tx,ty);ctx.stroke();}
      if(['casting','sinking','bite','fight','landing'].includes(p.state)){ctx.strokeStyle='#96fff2';ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(p.hookX*W,p.hookY*H);ctx.stroke();this.hook(p.hookX*W,p.hookY*H,.65,p.equipment);}
      ctx.font='bold 13px system-ui';ctx.textAlign='center';const nameHeight=skin?.customHull?Math.max(height,width*1.1):height;const label=p.name+(p.isBot?' · 機器人':active?' · 收線中':''),labelWidth=ctx.measureText(label).width+16;ctx.fillStyle=p.isBot?'#544369ee':'#123d48dd';ctx.fillRect(x-labelWidth/2,y-nameHeight-26,labelWidth,21);ctx.fillStyle=p.isBot?'#f4deff':'#b9fff0';ctx.fillText(label,x,y-nameHeight-11);ctx.restore();drawPlayerHealth(ctx,x,y-nameHeight-44,p.hp,p.maxHp);
      if(p.isBot&&p.state==='landing'){const px=p.hookX*W,py=p.hookY*H;this.fish(p.fishIndex,px,py,40,-1,-Math.sin(p.landing*Math.PI)*.5,1-p.landing*.3);}
    }
  }
  resize(){
    const r=this.canvas.getBoundingClientRect(),w=r.width<600?720:1200,h=w*r.height/Math.max(1,r.width),resolution=canvasResolution(r.width,r.height,devicePixelRatio||1,this.qualityId),{width,height}=resolution;
    if(this.canvas.width===width&&this.canvas.height===height&&this.w===w&&this.h===h)return;
    this.w=w;this.h=h;this.canvas.width=width;this.canvas.height=height;
    this.ctx.setTransform(width/w,0,0,height/h,0,0);this.background=null;this.needsRedraw=true;
  }
  drawBackground(){
    const e=this.engine,W=this.w,H=this.h,bg=this.assets.scenes?.[e.realm]||(e.realm==='hell'?this.assets.hellBackground:this.assets.background);
    if(this.background?.image!==bg){
      const canvas=document.createElement('canvas');canvas.width=this.canvas.width;canvas.height=this.canvas.height;
      const ctx=canvas.getContext('2d');ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      const cut=Math.round(bg.naturalHeight*(MAP_SCENES.find(s=>s.id===e.realm)?.waterline||.264));
      ctx.drawImage(bg,0,0,bg.naturalWidth,cut,0,0,W,H*.30);
      ctx.drawImage(bg,0,cut,bg.naturalWidth,bg.naturalHeight-cut,0,H*.30,W,H*.70);
      // Keep only the current scene; travel/resize replaces the old bitmap.
      this.background={image:bg,canvas};
    }
    this.ctx.drawImage(this.background.canvas,0,0,W,H);
  }
  burst(x,y,color='#d6ffff',count=20){if(this.reduced)return;for(let i=0,n=Math.min(Math.ceil(count*this.quality.scale),this.quality.particles-this.particles.length);i<n;i++)this.particles.push({x:x*this.w,y:y*this.h,vx:(Math.random()-.5)*180,vy:-50-Math.random()*180,life:.6+Math.random()*.5,max:1.1,color,size:2+Math.random()*3});}
  sprite(sprite,x,y,width,dir=-1,angle=0,alpha=1){
    const height=width*sprite.height/sprite.width;
    const ctx=this.ctx;ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(dir===1?-1:1,1);ctx.globalAlpha=alpha;
    ctx.drawImage(sprite,-width/2,-height/2,width,height);ctx.restore();
  }
  fish(index,x,y,width,dir=-1,angle=0,alpha=1){
    const ctx=this.ctx;ctx.save();if(index===MONSTER_INDEX){ctx.shadowColor='#6cedff';ctx.shadowBlur=this.quality.glow?(20):0;}
    if(SPECIES[index].king){ctx.shadowColor='#ffdf80';ctx.shadowBlur=this.quality.glow?(14):0;}
    if(index===11){ctx.shadowColor='#ffcf4d';ctx.shadowBlur=this.quality.glow?(12):0;}
    if(SPECIES[index].id==='lanternfish'){ctx.shadowColor='#80ebff';ctx.shadowBlur=this.quality.glow?(16):0;}
    this.sprite(this.assets.fish[index],x,y,width,SPECIES[index].faceRight?-dir:dir,angle,alpha);ctx.restore();
    if(SPECIES[index].king){ctx.save();ctx.globalAlpha=alpha;ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2b3';ctx.shadowColor='#142e40';ctx.shadowBlur=this.quality.glow?(5):0;ctx.fillText('♛ '+SPECIES[index].name,x,y-width*this.assets.fish[index].height/this.assets.fish[index].width/2-9);ctx.restore();}
  }
  swimmer(guest){
    const t=this.engine.time,ctx=this.ctx,form=swimmerForm(guest),blue=isBlue(guest),ultra=isUltra(guest),sprite=this.swimmerArtwork(guest)[guest.index],width=SWIMMERS[guest.index].size;
    const x=guest.x*this.w,y=guest.y*this.h;
    if(form!=='normal'){
      ctx.save();const glow=ctx.createRadialGradient(x,y,10,x,y,100);glow.addColorStop(0,ultra?'#eae9ff80':blue?'#52dfff85':'#ffdd7480');glow.addColorStop(1,ultra?'#eae9ff00':blue?'#259eff00':'#ffd35900');ctx.fillStyle=glow;ctx.fillRect(x-100,y-100,200,200);
      if(!this.reduced){ctx.strokeStyle=blue?'#c3faff':'#ffe88a';ctx.lineWidth=3;for(const point of guest.flashes){const p=clamp((t-point.time)/.36,0,1);ctx.globalAlpha=(1-p)*.7;ctx.beginPath();ctx.ellipse(point.x*this.w,point.y*this.h,20+p*35,45*(1-p)+8,0,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=.5;ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x-45+i*44,y+25);ctx.lineTo(x-54+i*44,y-7);ctx.lineTo(x-44+i*44,y-36);ctx.stroke();}}
      ctx.restore();
    }
    if(!this.reduced&&guest!==this.engine.target&&guest.trail.length){
      for(let i=0;i<guest.trail.length;i+=3){const point=guest.trail[i];this.sprite(sprite,point.x*this.w,point.y*this.h,width,point.dir,0,.10*(1-(t-point.time)/.3));}
      ctx.save();ctx.strokeStyle='#cdffff';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';
      ctx.globalAlpha=guest.dashTime>0?.7:.3;ctx.shadowColor='#77f5ff';ctx.shadowBlur=this.quality.glow?(8):0;
      ctx.beginPath();guest.trail.forEach((point,i)=>{if(i===0)ctx.moveTo(point.x*this.w,point.y*this.h+width*.23);else ctx.lineTo(point.x*this.w,point.y*this.h+width*.23);});
      ctx.lineTo(x,y+width*.23);ctx.stroke();ctx.restore();
    }
    this.sprite(sprite,x,y,width,guest.dir,this.reduced?0:Math.sin(t*4+guest.phase)*.035,ultra?(this.reduced?.55:.2+(Math.sin(t*3+guest.phase)+1)*.35):1);
    ctx.save();ctx.font=`700 ${this.w===720?22:15}px system-ui`;ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#124958';ctx.fillStyle='#f6ffed';
    if(form!=='normal'){ctx.fillStyle=blue?'#c5f8ff':'#ffe991';ctx.strokeStyle=blue?'#164a79':'#77451e';}
    const label=(ultra?'自在極意功・':blue?'超藍・':form==='gold'?'超賽・':'')+SWIMMERS[guest.index].name;
    const nameY=y-width*sprite.height/sprite.width*.5-7;ctx.strokeText(label,x,nameY);ctx.fillText(label,x,nameY);ctx.restore();
  }
  swimmerArtwork(guest){return isUltra(guest)?this.assets.ultraSwimmers:isBlue(guest)?this.assets.blueSwimmers:swimmerForm(guest)==='gold'?this.assets.superSwimmers:this.assets.swimmers;}
  surfaceWater(){
    const ctx=this.ctx,e=this.engine,W=this.w,H=this.h;
    if(e.seaEnergy>0){
      ctx.save();ctx.strokeStyle='#b8f5ff';ctx.lineWidth=3;ctx.globalAlpha=e.seaEnergy*.65;
      for(let row=0;row<3;row++){
        ctx.beginPath();for(let x=0;x<=W;x+=12){const y=H*(.30+row*.022)+(this.reduced?0:Math.sin(x/W*24-e.time*7+row)*H*.011*e.seaEnergy);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
      }ctx.restore();
    }
    for(const splash of e.splashes){
      const p=clamp((e.time-splash.time)/1.1,0,1),x=splash.x*W,y=H*.30,blue=splash.form==='blue';
      ctx.save();ctx.globalAlpha=(1-p)*.85;ctx.strokeStyle=blue?'#c8faff':'#f1ffff';ctx.fillStyle=ctx.strokeStyle;ctx.lineCap='round';ctx.lineWidth=2;
      ctx.beginPath();ctx.ellipse(x,y+3,(18+p*65)*splash.strength,5+p*9,0,0,Math.PI*2);ctx.stroke();
      if(!this.reduced){
        for(let i=-3;i<=3;i++){
          const spread=i*(8+p*14)*splash.strength,height=Math.sin(p*Math.PI)*H*.17*splash.strength*(1-Math.abs(i)*.12);
          ctx.lineWidth=(5-Math.abs(i)*.7)*(1-p)+1;ctx.beginPath();ctx.moveTo(x+i*5,y);ctx.quadraticCurveTo(x+spread*.35,y-height*.72,x+spread,y-height);ctx.stroke();
          ctx.beginPath();ctx.ellipse(x+spread*1.18,y-height-5-Math.sin(p*Math.PI)*12,2.5*(1-p)+1,4*(1-p)+1,i*.2,0,Math.PI*2);ctx.fill();
        }
      }ctx.restore();
    }
  }
  junk(item){
    const selected=item===this.engine.target,alpha=selected?1:clamp(Math.min(item.age/.65,(item.ttl-item.age)/1.3),0,.96);
    const angle=this.reduced?0:Math.sin(this.engine.time*.8+item.phase)*.13;
    this.sprite(this.assets.junk[item.index],item.x*this.w,item.y*this.h,JUNK_TYPES[item.index].size,-1,angle,alpha);
  }
  dragonBall(ball){
    const ctx=this.ctx,x=ball.x*this.w,y=ball.y*this.h;
    ctx.save();ctx.shadowColor='#ffd454';ctx.shadowBlur=this.quality.glow?(22):0;this.sprite(this.assets.dragonBalls[ball.index],x,y,56,-1,0,.85+(this.reduced?0:Math.sin(this.engine.time*2)*.15));ctx.restore();
  }
  treasure(chest){
    const ctx=this.ctx,x=chest.x*this.w,y=chest.y*this.h,selected=chest===this.engine.target;
    const pulse=this.reduced?.7:.7+Math.sin(this.engine.time*2.2)*.18,fade=selected?1:clamp(Math.min(chest.age/.6,(chest.ttl-chest.age)/1.5),0,1);
    ctx.save();ctx.globalAlpha=fade;const glow=ctx.createRadialGradient(x,y,5,x,y,83);
    glow.addColorStop(0,`rgba(255,222,95,${pulse})`);glow.addColorStop(.5,'rgba(255,197,54,.22)');glow.addColorStop(1,'rgba(255,170,32,0)');
    ctx.fillStyle=glow;ctx.fillRect(x-83,y-83,166,166);ctx.shadowColor='#ffe494';ctx.shadowBlur=this.quality.glow?(19):0;
    this.sprite(this.assets.chests[0],x,y,TREASURE.size,-1,0,fade);ctx.restore();
    if(!this.reduced){ctx.save();ctx.fillStyle='#ffeaa0';ctx.globalAlpha=fade*.75;for(let i=0;i<5;i++){const a=this.engine.time*.7+i*1.256,px=x+Math.cos(a)*52,py=y-18-Math.abs(Math.sin(a))*45;ctx.fillRect(px,py,3,3);}ctx.restore();}
  }
  rickTheft(){
    const e=this.engine,ctx=this.ctx,W=this.w,H=this.h,time=e.stateTime;
    const grabX=clamp(e.hook.x*.6+e.boat.x*.4,.18,.82)*W;
    if(time<.6){
      const p=clamp(time/.6,0,1);
      this.sprite(this.assets.chests[0],e.hook.x*W+(grabX-e.hook.x*W)*p,H*(.36-.04*Math.sin(p*Math.PI)),94,-1,-p*.1);
      return;
    }
    const p=clamp((time-.6)/2.15,0,1),width=W===720?200:182;
    const x=grabX+(grabX<W*.5?1:-1)*W*.22*p,y=H*(.34+.57*p*p);
    const alpha=clamp((time-.6)/.15,0,1)*clamp((1-p)/.22,0,1);
    ctx.save();ctx.globalAlpha=alpha;const glow=ctx.createRadialGradient(x,y,6,x,y,width*.7);
    glow.addColorStop(0,'#bbc6ff70');glow.addColorStop(1,'#97adff00');ctx.fillStyle=glow;ctx.fillRect(x-width,y-width,width*2,width*2);ctx.restore();
    this.sprite(this.assets.rick,x,y,width,-1,this.reduced?0:Math.sin(p*Math.PI*3)*.08,alpha);
    ctx.save();ctx.globalAlpha=alpha;ctx.font=`800 ${W===720?23:17}px system-ui`;ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#242b51';ctx.fillStyle='#edf0ff';
    const labelY=y-width*this.assets.rick.height/this.assets.rick.width*.5-8;
    ctx.strokeText('Rick',x,labelY);ctx.fillText('Rick',x,labelY);ctx.restore();
  }
  morrisNet(){
    const m=this.engine.morris;if(!m||m.netAge<0||m.netAge>=4.7)return;
    const ctx=this.ctx,W=this.w,H=this.h,a=m.netAge,down=clamp(a/2,0,1),up=clamp((a-2)/2.7,0,1);
    const p=down*(1-up),x=(m.x+(.5-m.x)*p)*W,y=(.29+.53*p)*H;
    const width=45+(W*.88-45)*p,height=28+H*.25*p;
    ctx.save();ctx.globalAlpha=.7;ctx.strokeStyle='#f6e7b8';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(m.x*W,H*.28);ctx.lineTo(x-width*.3,y-height*.12);ctx.stroke();
    if(a>=2){
      for(const f of m.captured){
        const fx=(f.x+(m.x-f.x)*up)*W,fy=(f.y+(.27-f.y)*up)*H;
        this.fish(f.index,fx,fy,SPECIES[f.index].size*(1-up*.65),f.dir,0,1-up*.65);
      }
    }
    ctx.drawImage(this.assets.npcBoats[3],x-width/2,y-height/2,width,height);ctx.restore();
  }
  visitorBoat(visitor){
    if(!visitor)return;
    const e=this.engine,ctx=this.ctx,W=this.w,H=this.h,morris=visitor.name==='morris';
    const sprite=this.assets.npcBoats[morris?(visitor.netAge>=0&&visitor.netAge<2?2:0):1];
    const width=Math.min(W===720?154:183,H*.30)*.5,height=width*sprite.height/sprite.width;
    const x=visitor.x*W,base=H*.338+(this.reduced?0:Math.sin(e.time*2.7)*1.5+e.boat.bob*H*.6);
    ctx.save();ctx.globalAlpha=.42;ctx.strokeStyle='#e3ffff';ctx.lineWidth=2;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(x-visitor.dir*(12+i*8),base+2+i*4,width*.40+i*7,4+i*2,0,0,Math.PI*2);ctx.stroke();}ctx.restore();
    this.sprite(sprite,x,base-height/2,width,visitor.dir,this.reduced?0:e.boat.rock*.7);
    ctx.save();ctx.textAlign='center';ctx.font=`800 ${W===720?18:14}px system-ui`;ctx.lineWidth=4;ctx.strokeStyle='#183e46';ctx.fillStyle=morris?'#e2ffe7':'#fff0dc';
    const remaining=visitor.phase==='leaving'?'離開中':morris?`${Math.max(0,Math.ceil(20-visitor.age))}s`:visitor.hitAt===null?'小心撞船！':`${Math.max(0,Math.ceil(20-(visitor.age-visitor.hitAt)))}s`;
    const label=`${morris?'Morris':'Hamilton'} · ${remaining}`,labelX=clamp(x,85,W-85),labelY=Math.max(24,base-height-9);
    ctx.strokeText(label,labelX,labelY);ctx.fillText(label,labelX,labelY);ctx.restore();
  }
  draw(dt){
    const ctx=this.ctx,e=this.engine,W=this.w,H=this.h,t=e.time;
    ctx.clearRect(0,0,W,H);
    ctx.save();const shake=this.reduced?0:this.stormEffects.shake()+this.bombEffects.shake();if(shake){ctx.fillStyle='#102b40';ctx.fillRect(0,0,W,H);ctx.translate(shake,shake*.45);}
    // Give the seated angler headroom while retaining the painted waterline.
    this.drawBackground();
    this.weather(false);this.bombEffects.draw(false);
    for(const burst of (e.monsterTime?[]:e.bursts)){
      const blue=burst.form==='blue',p=clamp((t-burst.time)/(blue?1.2:.6),0,1);ctx.save();ctx.strokeStyle=blue?'#93f1ff':'#ffe68b';ctx.lineWidth=this.reduced?2:4;
      ctx.globalAlpha=(1-p)*.7;ctx.beginPath();ctx.ellipse(burst.x*W,burst.y*H,20+p*W*.25,15+p*H*.20,0,0,Math.PI*2);ctx.stroke();
      if(!this.reduced){ctx.globalAlpha=(1-p)*.35;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(burst.x*W,burst.y*H,10+p*W*.32,8+p*H*.26,0,0,Math.PI*2);ctx.stroke();}ctx.restore();
    }
    if(!this.reduced){ctx.save();ctx.strokeStyle='#eafff8';ctx.lineWidth=1;for(let i=0;i<16;i++){const x=((i*.173+.1)%1)*W+Math.sin(t*.4+i)*7,y=H*(.95-((t*.012+i*.069)%.59));ctx.globalAlpha=.08+Math.sin(i)*.035;ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.stroke();}ctx.restore();}
    for(const entity of (e.monsterTime?(e.monster?[e.monster]:[]):[...e.fish,...e.junk,...e.treasures,...(e.axes||[]),...e.dragonBalls,...e.maps].sort((a,b)=>a.y-b.y).concat([...e.swimmers].sort((a,b)=>a.y-b.y)))){
      if(entity!==e.target&&(entity.x<-.3||entity.x>1.3||entity.y<-.3||entity.y>1.3))continue;
      if(entity===e.target&&e.state==='landing')continue;
      if(isMap(entity)){ctx.save();ctx.shadowColor='#75ffe3';ctx.shadowBlur=this.quality.glow?(20):0;this.sprite(this.assets.map,entity.x*W,entity.y*H,76,-1,this.reduced?0:Math.sin(t)*.08);ctx.restore();continue;}
      if(isDragonBall(entity)){this.dragonBall(entity);continue;}
      if(isSwimmer(entity)){this.swimmer(entity);continue;}
      if(isJunk(entity)){this.junk(entity);continue;}
      if(entity.kind==='bottle'){drawStockBottle(ctx,entity.x*W,entity.y*H,48);continue;}
      if(isAxe(entity)){ctx.save();ctx.shadowColor=entity.index?'#b9e5ff':'#ffe094';ctx.shadowBlur=this.quality.glow?(this.reduced?8:16+Math.sin(t*2)*4):0;this.sprite(this.assets.axes[entity.index],entity.x*W,entity.y*H,76,-1,Math.sin(t+entity.phase)*.08);ctx.restore();continue;}
      if(isTreasure(entity)){this.treasure(entity);continue;}
      const s=SPECIES[entity.index],bob=this.reduced?0:Math.sin(t*1.7+entity.phase)*3,selected=entity===e.target;
      const size=s.size*(.93+entity.weight/s.weight[1]*.18);
      const angle=this.reduced?0:(entity.flight?Math.sin(entity.flight.time/entity.flight.duration*Math.PI*2)*.4:selected&&e.state==='fight'?Math.sin(t*7)*.12:Math.sin(t*1.4+entity.phase)*.025)+Math.sin(t*11+entity.phase)*e.seaEnergy*.28;
      const berserk=entity.hostile?hostileArt(this.assets,entity.index):null;
      if(entity.nuclear)this.sprite(nuclearSprite(entity.nuclearMode),entity.x*W,entity.y*H+bob,165,entity.dir,angle,1);else if(berserk)this.sprite(berserk,entity.x*W,entity.y*H+bob,Math.max(100,size*1.12),SPECIES[entity.index].faceRight?-entity.dir:entity.dir,angle,1);else this.fish(entity.index,entity.x*W,entity.y*H+bob,size,entity.dir,angle,selected?1:.94);
      if(entity.hostile){const hp=hostileState(entity),bx=entity.x*W,by=entity.y*H-size*.38-29;drawPlayerHealth(ctx,bx,by,hp.hp,hp.maxHp);if(e.hostileTargetUid===entity.uid){ctx.save();ctx.strokeStyle='#ffda85';ctx.lineWidth=2;ctx.setLineDash([5,5]);ctx.beginPath();ctx.ellipse(bx,entity.y*H,Math.max(60,size*.65),Math.max(38,size*.43),0,0,Math.PI*2);ctx.stroke();ctx.restore();}ctx.save();ctx.textAlign='center';ctx.font='bold 12px system-ui';ctx.fillStyle='#ffac9d';ctx.strokeStyle='#382028';ctx.lineWidth=3;drawCachedLabel(ctx,entity.nuclear?'☢ 核災哥吉拉':'⚠ 狂暴・'+s.name,entity.x*W,entity.y*H-size*.38-12,'bold 12px system-ui','#ffac9d','#382028');ctx.restore();}
    }
    if(!e.monsterTime){this.morrisNet();this.visitorBoat(e.morris);this.visitorBoat(e.hamilton);}
    this.remoteBoats();
    const active=['bite','fight'].includes(e.state),crash=e.result?.big||(isSwimmer(e.result)&&!isBlue(e.result));
    let pose=active?1:0;if(e.state==='landing')pose=crash&&e.stateTime>.75?3:2;if(e.state==='result')pose=crash?3:2;
    const skin=shopItem(e.equipment.boat),boat=boatArt(this.assets,skin,pose),boatWidth=Math.min(W===720?194:204,H*.33)*.5,boatHeight=boatWidth*boat.height/boat.width;
    const rock=this.reduced?0:e.boat.rock,boatX=e.boat.x*W,boatBase=H*.337+(this.reduced?0:Math.sin(t*2)*1.6+e.boat.bob*H);
    ctx.save();ctx.strokeStyle='#e9fff5';ctx.lineWidth=2;ctx.globalAlpha=.38;
    for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(boatX-e.boat.velocity*90,boatBase-5+i*5,boatWidth*.40+i*9,5+i*2,0,0,Math.PI*2);ctx.stroke();}ctx.restore();
    ctx.save();ctx.translate(boatX,boatBase);ctx.rotate(rock);if(skin?.premium){drawPremiumBoat(ctx,this.assets,skin,e.equipment,boatWidth);}else if((hasWardrobe(e.equipment)||skin?.customHull)&&this.assets.wardrobe){const hull=skin?this.assets.emptyShopBoats[skin.art]:this.assets.emptyBoats[pose],hh=boatWidth*hull.height/hull.width;ctx.drawImage(hull,-boatWidth/2,-hh,boatWidth,hh);ctx.save();if(pose===3)ctx.rotate(-.20);drawAvatar(ctx,this.assets,e.equipment,0,0,boatWidth);ctx.restore();}else ctx.drawImage(boat,-boatWidth/2,-boatHeight,boatWidth,boatHeight);ctx.restore();
    drawPlayerHealth(ctx,boatX,Math.max(22,boatBase-Math.max(boatHeight,skin?.customHull?boatWidth*1.1:0)-25),e.playerHealth?.hp,e.playerHealth?.maxHp,true);
    const anchor=(x,y)=>({x:boatX+x*Math.cos(rock)-y*Math.sin(rock),y:boatBase+x*Math.sin(rock)+y*Math.cos(rock)});
    const hand=(hasWardrobe(e.equipment)||skin?.customHull)?anchor(boatWidth*.10,-boatWidth*.40):anchor(boatWidth*(active?.13:.19),-boatHeight*(active?.54:.48)),tip=anchor(boatWidth*(active?.60:.77),-boatHeight*(active?.54:.48)-boatWidth*(active?.34:.43));
    const handX=hand.x,handY=hand.y,tipX=clamp(tip.x,16,W-16),tipY=Math.max(19,tip.y);
    const rod=shopItem(e.equipment.rod);
    if(pose<2&&rod?.journey){drawJourneyRod(ctx,this.assets,rod,handX,handY,tipX,tipY);}else if(pose<2&&rod?.premium){drawPremiumRod(ctx,this.assets.premium[rod.id],handX,handY,tipX,tipY);}else if(pose<2&&rod){const art=this.assets.shopGear[rod.art],length=Math.hypot(tipX-handX,tipY-handY),scale=length/Math.hypot(art.width,art.height),aw=art.width*scale,ah=art.height*scale;ctx.save();ctx.translate((handX+tipX)/2,(handY+tipY)/2);ctx.rotate(Math.atan2(tipY-handY,tipX-handX)+Math.atan2(ah,aw));ctx.drawImage(art,-aw/2,-ah/2,aw,ah);ctx.restore();}
    if(pose<2&&!rod){ctx.save();ctx.lineCap='round';ctx.strokeStyle='#243d3c';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(handX,handY);ctx.quadraticCurveTo(handX+boatWidth*.29,Math.max(13,tipY-boatWidth*.10),tipX,tipY);ctx.stroke();ctx.strokeStyle='#d6c68b';ctx.lineWidth=1;ctx.stroke();ctx.restore();}
    if(['idle','escape'].includes(e.state)){const hx=Math.min(W-12,tipX+8),hy=H*.39;this.line(tipX,tipY,hx,hy,.42);this.hook(hx,hy,.7);}
    if(['casting','sinking','bite','fight'].includes(e.state)){
      let hx=e.hook.x*W,hy=e.hook.y*H;
      if(e.state==='casting'){const p=clamp(e.stateTime/.65,0,1);hx=tipX+(hx-tipX)*p;hy=tipY+(hy-tipY)*p-Math.sin(p*Math.PI)*H*.10;}
      this.line(tipX,tipY,hx,hy,e.state==='fight'?1:.8);this.hook(hx,hy,1);
      if(e.state==='bite'){ctx.save();ctx.fillStyle=isBlue(e.target)?'#9defff':isPenalty(e.target)?'#ffad80':'#ffdc6a';ctx.shadowColor='#6b4b13';ctx.shadowBlur=this.quality.glow?(6):0;ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.fillText('!',hx,hy-35-Math.sin(t*14)*3);ctx.restore();}
      if(e.state==='fight'){ctx.save();ctx.strokeStyle='#d8ffff';ctx.globalAlpha=.35;ctx.lineWidth=2;for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(hx,hy+13,18+i*11+Math.sin(t*4)*3,4+i*2,0,0,Math.PI*2);ctx.stroke();}ctx.restore();}
    }
    if(e.state==='landing'&&e.result.stolen)this.rickTheft();
    else if(e.state==='landing'){
      const p=clamp(e.stateTime/1.1,0,1),guest=isSwimmer(e.result),junk=isJunk(e.result),treasure=isTreasure(e.result);
      const sprite=isAxe(e.result)?this.assets.axes[e.result.index]:isMap(e.result)?this.assets.map:isDragonBall(e.result)?this.assets.dragonBalls[e.result.index]:guest?this.swimmerArtwork(e.result)[e.result.index+(p>.35?2:0)]:junk?this.assets.junk[e.result.index]:treasure?this.assets.chests[p>.6?1:0]:this.assets.fish[e.result.index];
      const width=isAxe(e.result)?90:isMap(e.result)?90:isDragonBall(e.result)?65:guest?116:junk?85:treasure?108:SPECIES[e.result.index].size*(e.result.big?1.25:.95);
      const startX=e.hook.x*W,startY=H*.36,goalX=clamp(boatX+boatWidth*.19,width*.5+10,W-width*.5-10);
      const x=startX+(goalX-startX)*p,y=Math.max(width*sprite.height/sprite.width*.5+10,startY+(boatBase-boatHeight*.5-startY)*p-Math.sin(p*Math.PI)*H*.14);
      if(e.result.kind==='bottle')drawStockBottle(ctx,x,y,60);
      else if(isAxe(e.result)||isMap(e.result)||isDragonBall(e.result)||guest||junk||treasure)this.sprite(sprite,x,y,width,-1,Math.sin(p*Math.PI)*-.15);
      else this.fish(e.result.index,x,y,width,-1,Math.sin(p*Math.PI)*-.6);
      if(crash&&p>.82){ctx.save();ctx.font='bold 22px system-ui';ctx.fillStyle='#ffdc65';ctx.textAlign='center';ctx.fillText('✦',boatX-25+Math.sin(t*8)*10,boatBase-boatHeight*.65);ctx.fillText('✧',boatX+30,boatBase-boatHeight*.6);ctx.restore();}
    }
    drawRoomPets(this);drawReleasedPets(this);
    this.hostileAttacks();this.hostileImpacts();
    this.surfaceWater();
    this.weather(true);
    this.specialEffect();
    this.selfShock();
    this.bombEffects.draw(true);
    drawSkillEffects(this);
    const transition=t-e.realmChangedAt;if(!this.reduced&&transition<1.3){ctx.save();ctx.globalAlpha=Math.max(0,1-transition/1.3)*.35;ctx.fillStyle=e.realm==='hell'?'#ffb657':'#c5f6ff';ctx.fillRect(0,0,W,H);ctx.restore();}
    for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life-=dt;if(p.life<=0){this.particles.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=240*dt;ctx.save();ctx.globalAlpha=Math.min(1,p.life/.35);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();ctx.restore();}
    ctx.restore();this.needsRedraw=false;
  }
  hostileAttacks(){
    const e=this.engine,ctx=this.ctx,now=Date.now()+(e.skillClockOffset||0),W=this.w,H=this.h;
    e.hostileEffects=(e.hostileEffects||[]).filter(hit=>now-hit.at<1100);
    for(const hit of e.hostileEffects){const p=Math.max(0,(now-hit.at)/1100),target=hit.targetPoint||{x:hit.x,y:.30},x=hit.source.x*W+(target.x-hit.source.x)*W*Math.min(1,p*2),y=hit.source.y*H+(target.y-hit.source.y)*H*Math.min(1,p*2)-Math.sin(p*Math.PI)*H*.09;
      ctx.save();ctx.globalAlpha=1-p;const art=hostileArt(this.assets,hit.index);if(art)this.sprite(art,x,y,75,-1,-.5);else this.fish(hit.index,x,y,60,-1,-.5);
      ctx.strokeStyle='#ff7e6b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(hit.source.x*W,hit.source.y*H);ctx.lineTo(x,y);ctx.stroke();
      ctx.font='bold 18px system-ui';ctx.textAlign='center';ctx.fillStyle='#ff9d8b';ctx.strokeStyle='#251d2e';ctx.lineWidth=3;drawCachedLabel(ctx,'−'+hit.damage,target.x*W,target.y*H-32-25*p,'bold 18px system-ui','#ff9d8b','#251d2e');ctx.restore();
    }
  }
  hostileImpacts(){
    const e=this.engine,ctx=this.ctx,now=Date.now()+(e.skillClockOffset||0),W=this.w,H=this.h;
    e.hostileHits=(e.hostileHits||[]).filter(hit=>now-hit.visualAt<1500);
    for(const event of e.hostileHits.slice(-this.quality.effects)){const p=Math.max(0,Math.min(1,(now-event.visualAt)/1500));for(const hit of event.hits||[]){
      const x=hit.x*W,y=hit.y*H,ox=event.origin.x*W,oy=event.origin.y*H,color=event.skill==='chain'?'#8ceaff':event.skill==='ultimate'?'#89ffe1':'#ffb275';ctx.save();ctx.globalAlpha=1-p;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=3;
      const signature=event.pet&&event.special&&drawSignature(ctx,event.skill,event.origin,[hit],W,H,p,this.simpleEffect(event.ownerId,event.origin.x));
      if(!signature&&event.skill==='chain'){ctx.beginPath();ctx.moveTo(ox,oy);for(let n=1;n<=8;n++){const t=n/8,j=n===8?0:Math.sin(n*17+p*32)*9;ctx.lineTo(ox+(x-ox)*t+j,oy+(y-oy)*t);}ctx.stroke();}
      else if(!signature&&(event.skill==='harpoon'||event.pet)){const q=Math.min(1,p*4),tx=ox+(x-ox)*q,ty=oy+(y-oy)*q,a=Math.atan2(y-oy,x-ox);ctx.beginPath();ctx.moveTo(tx-Math.cos(a)*30,ty-Math.sin(a)*30);ctx.lineTo(tx,ty);ctx.lineTo(tx-Math.cos(a-.55)*12,ty-Math.sin(a-.55)*12);ctx.moveTo(tx,ty);ctx.lineTo(tx-Math.cos(a+.55)*12,ty-Math.sin(a+.55)*12);ctx.stroke();}
      else if(!signature)for(let k=0;k<(this.reduced?1:3);k++){ctx.beginPath();ctx.ellipse(x,y,8+p*(event.skill==='ultimate'?100:65)+k*8,5+p*35+k*4,p*2,0,Math.PI*2);ctx.stroke();}
      ctx.font='bold 18px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#19323b';drawCachedLabel(ctx,'−'+hit.damage,x,y-35-p*22,'bold 18px system-ui',color,'#19323b');if(hit.killed)drawCachedLabel(ctx,'擊敗！',x,y+20,'bold 14px system-ui','#ffdd87','#19323b');ctx.restore();
    }}
  }
  selfShock(){
    const e=this.engine;if(!e.isStunned())return;
    const ctx=this.ctx,W=this.w,H=this.h,skin=shopItem(e.equipment.boat),boat=boatArt(this.assets,skin,0),bw=Math.min(W===720?194:204,H*.33)*.5,bh=bw*boat.height/boat.width;
    const x=e.boat.x*W-bw*.025,y=H*.337-bh*.58,fade=clamp((2.8-e.stormElapsed)/.5,0,1);
    ctx.save();ctx.globalAlpha=fade;ctx.fillStyle='#081523e8';ctx.beginPath();ctx.ellipse(x,y,bw*.24,bh*.4,0,0,Math.PI*2);ctx.fill();
    ctx.shadowColor='#b9faff';ctx.shadowBlur=this.quality.glow?(18):0;this.sprite(this.assets.skeleton,x,y,bw*.43,-1,this.reduced?0:Math.sin(e.time*24)*.04,fade);
    ctx.strokeStyle='#d5fbff';ctx.lineWidth=3;ctx.shadowBlur=this.quality.glow?(12):0;
    for(const side of [-1,1]){const sx=x+side*bw*.34;ctx.beginPath();ctx.moveTo(sx,y-bh*.52);ctx.lineTo(sx+side*9,y-bh*.2);ctx.lineTo(sx-side*10,y-bh*.17);ctx.lineTo(sx+side*7,y+bh*.2);ctx.stroke();}ctx.restore();
  }
  specialEffect(){
    const e=this.engine,a=e.special;if(!a)return;
    const ctx=this.ctx,W=this.w,H=this.h,repulse=a.type==='jiarong',elapsed=a.cast?a.age-a.castAge:0;
    const x=a.x*W,y=a.y*H,fade=a.cast?clamp((3.2-elapsed)/.65,0,1):clamp(a.age/.35,0,1);
    ctx.save();
    ctx.fillStyle=repulse?'#312f4926':'#120e2b55';ctx.fillRect(0,0,W,H);
    const aura=ctx.createRadialGradient(x,y,8,x,y,160);aura.addColorStop(0,repulse?'#ecd3ff50':'#be65ff55');aura.addColorStop(1,'#9b6ec500');ctx.fillStyle=aura;ctx.fillRect(x-160,y-160,320,320);
    if(a.cast){
      const p=clamp(elapsed/(repulse?1.6:2.6),0,1);
      if(repulse){
        ctx.strokeStyle='#f1e4ff';ctx.shadowColor='#a97ee9';ctx.shadowBlur=this.quality.glow?(24):0;
        for(let i=0;i<3;i++){const q=clamp(p-i*.08,0,1);ctx.globalAlpha=(1-q)*.9;ctx.lineWidth=8-i*2;ctx.beginPath();ctx.ellipse(x,y,30+q*W*.9,20+q*H*.9,0,0,Math.PI*2);ctx.stroke();}
        ctx.globalAlpha=1;ctx.shadowBlur=this.quality.glow?(0):0;
      }
      for(const [i,target] of a.targets.entries()){
        if(p>=1)continue;
        const art=target.kind==='swimmer'?this.swimmerArtwork(target)[target.index]:target.kind==='visitor'?this.assets.npcBoats[target.index]:this.assets.fish[target.index];
        const width=target.kind==='swimmer'?120:target.kind==='visitor'?170:SPECIES[target.index].size;
        let tx=target.x*W,ty=target.y*H,alpha=1-p;
        if(repulse){const dx=tx-x,dy=ty-y,dist=Math.hypot(dx,dy)||1,travel=(this.reduced?p*.35:p*p)*W*1.6;tx+=(dx||((i%2?1:-1)*20))/dist*travel;ty+=(dy||-20)/dist*travel;alpha=1-p*p;}
        this.sprite(art,tx,ty,width,-1,this.reduced?0:repulse?p*(i%2?2:-2):Math.sin(elapsed*9+i)*.1,alpha);
        if(!repulse){
          const size=width*.9,height=width*.9,phase=this.reduced?0:elapsed*6;
          ctx.save();ctx.globalAlpha=Math.min(1,elapsed*4)*(1-p*.6);ctx.shadowColor='#b64cda';ctx.shadowBlur=this.quality.glow?(14):0;ctx.fillStyle='#080810';ctx.strokeStyle='#75409f';ctx.lineWidth=2;
          for(let f=0;f<5;f++){
            const fx=tx+(f-2)*size*.16,base=ty+height*.32,tip=base-height*(.7+.25*Math.sin(phase+f*1.7+i));
            ctx.beginPath();ctx.moveTo(fx-size*.12,base);ctx.bezierCurveTo(fx-size*.26,base-height*.35,fx+size*.18,tip+height*.25,fx,tip);ctx.bezierCurveTo(fx+size*.32,tip+height*.36,fx+size*.2,base-height*.12,fx+size*.12,base);ctx.closePath();ctx.fill();ctx.stroke();
          }
          if(!this.reduced){ctx.fillStyle='#392038';for(let n=0;n<6;n++){const q=(elapsed*.45+n*.17)%1;ctx.globalAlpha=(1-q)*.65;ctx.beginPath();ctx.arc(tx+Math.sin(n*7+i)*width*.5,ty-q*height*1.7,3+q*7,0,Math.PI*2);ctx.fill();}}
          ctx.restore();
        }
      }
    }
    this.sprite(this.assets.akatsuki[repulse?0:1],x,y,repulse?152:136,-1,this.reduced?0:Math.sin(e.time*2)*.02,fade);
    ctx.restore();
  }
  weather(foreground){this.stormEffects.draw(foreground);}
  line(x,y,hx,hy,alpha){const ctx=this.ctx;ctx.save();ctx.strokeStyle=this.engine.state==='fight'&&this.engine.tension>.8?'#ffd397':'#ffffe9';ctx.globalAlpha=alpha;ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(hx,(y+hy)*.55,hx,hy);ctx.stroke();ctx.restore();}
  hook(x,y,scale,equipment=this.engine.equipment){const item=shopItem(equipment?.hook);if(item?.premium){drawPremiumHook(this.ctx,this.assets,item,x,y,scale);return;}if(item){const size=({小:15,中:21,大:29}[item.size])*scale;this.sprite(this.assets.shopGear[item.art],x-4,y+size*.4,size);return;}const ctx=this.ctx;ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.strokeStyle='#e6f5f0';ctx.lineWidth=2.7;ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowColor='#144d62';ctx.shadowBlur=this.quality.glow?(4):0;ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,9);ctx.bezierCurveTo(0,18,-13,18,-13,9);ctx.lineTo(-10,12);ctx.stroke();ctx.shadowBlur=this.quality.glow?(0):0;ctx.fillStyle='#ff9a7b';ctx.beginPath();ctx.ellipse(-9,9,3,5,-.5,0,Math.PI*2);ctx.fill();ctx.restore();}
}

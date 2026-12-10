import {drawPet} from './pet-art.mjs';
import {PET_STAGES,petStage} from './pet-rules.mjs';

export const EVOLUTION_INTRO='咦! 該不會進化了吧?';
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
export function evolutionVisual(elapsed,state={},reduced=false){
 const time=Math.max(0,Number.isFinite(elapsed)?elapsed:0),intro=reduced?1.2:2,morph=reduced?1.5:4,reveal=reduced?1.3:2;
 const confirmed=!!(state.confirmed&&state.after),anchor=Math.max(intro,Number.isFinite(state.confirmedAt)?state.confirmedAt:intro),age=Math.max(0,time-anchor);
 if(state.error){const errorAge=time-(Number.isFinite(state.errorAt)?state.errorAt:0);return {phase:'error',done:errorAge>=.8,label:String(state.error),showNew:false,silhouette:false,progress:0,time};}
 if(time<intro)return {phase:'intro',done:false,label:EVOLUTION_INTRO,showNew:false,silhouette:false,progress:time/intro,time};
 if(!confirmed)return {phase:'waiting',done:false,label:'神秘的力量正在聚集…',showNew:false,silhouette:true,progress:0,time};
 if(age<morph){
  const progress=age/morph,showNew=reduced?progress>=.5:Math.floor(age/.4)%2===1;
  return {phase:'transform',done:false,label:'神秘的力量正在聚集…',showNew,silhouette:!reduced,progress,time};
 }
 const stage=petStage(state.after.stage),name=state.after.name||state.before?.name||'夥伴';
 return {phase:'reveal',done:age>=morph+reveal,label:`恭喜！${name}進化成「${PET_STAGES[stage].name}」型態！`,showNew:true,silhouette:false,progress:clamp((age-morph)/reveal),time};
}

const spriteCaches=new WeakMap();
function cachedPet(assets,pet,size,silhouette=false){
 if(!assets||typeof assets!=='object')return null;
 let cache=spriteCaches.get(assets);if(!cache){cache=new Map();spriteCaches.set(assets,cache);}
 const stage=petStage(pet.stage),key=`${assets.petArtVersion||0}:${pet.key||pet.target.kind+':'+pet.target.index+':'+(pet.target.form||'')}:${stage}:${Math.round(size)}:${silhouette?1:0}`;
 if(cache.has(key))return cache.get(key);
 const dimension=Math.ceil(size*2.1),canvas=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(dimension,dimension):typeof document!=='undefined'&&document.createElement?document.createElement('canvas'):null;
 if(!canvas)return null;canvas.width=dimension;canvas.height=dimension;const ctx=canvas.getContext('2d');if(!ctx)return null;
 drawPet(ctx,assets,pet.target,dimension/2,dimension/2,size,stage,0,-1,true);
 if(silhouette){ctx.save();ctx.globalCompositeOperation='source-in';ctx.fillStyle='#ffffff';ctx.fillRect(0,0,dimension,dimension);ctx.restore();}
 if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,canvas);return canvas;
}
function actor(ctx,assets,pet,x,y,size,silhouette,alpha=1){
 if(!pet?.target)return;ctx.save();ctx.globalAlpha=clamp(alpha);
 const image=cachedPet(assets,pet,size,silhouette);
 if(image){ctx.drawImage(image,x-image.width/2,y-image.height/2);}
 else{if(silhouette)ctx.filter='brightness(0) invert(1)';drawPet(ctx,assets,pet.target,x,y,size,petStage(pet.stage),0,-1,true);}
 ctx.restore();
}
function pixelStar(ctx,x,y,r,color,alpha){ctx.save();ctx.globalAlpha=clamp(alpha);ctx.fillStyle=color;ctx.fillRect(Math.round(x-r/2),Math.round(y-r*2),r,r*4);ctx.fillRect(Math.round(x-r*2),Math.round(y-r/2),r*4,r);ctx.restore();}
function background(ctx,w,h,t,reduced){
 const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#081b36');gradient.addColorStop(.58,'#0a3d4d');gradient.addColorStop(1,'#102a44');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.globalAlpha=.12;ctx.fillStyle='#7aa7ac';const tile=Math.max(10,Math.round(w/70));
 for(let i=0;i<36;i++){const x=((i*137)%w),y=((i*89)%Math.max(1,h*.7));ctx.fillRect(x,y,tile,tile);}
 ctx.restore();
 for(let i=0;i<42;i++){const x=((i*173.3+29)%w),drift=reduced?0:t*(5+i%4),y=((i*71.7+drift)%(h*.7));pixelStar(ctx,x,y,1.5+i%2,i%3?'#afddd7':'#f7d49d',reduced?.4:.2+.35*(.5+.5*Math.sin(t*1.1+i)));}
 // Crisp handheld-screen frame, with a quiet inner horizon.
 ctx.strokeStyle='#244b60';ctx.lineWidth=3;ctx.strokeRect(11,11,w-22,h-22);ctx.strokeStyle='#79abb1';ctx.lineWidth=1;ctx.strokeRect(16,16,w-32,h-32);
}
function energy(ctx,w,h,t,visual,reduced){
 if(visual.phase==='intro'||visual.phase==='error')return;
 const x=w*.5,y=h*.39,base=Math.min(w*.25,h*.26),active=visual.phase==='transform'||visual.phase==='waiting',intensity=active?.55:.26*(1-visual.progress);
 const halo=ctx.createRadialGradient(x,y,8,x,y,base*1.8);halo.addColorStop(0,`rgba(199,255,249,${intensity})`);halo.addColorStop(.4,`rgba(115,212,230,${intensity*.42})`);halo.addColorStop(1,'rgba(71,191,217,0)');ctx.fillStyle=halo;ctx.fillRect(x-base*2,y-base*2,base*4,base*4);
 ctx.save();ctx.strokeStyle=visual.phase==='reveal'?'#ffeab5':'#9ef3e9';ctx.lineWidth=2;ctx.globalAlpha=.55;
 for(let i=0;i<3;i++){const pulse=reduced?0:((t*.23+i/3)%1),r=base*(.5+pulse*.8);ctx.beginPath();ctx.ellipse(x,y,r,r*.38,0,0,Math.PI*2);ctx.stroke();}
 if(!reduced&&active){ctx.lineWidth=1.2;for(let i=0;i<12;i++){const a=i*Math.PI/6+t*.24,r=base*(1.4-((t*.3+i*.13)%1)*.7);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.7);ctx.lineTo(x+Math.cos(a)*(r+22),y+Math.sin(a)*(r+22)*.7);ctx.stroke();}}
 ctx.restore();
}
function textbox(ctx,w,h,label,phase,reduced,t){
 const x=w*.045,y=h*.755,bw=w*.91,bh=h*.20,edge=Math.max(3,Math.round(w/210)),font=Math.max(18,Math.min(30,h*.044));
 ctx.fillStyle='#04162a';ctx.fillRect(x,y,bw,bh);ctx.strokeStyle='#d6e6dc';ctx.lineWidth=edge;ctx.strokeRect(x+edge,y+edge,bw-edge*2,bh-edge*2);ctx.strokeStyle='#6a9caa';ctx.lineWidth=1;ctx.strokeRect(x+edge*2,y+edge*2,bw-edge*4,bh-edge*4);
 ctx.font=`700 ${font}px ui-monospace, SFMono-Regular, "Noto Sans TC", monospace`;ctx.fillStyle='#f5f8df';ctx.textAlign='left';ctx.textBaseline='top';
 const max=bw-48,lines=[];let line='';for(const char of [...String(label)].slice(0,150)){const candidate=line+char,measure=ctx.measureText?.(candidate),width=Number.isFinite(measure?.width)?measure.width:candidate.length*font*.94;if(width>max&&line){lines.push(line);line=char;}else line=candidate;}if(line)lines.push(line);
 lines.slice(0,3).forEach((text,i)=>ctx.fillText(text,x+23,y+20+i*font*1.36));
 if(phase==='reveal'&&(reduced||Math.sin(t*3)>.0)){ctx.fillStyle='#ffe4a0';const xx=x+bw-23,yy=y+bh-18;ctx.beginPath();ctx.moveTo(xx-6,yy-5);ctx.lineTo(xx+6,yy-5);ctx.lineTo(xx,yy+2);ctx.closePath();ctx.fill();}
}

export function paintPetEvolution(ctx,w,h,time,state,assets,reduced=false){
 const visual=evolutionVisual(time,state,reduced),t=visual.time,before=state?.before,after=state?.confirmed?state.after:null;
 ctx.save();ctx.clearRect(0,0,w,h);background(ctx,w,h,t,reduced);energy(ctx,w,h,t,visual,reduced);
 const x=w*.5,y=h*.39,size=Math.min(w*.49,h*.54),pet=visual.showNew&&after?after:before;
 let scale=1,alpha=1;
 if(visual.phase==='transform'&&!reduced)scale=.96+.06*Math.sin(t*4.6);
 if(visual.phase==='reveal'){scale=.9+.1*Math.min(1,visual.progress*3);alpha=.25+.75*Math.min(1,visual.progress*4);}
 ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);actor(ctx,assets,pet,0,0,size,visual.silhouette,alpha);ctx.restore();
 if(visual.phase==='reveal'){
  const radius=Math.min(w*.36,h*.34);for(let i=0;i<(reduced?8:24);i++){const a=i*Math.PI*2/(reduced?8:24),p=reduced?.65:clamp(visual.progress*1.5),r=radius*(.6+p*.7);pixelStar(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r*.63,2+i%3,i%2?'#fff1ae':'#b7ffeb',(1-p*.5)*.8);}
  ctx.save();ctx.font=`800 ${Math.max(16,h*.029)}px ui-monospace, monospace`;ctx.textAlign='center';ctx.fillStyle='#fff0b3';ctx.fillText('✦ EVOLUTION COMPLETE ✦',x,h*.68);ctx.restore();
 }
 textbox(ctx,w,h,visual.label,visual.phase,reduced,t);ctx.restore();return visual;
}

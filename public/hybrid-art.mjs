const cache=new WeakMap();
export function hybridSprite(assets,target,getSprite){
 if(typeof document==='undefined')return null;
 let entries=cache.get(assets);if(!entries){entries=new Map();cache.set(assets,entries);}const key=target.hybrid.id+':'+(assets.petArtVersion||0);if(entries.has(key))return entries.get(key);
 const parents=target.hybrid.parents.map(p=>getSprite(assets,p));if(parents.some(p=>!p))return null;
 const c=document.createElement('canvas');c.width=512;c.height=384;const x=c.getContext('2d'),variant=target.hybrid.variant||0;
 parents.forEach((p,i)=>{x.save();x.beginPath();if(variant===1)x.rect(0,i?192:0,512,192);else x.rect(i?256:0,0,256,384);x.clip();const scale=Math.min(480/p.width,330/p.height);x.drawImage(p,256-p.width*scale/2,192-p.height*scale/2,p.width*scale,p.height*scale);x.restore();});
 x.strokeStyle=['#e8ce9a','#bfffce','#c3b3ff'][variant%3];x.lineWidth=4;x.setLineDash([8,7]);x.beginPath();if(variant===1){x.moveTo(70,192);x.lineTo(442,192);}else{x.moveTo(256,60);x.lineTo(256,324);}x.stroke();x.setLineDash([]);for(let i=0;i<8;i++){const a=70+i*34;x.beginPath();if(variant===1){x.moveTo(a-5,183);x.lineTo(a+5,201);}else{x.moveTo(247,a-5);x.lineTo(265,a+5);}x.stroke();}if(entries.size>=80)entries.clear();entries.set(key,c);return c;
}

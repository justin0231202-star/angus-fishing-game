// Bounded, shared text bitmaps avoid font shaping and outline rasterization every frame.
const labels=new Map();
export function drawCachedLabel(ctx,text,x,y,font,color,outline){
 if(typeof document==='undefined'){ctx.strokeText(text,x,y);ctx.fillText(text,x,y);return;}
 const key=JSON.stringify([text,font,color,outline]);let art=labels.get(key);
 if(!art){
  ctx.save();ctx.font=font;const metrics=ctx.measureText(text);ctx.restore();
  const left=Math.ceil(Math.max(metrics.width/2,metrics.actualBoundingBoxLeft||0))+4;
  const right=Math.ceil(Math.max(metrics.width/2,metrics.actualBoundingBoxRight||0))+4;
  const top=Math.ceil(metrics.actualBoundingBoxAscent||18)+4,bottom=Math.ceil(metrics.actualBoundingBoxDescent||5)+4;
  const canvas=document.createElement('canvas');canvas.width=(left+right)*2;canvas.height=(top+bottom)*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.font=font;c.textAlign='center';c.textBaseline='alphabetic';c.lineJoin='round';c.lineWidth=3;c.strokeStyle=outline;c.fillStyle=color;c.strokeText(text,left,top);c.fillText(text,left,top);
  art={canvas,left,top,width:left+right,height:top+bottom};
  if(labels.size>=256)labels.delete(labels.keys().next().value);
  labels.set(key,art);
 }
 ctx.drawImage(art.canvas,x-art.left,y-art.top,art.width,art.height);
}

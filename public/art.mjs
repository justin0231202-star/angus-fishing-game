// Isolate alpha-connected sprites. Generated artwork is deliberately not treated
// as a perfectly uniform grid, so neighbouring tails never leak into a sprite.
export function sliceArtwork(img,expected,rows=1){
  const sheet=document.createElement('canvas');sheet.width=img.naturalWidth;sheet.height=img.naturalHeight;
  const context=sheet.getContext('2d',{willReadFrequently:true});context.drawImage(img,0,0);
  const source=context.getImageData(0,0,sheet.width,sheet.height),pixels=source.data,w=sheet.width,h=sheet.height;
  const labels=new Int32Array(w*h),queue=new Int32Array(w*h),parts=[];let nextId=0;
  for(let p=0;p<w*h;p++){if(labels[p]||pixels[p*4+3]<=24)continue;const id=++nextId;let start=0,end=1,minX=p%w,maxX=minX,minY=Math.floor(p/w),maxY=minY;queue[0]=p;labels[p]=id;
    while(start<end){const q=queue[start++],x=q%w,y=Math.floor(q/w);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      for(let ny=Math.max(0,y-1);ny<=Math.min(h-1,y+1);ny++)for(let nx=Math.max(0,x-1);nx<=Math.min(w-1,x+1);nx++){const n=ny*w+nx;if(!labels[n]&&pixels[n*4+3]>24){labels[n]=id;queue[end++]=n;}}
    }
    if(end>1500)parts.push({id,minX,maxX,minY,maxY,count:end,cx:(minX+maxX)/2,cy:(minY+maxY)/2});
  }
  if(parts.length<expected)throw new Error('Incomplete artwork');
  const chosen=parts.sort((a,b)=>b.count-a.count).slice(0,expected).sort((a,b)=>rows===1?a.cx-b.cx:a.cy-b.cy);
  if(rows>1){const columns=expected/rows;for(let r=0;r<rows;r++)chosen.splice(r*columns,columns,...chosen.slice(r*columns,(r+1)*columns).sort((a,b)=>a.cx-b.cx));}
  return chosen.map(part=>{const left=Math.max(0,part.minX-3),top=Math.max(0,part.minY-3),cw=Math.min(w-left,part.maxX-left+4),ch=Math.min(h-top,part.maxY-top+4);const canvas=document.createElement('canvas');canvas.width=cw;canvas.height=ch;const ctx=canvas.getContext('2d');const output=ctx.createImageData(cw,ch);
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const gx=left+x,gy=top+y,p=gy*w+gx;let belongs=labels[p]===part.id;if(!belongs&&pixels[p*4+3]>0&&pixels[p*4+3]<=24){for(let dy=-2;dy<=2&&!belongs;dy++)for(let dx=-2;dx<=2;dx++){const sx=gx+dx,sy=gy+dy;if(sx>=0&&sx<w&&sy>=0&&sy<h&&labels[sy*w+sx]===part.id){belongs=true;break;}}}if(belongs){const o=(y*cw+x)*4,s=p*4;output.data[o]=pixels[s];output.data[o+1]=pixels[s+1];output.data[o+2]=pixels[s+2];output.data[o+3]=pixels[s+3];}}
    ctx.putImageData(output,0,0);return canvas;
  });
}
export function loadImage(path){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Image failed to load'));img.src=path;});}

// Crop by inspected gutters, then trim transparent margins within each cell.
export function cropArtwork(img,xs,ys){
  xs=xs.map(Math.round);ys=ys.map(Math.round);
  const sheet=document.createElement('canvas');sheet.width=img.naturalWidth;sheet.height=img.naturalHeight;
  const ctx=sheet.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,sheet.width,sheet.height).data,result=[];
  for(let row=0;row<ys.length-1;row++)for(let col=0;col<xs.length-1;col++){
    let left=xs[col+1],right=xs[col],top=ys[row+1],bottom=ys[row];
    for(let y=ys[row];y<ys[row+1];y++)for(let x=xs[col];x<xs[col+1];x++)if(data[(y*sheet.width+x)*4+3]>24){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
    if(right<left)throw new Error('Empty artwork cell');
    const c=document.createElement('canvas');c.width=right-left+1;c.height=bottom-top+1;c.getContext('2d').drawImage(sheet,left,top,c.width,c.height,0,0,c.width,c.height);result.push(c);
  }return result;
}

export function cropRects(img,rects){return rects.map(([l,t,r,b])=>{const c=document.createElement('canvas');c.width=r-l;c.height=b-t;c.getContext('2d').drawImage(img,l,t,r-l,b-t,0,0,r-l,b-t);return c;});}

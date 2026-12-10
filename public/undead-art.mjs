import {SPECIES} from './engine.mjs';
// Deterministic anatomy-preserving decay: each species gets its own wounds and exposed bones.
export function decayPetPixels(data,target,stage=0){
 const {width:n,height:m,data:pixels}=data,source=new Uint8ClampedArray(pixels),species=target.kind==='fish'?SPECIES[target.index]:null;
 const identity=`${target.kind}:${target.index}:${target.form||''}:${stage}`,seed=[...identity].reduce((s,c)=>Math.imul(s^c.charCodeAt(0),16777619)>>>0,2166136261);
 const phase=(seed%997)/997*Math.PI*2,shell=/shrimp|lobster|crab|hermit|urchin|turtle/.test(species?.id||''),person=target.kind!=='fish';
 let left=n,right=0,top=m,bottom=0;
 for(let y=0;y<m;y++)for(let x=0;x<n;x++)if(source[(y*n+x)*4+3]>30){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}
 const w=Math.max(1,right-left),h=Math.max(1,bottom-top);
 for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
  const i=(y*n+x)*4;if(!source[i+3])continue;
  const u=(x-left)/w,v=(y-top)/h,l=.3*source[i]+.55*source[i+1]+.15*source[i+2];
  const patch=Math.sin(x*.20+Math.cos(y*.11+phase)*2+phase)+Math.cos(y*.24+Math.sin(x*.07+phase)*2);
  const scar=Math.abs(Math.sin(u*(person?9:14)+v*17+phase+Math.sin(v*27)*.22));
  const ribs=Math.abs(Math.sin(v*(shell?34:42)+Math.sin(u*8+phase)*1.6));
  const bone=u>.26&&u<.72&&v>.30&&v<.78&&ribs>.91;
  const rot=patch>1.05,deep=scar<.065&&v>.18;
  const tint=bone?[1.10,1.04,.80]:deep?[.27,.07,.12]:rot?[.53,.21,.24]:shell?[.48,.64,.58]:person?[.59,.69,.54]:[.48,.76,.57];
  for(let j=0;j<3;j++)pixels[i+j]=Math.min(255,l*tint[j]+(!bone&&!deep?source[i+j]*.12:0));
  // Ragged transparent tears only at the original edge; never add outside the anatomy.
  const edge=x===0||x===n-1||y===0||y===m-1||source[i-4+3]<25||source[i+4+3]<25||source[i-n*4+3]<25||source[i+n*4+3]<25;
  if(edge&&patch< -1.1)pixels[i+3]=Math.round(source[i+3]*.18);
  // Diseased pinpricks and irregular stitches differ for every identity and stage.
  if(!bone&&!deep&&(Math.imul(x+seed,31)^Math.imul(y+seed,17))%73===0){pixels[i]=95;pixels[i+1]=18;pixels[i+2]=38;}
 }
 return data;
}

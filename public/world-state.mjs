// Shared, wall-clock based poses: every viewer uses the same seed and timestamp.
import {swimmerPosition} from './swimmer-motion.mjs';
export const unit=(seed)=>{const n=Math.sin(seed*12.9898+78.233)*43758.5453;return n-Math.floor(n);};
export function worldPosition(f,now){
 const age=Math.max(0,(now-f.born)/1000);
 if(f.kind==='released-pet'||f.kind==='bottle'){const q=((f.start+age*f.speed)%2+2)%2;return {x:.07+.86*(q<1?q:2-q),y:f.depth+Math.sin(age*1.3+f.phase)*.012,age,dir:q<1?1:-1};}
 if(f.kind==='axe')return {x:f.x,y:f.depth+Math.sin(age*1.5+f.phase)*.008,age,dir:-1};
 if(f.kind==='swimmer')return swimmerPosition(f,age);
 if(f.kind==='visitor'){
  const dir=f.dir||1,entry=dir===1?-.16:1.16;
  if(f.index===0){const x=age<2?entry+(f.moorX-entry)*age/2:age>20?f.moorX+dir*(age-20)*.65:f.moorX;return {x,y:.31,dir,age,phase:age>20?'leaving':age<2?'entering':'fishing',netAge:age<2||age>20?-1:(age-2)%6,hitAt:null};}
  // Cross the water in four seconds, then remain for 20 seconds after impact.
  const x=age<4?entry+dir*age*.28:age<24?(dir===1?.89:.07):(dir===1?.89:.07)+dir*(age-24)*.75;
  return {x,y:.31,dir,age,phase:age<4?'entering':age<24?'waiting':'leaving',netAge:-1,hitAt:4};
 }
 return {x:.5,y:.43,age,dir:-1};
}
export function worldResult(f,now){return {kind:f.kind,uid:f.uid,index:f.index,...(f.weight!==undefined?{weight:f.weight}:{}),...(f.form?{form:f.form}:{}),...worldPosition(f,now)};}

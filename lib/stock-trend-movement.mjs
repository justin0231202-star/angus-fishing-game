// Persist the run alongside the quote so refreshes, restarts and CAS retries
// cannot reset a run. A trend is a bias, not a guaranteed return.
export function stockTrendMovement(trend,rng){
 const last=trend.lastLeg===-1?-1:1,run=Number.isInteger(trend.run)?Math.max(0,trend.run):0;
 let leg=1;
 if(run>0){
  if(last===1)leg=run>=4||run>=2&&rng()<.35?-1:1;
  else leg=run<2&&rng()<.3?-1:1;
 }
 trend.run=leg===last?run+1:1;trend.lastLeg=leg;
 const percent=leg===1?1+Math.min(400,Math.floor(rng()*401))/100:.5+Math.min(150,Math.floor(rng()*151))/100;
 return trend.direction*leg*percent/100;
}

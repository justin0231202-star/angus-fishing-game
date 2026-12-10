import test from 'node:test';
import assert from 'node:assert/strict';
import {stockTrendMovement} from '../lib/stock-trend-movement.mjs';
function seeded(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
test('both directions include counter-moves and resume main direction, never endless same-way movement',()=>{
 for(const direction of [-1,1])for(const roll of [0,.5,.999999]){
  const tr={direction},legs=[];for(let n=0;n<30;n++){const m=stockTrendMovement(tr,()=>roll);legs.push(Math.sign(m)*direction);assert(Math.abs(m)>0&&Math.abs(m)<=.05);assert(tr.run<=(tr.lastLeg===1?4:2));}
  assert(legs.includes(-1));assert(legs.indexOf(1,legs.indexOf(-1))>0);
 }
});
test('seeded price paths retain bias over time with varied rebounds, magnitudes, and run lengths',()=>{
 for(const direction of [-1,1])for(let seed=1;seed<=100;seed++){
  const tr={direction},rng=seeded(seed),moves=[];let logReturn=0;
  for(let i=0;i<100;i++){const move=stockTrendMovement(tr,rng);moves.push(move);logReturn+=Math.log1p(move);const magnitude=Math.abs(move);assert(magnitude>=(tr.lastLeg===1?.01:.005)-1e-12);assert(magnitude<=(tr.lastLeg===1?.05:.02)+1e-12);}
  assert(logReturn*direction>0);assert(new Set(moves).size>10);
 }
});
test('serialized trend state preserves next leg; legacy trend without run state is supported',()=>{
 const tr={direction:-1};for(let i=0;i<4;i++)stockTrendMovement(tr,()=>.5);
 const restored=JSON.parse(JSON.stringify(tr));assert(stockTrendMovement(restored,()=>.5)>0);assert.equal(restored.lastLeg,-1);assert.equal(restored.run,1);
});

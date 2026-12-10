import {rollOutcome,slotOutcome,diceOutcome,FISH,WHEEL,randomInt} from '../public/arcade/core.mjs';

// Applied before a round is saved; retries always use its immutable outcome.
// All results, visuals and payouts describe the same outcome.
export const WIN_RETENTION=.6;
export const TILE_TRAPS=4;
export function balancedOutcome(game,options={},rng=Math.random){
 const outcome=rollOutcome(game,options,rng);
 if(!(outcome.multiplier>1||outcome.dragon)||rng()<WIN_RETENTION)return outcome;
 // Choose a non-winning outcome, bounded even for a pathological test RNG.
 for(let i=0;i<64;i++){
  const next=rollOutcome(game,options,rng);
  if(next.multiplier<=1&&!next.dragon)return next;
 }
 if(game==='slots')return slotOutcome([0,1,2]);
 if(game==='race'){const winner=(options.fish+1+randomInt(3,rng))%4;return {winner,selected:options.fish,multiplier:0,dragon:false,label:`${FISH[winner].name}第一名`};}
 if(game==='wheel'){const zeros=WHEEL.flatMap((v,i)=>v===0?[i]:[]);return {index:zeros[randomInt(zeros.length,rng)],multiplier:0,dragon:false,label:'海皇收下了本局投入'};}
 return diceOutcome(options.choice==='small'?[5,5,6]:options.choice==='large'?[1,2,3]:Number(options.total)===6?[4,5,6]:[1,2,3],options.choice,options.total);
}

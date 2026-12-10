import {paintPetEvolution} from './pet-evolution-art.mjs';
import {petArtPending} from './pet-sprites.mjs';
import {FrameClock} from './performance.mjs';
export function initPetEvolution(options){
 const $=id=>document.getElementById(id),dialog=$('petEvolutionDialog'),canvas=$('petEvolutionCanvas'),status=$('petEvolutionStatus'),continueButton=$('petEvolutionContinue'),retryButton=$('petEvolutionRetry');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=new FrameClock(reduced?30:60);let scene=null,elapsed=0,frame=0,busy=false,lastPhase=null;
 const key=()=>`angus-pet-evolution-v1:${options.owner()||''}`;
 function persist(){try{scene?localStorage.setItem(key(),JSON.stringify({owner:options.owner(),scene})):localStorage.removeItem(key());}catch{}}
 function restore(owner){cancelAnimationFrame(frame);frame=0;scene=null;busy=false;elapsed=0;lastPhase=null;clock.reset();if(dialog.open)dialog.close();
  try{const value=JSON.parse(localStorage.getItem(`angus-pet-evolution-v1:${owner}`)||'null');if(value?.owner===owner&&value.scene?.before?.target&&value.scene?.payload?.action==='evolve'){scene=value.scene;scene.confirmedAt=0;if(!scene.confirmed&&!scene.error)scene.networkError='上次進化結果尚待確認。';if(scene.error)scene.errorAt=0;}}catch{}
  return scene;
 }
 function begin(before,payload){if(scene?.payload?.id!==payload.id){if(!before)return;scene={before:structuredClone(before),payload:structuredClone(payload),confirmed:false};elapsed=0;lastPhase=null;clock.reset();}scene.networkError='';continueButton.hidden=true;retryButton.hidden=true;busy=true;persist();tick();options.sound?.('tap');}
 function confirm(after){if(!scene||!after)return;scene.after=structuredClone(after);scene.confirmed=true;scene.confirmedAt=elapsed;delete scene.error;scene.networkError='';busy=false;persist();tick();}
 function fail(message){if(!scene)return;scene.error=message;scene.errorAt=elapsed;busy=false;persist();tick();}
 function wait(message){if(!scene)return;scene.networkError=message;busy=false;persist();tick();}
 function tick(){if(!scene||!options.enabled())return;if(!dialog.open)options.open('petEvolutionDialog');if(!frame){clock.reset();frame=requestAnimationFrame(paint);}}
 function paint(time){frame=0;if(!scene||!dialog.open)return;const step=clock.step(time,document.hidden);if(step){const assets=options.assets(),artPending=scene.confirmed&&scene.after&&petArtPending(assets,scene.after.target,scene.after.stage);if(!artPending||elapsed<(reduced?1.2:2))elapsed+=step.dt;const height=canvas.clientWidth<600?760:600;if(canvas.height!==height)canvas.height=height;
  const visual=paintPetEvolution(canvas.getContext('2d'),canvas.width,canvas.height,elapsed,artPending?{...scene,confirmed:false}:scene,assets,reduced);
  if(visual.phase!==lastPhase){lastPhase=visual.phase;if(visual.phase==='reveal')options.sound?.('land');else if(visual.phase==='transform')options.sound?.('capture-shake');}
  status.textContent=scene.networkError?scene.networkError+' 可重試確認同一筆進化，不會重複消耗養分。':visual.label;
  continueButton.hidden=!visual.done;continueButton.textContent=scene.error?'返回寵物':'太好了！';retryButton.hidden=!scene.networkError||scene.confirmed||!!scene.error;retryButton.disabled=busy;
 }frame=requestAnimationFrame(paint);}
 function finish(){if(!scene)return;scene=null;persist();cancelAnimationFrame(frame);frame=0;dialog.close();options.onFinish?.();}
 continueButton.onclick=finish;retryButton.onclick=()=>{if(busy)return;busy=true;retryButton.disabled=true;options.retry(scene.payload);};
 dialog.addEventListener('cancel',event=>event.preventDefault());
 return {restore,begin,confirm,fail,wait,tick,get active(){return !!scene;},get before(){return scene?.before;},get payload(){return scene?.payload;}};
}

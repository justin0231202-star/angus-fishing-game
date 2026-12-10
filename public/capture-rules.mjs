import {hybridSprite} from './hybrid-art.mjs';
import {fusionSprite} from './fusion-art.mjs';
import {SPECIES,SWIMMERS,AKATSUKI,collectionKey} from './engine.mjs';

export {CAPTURE_BALLS,captureBall} from './capture-balls.mjs';
export const capturable=t=>!!t&&!t.hostile&&(
 t.kind==='released-pet'&&!!t.pet&&capturable(t.pet.target)||
 t.kind==='fish'&&Number.isInteger(t.index)&&!!SPECIES[t.index]&&!SPECIES[t.index].retired||
 t.kind==='swimmer'&&Number.isInteger(t.index)&&!!SWIMMERS[t.index]&&['normal','gold','blue','ultra'].includes(t.form)||
 t.kind==='visitor'&&[0,1].includes(t.index)||
 t.kind==='special'&&[0,1].includes(t.index)&&t.type===(t.index===0?'jiarong':'morris')
);
export const captureKey=t=>t.hybrid?'hybrid:'+t.hybrid.id:t.kind==='released-pet'?t.pet.targetKey:t.kind==='special'?`akatsuki:${t.type}`:collectionKey(t);
export function captureName(t){
 if(t.hybrid)return t.hybrid.name;
 if(t.kind==='released-pet')return `被野放的可憐寵物 · ${captureName(t.pet.target)} · LV.${t.pet.level}`;
 if(t.kind==='fish')return SPECIES[t.index]?.name||'海灣生物';
 if(t.kind==='swimmer')return ({normal:'',gold:'超賽・',blue:'超藍・',ultra:'自在極意功・'}[t.form]||'')+(SWIMMERS[t.index]?.name||'泳客');
 if(t.kind==='special')return AKATSUKI[t.type]?.name||'神祕來客';
 return t.index===0?'Morris':'Hamilton';
}
export function captureSprite(assets,t){
 if(!assets||!t)return null;
 if(t.hybrid)return hybridSprite(assets,t,captureSprite);
 if(t.kind==='released-pet')return captureSprite(assets,t.pet.target);
 if(t.kind==='fish')return SPECIES[t.index]?.fusion?fusionSprite(assets,SPECIES[t.index],t.index):assets.fish?.[t.index];
 if(t.kind==='swimmer')return assets[{normal:'swimmers',gold:'superSwimmers',blue:'blueSwimmers',ultra:'ultraSwimmers'}[t.form]]?.[t.index];
 if(t.kind==='special')return assets.akatsuki?.[t.index];
 return assets.npcBoats?.[t.index];
}
export function captureSnapshot(t){if(t.kind==='released-pet')return captureSnapshot(t.pet.target);return {kind:t.kind,index:t.index,...(t.hybrid?{hybrid:t.hybrid}:{}),...(t.form?{form:t.form}:{}),...(t.type?{type:t.type}:{}),...(Number.isFinite(t.weight)?{weight:t.weight}:{})};}
export function visibleCaptureTargets(rows,now,position){return rows.filter(t=>capturable(t)&&!t.owner&&(!t.expires||t.expires>now)).filter(t=>{const p=position(t,now);return p.x>=.03&&p.x<=.97&&p.y>=.25&&p.y<=.95;});}

// Released companions receive an additive 50 percentage-point bonus.
export const captureRate=(ball,target)=>Math.min(1,Math.max(0,ball.rate+(target?.kind==='released-pet' ? .5 : 0)));

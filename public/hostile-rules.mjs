import {SPECIES} from './engine.mjs';
export function hostileState(f){if(!f?.hostile)return f;const maxHp=Number.isFinite(f.maxHp)&&f.maxHp>0?Math.round(f.maxHp):Math.round(600+(SPECIES[f.index]?.pull||.5)*400);return {...f,maxHp,hp:Math.max(0,Math.min(maxHp,Number.isFinite(f.hp)?f.hp:maxHp))};}
export const hostileHitDamage=(f,damage)=>Math.min(hostileState(f).hp,Math.max(1,Math.floor(damage)),Math.max(1,Math.floor(hostileState(f).maxHp*.4)));
export const characterHostileDamage=(skill,level,rank)=>({harpoon:60+level*6+rank*20,blast:120+level*8+rank*35,chain:90+level*7+rank*28,ultimate:300+level*10+rank*70})[skill]||0;
export function receiveHostileHit(engine,event,now=Date.now()){
 engine.hostileHits??=[];if(engine.hostileHits.some(e=>e.id===event.id&&e.ownerId===event.ownerId))return;
 engine.hostileHits.push({...event,visualAt:now});engine.hostileHits=engine.hostileHits.slice(-16);
 for(const hit of event.hits||[]){const f=(engine.fish||[]).find(f=>f.uid===hit.uid);if(f)Object.assign(f,{hp:hit.hp,maxHp:hit.maxHp});if(hit.killed){engine.skillVictims??=new Map();engine.skillVictims.set(hit.uid,engine.time+10);}}
}

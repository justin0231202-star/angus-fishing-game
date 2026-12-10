import {habitatFish,SPECIES} from './engine.mjs';
import {fishingLevel} from './catalog.mjs';
export const HOSTILE_CHANCE=.005,HOSTILE_INTERVAL=6000,HOSTILE_REACH=.16;
export const safeRealm=realm=>realm==='sunny';
export const playerMaxHp=xp=>100+(fishingLevel(Number(xp)||0).level-1)*10;
// Two local species have a rare aggressive variant; ordinary specimens stay peaceful.
export const hostileSpecies=realm=>safeRealm(realm)?[]:habitatFish(realm).slice(-2);
export function hostileSpawn(realm,roll,pick){const pool=hostileSpecies(realm);return pool.length&&roll<HOSTILE_CHANCE?pool[Math.min(pool.length-1,Math.floor(pick*pool.length))]:-1;}
export const hostileDamage=index=>Math.round(12+(SPECIES[index]?.pull||0)*16);
export function drawPlayerHealth(ctx,x,y,hp,maxHp,own=false){
 if(!Number.isFinite(hp)||!Number.isFinite(maxHp)||maxHp<=0)return;
 const width=78,ratio=Math.max(0,Math.min(1,hp/maxHp));ctx.save();
 ctx.fillStyle='#102d36';ctx.fillRect(x-width/2-2,y-2,width+4,16);
 ctx.fillStyle='#344954';ctx.fillRect(x-width/2,y,width,12);
 ctx.fillStyle=own?'#67e5bb':'#ff8c9c';ctx.fillRect(x-width/2,y,width*ratio,12);
 ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(`${Math.max(0,Math.min(maxHp,Math.ceil(hp)))} / ${maxHp}`,x,y+9);ctx.restore();
}

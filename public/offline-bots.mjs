import {MAP_SCENES,habitatFish} from './engine.mjs';
const realms=['sunny','hell',...MAP_SCENES.map(s=>s.id)];
export function botSeed(id){let hash=2166136261;for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;}
export function botRealm(id){return realms[botSeed(id)%realms.length];}
export function botPose(seed,now){
 const seconds=now/1000,cycle=26,age=((seconds+seed%cycle)%cycle+cycle)%cycle,anchor=.15+(seed%701)/1000;
 const x=Math.max(.09,Math.min(.91,anchor+Math.sin(seconds*.13+seed)*.065)),aim=Math.max(.08,Math.min(.94,x+((seed%2)?.12:-.12))),depth=.48+(seed%30)/100;
 let state='idle',hookX=aim,hookY=.36,landing=0;
 if(age<4)state='idle';
 else if(age<6){state='casting';const p=(age-4)/2;hookX=x+(aim-x)*p;hookY=.25+.11*p-Math.sin(p*Math.PI)*.08;}
 else if(age<14){state='sinking';hookY=.36+(depth-.36)*(age-6)/8;}
 else if(age<22){state='fight';hookX=aim+Math.sin(seconds*6+seed)*.012;hookY=depth-(depth-.38)*(age-14)/8;}
 else if(age<24){state='landing';landing=(age-22)/2;hookX=aim+(x-aim)*landing;hookY=.38-.22*Math.sin(landing*Math.PI);}
 return {x,hookX,hookY,state,landing,fishIndex:habitatFish(realms[seed%realms.length])[seed%habitatFish(realms[seed%realms.length]).length]};
}

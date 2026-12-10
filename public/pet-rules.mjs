import {FUSION_RECIPES} from './fusion-data.mjs';
import {SPECIES} from './engine.mjs';
import {captureKey,captureName} from './capture-rules.mjs';
export const PET_STAGES=[{level:1,name:'幼生',title:'初生契約',scale:.72},{level:20,name:'成長',title:'戰裝成長',scale:.9},{level:50,name:'覺醒',title:'靈紋覺醒',scale:1.04},{level:100,name:'神話',title:'神域降臨',scale:1.22}];
export const PET_INTERVAL=6000;
export const EVOLUTION_COSTS=[0,1,2,4];
export const petStage=(stage=0)=>Math.max(0,Math.min(3,Math.floor(Number(stage)||0)));
export function evolutionRequirement(pet){const next=petStage(pet.stage)+1;return next>3?null:{stage:next,level:PET_STAGES[next].level,count:EVOLUTION_COSTS[next]};}
export const petRequiredXp=level=>15*(Math.max(1,Math.min(100,level))-1)**2;
export function petProgress(xp=0,evolvedStage=0){xp=Math.max(0,Math.min(petRequiredXp(100),Number(xp)||0));const level=Math.min(100,Math.floor(Math.sqrt(xp/15))+1),stage=petStage(evolvedStage);return {xp,level,stage,into:xp-petRequiredXp(level),next:level===100?0:petRequiredXp(level+1)-petRequiredXp(level)};}
export function petLoyalty(row){return Math.max(0,Math.min(100,Math.floor(row.loyalty??(50+2*(petProgress(row.xp).level-1)))));}
export const petLevelSql=(xp='xp')=>'CASE '+Array.from({length:99},(_,i)=>100-i).map(level=>`WHEN ${xp}>=${petRequiredXp(level)} THEN ${level}`).join(' ')+' ELSE 1 END';
const skillNames=['珊瑚火花','銀潮連射','蝶翼幻刃','疾流突刺','赤鱗爆炎','巨口震波','毒針風暴','破浪重擊','紫羽聖光','錦運水炮','蒼藍穿刺','黃金龍息','玄甲反震','怒濤鐵拳','流光尾刃','千棘爆射','深淵誘光','雙鉗斷浪',null,'熔岩雷蛇','白骨啃噬','魔鉗斷魂','地獄三重奏','刷卡突進','晶片過載','通宵狂潮','分紅金雨','飛雷苦無','幻瞳水牢','千影連擊','九尾尾獸彈','星航泡彈','隕石墜擊','重力封鎖','月隕鯨歌','草裙旋舞','巨浪滑翔','椰核爆裂','火山日輪','泡泡連環','毛巾旋封','蒸汽噴流','搓澡龍捲','閘極脈衝','極寒散熱','晶圓光切','滿良率龍炮','貢丸彈射','金針穿心','千層水刃','麻辣煉獄','逗貓閃鞭','肉泥誘惑','罐罐重砲','Oreo 星河喵鳴','忘憂魂霧','冥蝶紙刃','幽魂穿梭','忘川渡魂曲','紙卷束縛','刷棘風暴','鴨鳴衝波','黃金通天流'];
skillNames.push('幽燈引魂','偽面幻牢','棺甲斷潮','幽港沉船曲');
const mistModes={'ghost-lantern-jelly':'light','false-mask-octopus':'void','coffin-hermit-crab':'blade','mist-wreck-king':'wave'};
const modes=['burst','chain','blade','dash','flame','wave','spike','dash','light','wave','blade','light','wave','burst','blade','spike','light','blade'];
export const PET_MODES={burst:'爆發',chain:'連鎖',blade:'斬擊',dash:'突進',flame:'烈焰',wave:'衝擊',spike:'散射',light:'光束',net:'撒網',void:'引力'};
const people=[
 ...['normal','gold','blue','ultra'].flatMap((form,i)=>[0,1].map(index=>({target:{kind:'swimmer',index,form},skill:[['吉米水拳','加溶鐵掌'],['超賽龍拳','金焰衝擊'],['蒼藍龜派氣功','蒼藍終極閃光'],['無心連舞','極意瞬擊']][i][index],mode:i===3?'dash':i===2?'light':i===1?'flame':'burst'}))),
 {target:{kind:'visitor',index:0},skill:'天羅地網',mode:'net'},{target:{kind:'visitor',index:1},skill:'暴走衝撞',mode:'dash'},
 {target:{kind:'special',index:0,type:'jiarong'},skill:'神羅天征',mode:'void'},{target:{kind:'special',index:1,type:'morris'},skill:'天照黑焰',mode:'flame'}
];
const make=(target,skill,mode,i)=>({key:captureKey(target),target,name:captureName(target),skill,mode,accent:['#84f3ff','#ffad75','#c9a3ff','#a9f59b','#ffe18c','#ff9fc9'][i%6],hue:(i*37+62)%360,crest:i%4,power:1.05+(i%7)*.055,reach:.22+(i%5)*.025,king:!!SPECIES[target.kind==='fish'?target.index:-1]?.king});
export const PET_CATALOG=[...SPECIES.flatMap((s,i)=>s.retired?[]:[make({kind:'fish',index:i},FUSION_RECIPES.find(r=>r.speciesId===s.id)?.skill||skillNames[i],FUSION_RECIPES.find(r=>r.speciesId===s.id)?.mode||mistModes[s.id]||modes[i%modes.length],i)]),...people.map((p,i)=>make(p.target,p.skill,p.mode,63+i))];
export const petDefinition=target=>{if(target?.hybrid){const base=PET_CATALOG.find(p=>p.key===captureKey({...target,hybrid:undefined}));return base?{...base,target,key:captureKey(target),name:captureName(target),skill:'縫合・'+base.skill}:null;}return PET_CATALOG.find(p=>p.key===(typeof target==='string'?target:captureKey(target)));};
export function petStats(target,xp=0,evolvedStage=0){const def=petDefinition(target),progress=petProgress(xp,evolvedStage);if(!def)return null;const {level,stage}=progress;
 return {...progress,proc:Math.min(.6,.08+(level-1)*.0045),chance:Math.min(.6,.12+level*.0028+stage*.025),power:def.power+stage*.2,count:['chain','spike','net','wave','void'].includes(def.mode)?Math.min(3,2+(stage>=2?1:0)):1,radius:def.reach+stage*.045,interval:PET_INTERVAL};
}
export function publicPet(row){if(!row)return null;const target=typeof row.target==='string'?JSON.parse(row.target):row.target,def=petDefinition(target);if(!def)return null;
 const progress=petProgress(row.xp,row.stage),maxHp=(100+progress.level*5+progress.stage*40)*(row.zombie?2:1);
 return {businessSeed:petBusinessCareer(row).seed,companyJob:row.company_job||'',id:row.id,key:def.key,target,name:def.name,...progress,loyalty:petLoyalty(row),maxHp,hp:row.dead?0:Math.max(0,maxHp-(row.wounds||0)),dead:!!row.dead,zombie:!!row.zombie,dueling:true};
}

export function petBusinessCareer(row){const career=typeof row.business_career==='string'?JSON.parse(row.business_career||'{}'):row.business_career||{};return {...career,seed:career.seed||row.id};}

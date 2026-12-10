import {JOB_SKILLS,jobSkill,jobProgress} from './professions.mjs';
import {fishingLevel} from './xp-equipment.mjs';
export const SKILL_PRICES=[0,5000,15000,40000,100000];
export const SKILLS=[
 {id:'harpoon',name:'魚叉突刺',glyph:'➶',color:'#ff8b7a',levels:[1,10,20,35,50],summary:'點選狂暴生物，投擲魚叉削減生命。'},
 {id:'steady',name:'穩定收線',glyph:'◎',color:'#83e5bd',levels:[5,10,15,20,25],passive:true,summary:'穩住魚線，擴大收線綠區。'},
 {id:'blast',name:'爆破魚鉤',glyph:'✹',color:'#ffba71',levels:[10,15,20,25,30],summary:'未瞄準時捕獲附近魚群；瞄準狂暴生物則造成爆破傷害。'},
 {id:'chain',name:'連鎖雷擊',glyph:'ϟ',color:'#86d9ff',levels:[20,25,30,35,40],summary:'電弧穿過海水；鎖定狂暴生物時連鎖扣血，未鎖定則捕獲普通魚。'},
 {id:'helper',name:'奴役',glyph:'◈',color:'#c7a7ff',levels:[30,35,40,45,50],summary:'指定同場線上玩家或離線機器人，替你代釣賺 Token。'},
 {id:'ultimate',name:'深海大絕',glyph:'✧',color:'#a1f2ee',levels:[40,43,46,48,50],summary:'展開深海漩渦；瞄準狂暴生物時改為造成範圍傷害。'}
];
SKILLS.push(...JOB_SKILLS);
export const skillById=id=>SKILLS.find(s=>s.id===id);
export function skillRank(player,id){const skill=skillById(id);if(!skill)return 0;if(skill.profession)return player?.profession===skill.profession&&jobProgress(player.jobXp).level>=skill.levels[0]?1:0;if(player?.isGm)return 5;const level=fishingLevel(player?.fishingXp||0).level;if(level<skill.levels[0])return 0;return Math.max(1,Math.min(5,Math.floor(player?.skillRanks?.[id]||1)));}
export function skillStats(id,rank=1){const job=jobSkill(id);if(job)return {radius:.5,count:job.count,cooldown:job.cooldown};const r=Math.max(1,Math.min(5,rank));return {
 harpoon:{radius:.8,count:1,cooldown:5},steady:{width:r*.025,cooldown:0},blast:{radius:.22+r*.025,count:2+r,cooldown:5},
 chain:{radius:1.5,count:2+r,cooldown:5},helper:{radius:1.5,count:1,interval:5,duration:10+r*10,cooldown:5},
 ultimate:{radius:.30+r*.055,count:14,cooldown:5}
}[id];}
export function skillDescription(id,rank){const job=jobSkill(id);if(job)return `${job.summary} · 冷卻 ${job.cooldown} 秒`;const v=skillStats(id,rank);if(id==='harpoon')return '指定狂暴生物造成單體傷害 · 冷卻 5 秒';if(id==='steady')return `綠區增加 ${(v.width*100).toFixed(1).replace('.0','')} 個百分點`;
 if(id==='helper')return `指定 1 位目標，持續 ${v.duration} 秒 · 立即代釣，之後每 5 秒 1 尾 · 冷卻 ${v.cooldown} 秒`;
 return `${id==='chain'?'連鎖':id==='ultimate'?'範圍':'附近'}最多 ${v.count} 尾 · ${id==='chain'?'':`範圍 ${Math.round(v.radius*100)}% · `}冷卻 ${v.cooldown} 秒`;
}
export const requiredXp=(level)=>60*(level-1)**2;

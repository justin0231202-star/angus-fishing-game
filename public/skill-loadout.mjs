import {SKILLS} from './skills.mjs';
export const SLOT_KEYS=['KeyQ','KeyW','KeyE','KeyR'];
export const DEFAULT_LOADOUT=['harpoon','blast','chain','ultimate'];
export function normalizeLoadout(value){if(!Array.isArray(value))return [...DEFAULT_LOADOUT];const seen=new Set();return Array.from({length:4},(_,i)=>{const id=value[i];if(!SKILLS.some(s=>s.id===id&&!s.passive)||seen.has(id))return null;seen.add(id);return id;});}
export function assignSkill(value,slot,id){const next=normalizeLoadout(value);if(slot<0||slot>3||!Number.isInteger(slot))return next;if(id!==null&&!SKILLS.some(s=>s.id===id&&!s.passive))return next;const old=next[slot],other=id===null?-1:next.indexOf(id);next[slot]=id;if(other>=0&&other!==slot)next[other]=old;return next;}
export function skillKeySlot(event){if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.isComposing)return -1;return SLOT_KEYS.indexOf(event.code);}

export function clickAttackSkill(loadout,player,now,rank){if(!player)return null;const jobs=SKILLS.filter(s=>s.profession&&s.profession===player.profession&&!['guard','pet-heal','pet-guard','pet-power','share','group-guard','beg','dash','evade','counter','rest'].includes(s.mode)).sort((a,b)=>b.index-a.index).map(s=>s.id);return [...jobs,...(player.profession?[]:['ultimate','chain','blast','harpoon'])].find(id=>loadout.includes(id)&&rank(player,id)>0&&(player.jobCooldowns?.[id]||player.skillCooldowns?.[id]||0)<=now)||null;}

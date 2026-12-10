import {XP_EQUIPMENT,equipmentBonus,fishingLevel} from './xp-equipment.mjs';
import {gearArt,LOOKS} from './equipment-art.mjs';
const format=n=>n.toLocaleString('zh-TW');
export const premiumArt=item=>gearArt({...item,id:item.artId});
export function premiumShopMarkup(record,category,busy){
 const bonus=equipmentBonus(record),lv=fishingLevel(record.fishingXp),slots={rod:'釣竿',hook:'魚鉤',boat:'船隻'};
 return `<div class="premium-heading"><div><span>THE ANGLER'S COLLECTION · 獨立販售</span><h3>把喜歡的風格，帶進每次出航。</h3><p>木紋、晶石、星光。為每一竿，添上一點不凡。</p></div><b>經驗裝備</b></div>
 <section class="premium-summary"><div><small>目前手釣經驗加成</small><strong>+${bonus}<i>%</i></strong></div><p>原本 100 XP <span>→</span> <b>${100+bonus} XP</b><small>釣竿、魚鉤、船隻各一件，加成最高 +50%。</small></p><div class="premium-level">Lv.${lv.level}<small>${lv.needed===0?'釣魚等級已滿':`再 ${format(lv.remaining)} XP 升級`}</small></div></section>
 <div class="premium-loadout">${Object.entries(slots).map(([slot,name])=>{const item=XP_EQUIPMENT.find(i=>i.id===record.equipment?.[slot]);return `<div><small>${name}</small><b>${item?.name||'一般裝備'}</b><span>經驗 +${item?.xpBonus||0}%</span></div>`;}).join('')}</div>
 <div class="premium-tabs" role="group" aria-label="經驗裝備種類">${Object.entries(slots).map(([slot,name])=>`<button data-premium-category="${slot}" aria-pressed="${slot===category}">${name} <small>03</small></button>`).join('')}</div>
 <div class="premium-grid">${XP_EQUIPMENT.filter(i=>i.category===category).map(item=>{
 const owned=record.inventory.includes(item.id),equipped=record.equipment[item.category]===item.id,look=LOOKS[item.artId],after=equipmentBonus({...record,inventory:[...record.inventory,item.id],equipment:{...record.equipment,[item.category]:item.id}});
 return `<article class="premium-card ${equipped?'equipped':''}" style="--gear-accent:${look.accent}"><div class="premium-rarity">${['','研習','探索','珍藏'][item.tier]}<span>${'✦'.repeat(item.tier)}</span></div><button class="premium-art" data-premium-preview="${item.id}" aria-label="放大查看${item.name}">${premiumArt(item)}<span>放大外觀 ↗</span></button><h3>${item.name}</h3><div class="premium-bonus">手釣經驗 <b>+${item.xpBonus}%</b></div><p>${look.material}</p><div class="premium-compare">裝備後總加成 <b>+${after}%</b></div><div class="premium-price">${format(item.price)} <small>Token</small></div><button class="premium-buy" data-premium-buy="${item.id}" ${busy||equipped||(!owned&&!record.isGm&&record.score<item.price)?'disabled':''}>${equipped?'✓ 已裝備':busy?'儲存中…':owned?'換上裝備':!record.isGm&&record.score<item.price?'Token 不足':'購買並裝備'}</button>${owned?'<small class="premium-owned">永久擁有 · 免費換裝</small>':''}</article>`;}).join('')}</div>
 <p class="premium-footnote">只有裝備中的商品生效。經驗來自手動釣獲生物，最高 Lv.70，從 Lv.50 升級起每級所需 XP 為原公式的 100 倍；雷擊、炸彈、離線與副本不增加 XP。這是獨立商品系列，原有造型仍可自由換裝。</p>`;
}

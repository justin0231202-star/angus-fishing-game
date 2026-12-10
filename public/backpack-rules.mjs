export const BACKPACK_SIZE=24;
export const POTIONS=[{id:'red-potion',name:'人物紅色藥水',field:'redPotions',column:'red_potions',icon:'🧪',price:10000,heal:50},{id:'pet-red-potion',name:'寵物紅色藥水',field:'petRedPotions',column:'pet_red_potions',icon:'🐾',price:10000,heal:50}];
const definitions=[
 ['fake-news','假情報卡','fakeNews','📰','發布未證實的公司利多／利空傳聞，不直接修改行情'],
 ['stock-bottle','瓶中信','stockBottles','🍾','製造隨機股市消息，影響單一公司或產業 1～10%，持續 5～60 個開盤分鐘'],
 ['robbery-card','強劫卡','robberyCards','🦹','指定玩家與金額，押同額保證金，等待對方猜人'],
 ['pistol','手槍','pistols','🔫','指定玩家攻擊'],['sticky-hand','黏黏手','stickyHands','🫳','瞄準玩家並拉到同一地圖'],['depth-bomb','水雷（深水炸彈）','bombs','💣','沿用深水炸彈的爆破效果'],['dead-branch','枯樹枝','deadBranches','🪵','召喚狂暴生物；晴日海灣不可使用'],['nuke','核彈','nukes','☢','確認後攻擊其他全體玩家'],
 ['red-potion','人物紅色藥水','redPotions','🧪','恢復人物 50 HP'],['pet-red-potion','寵物紅色藥水','petRedPotions','🐾','指定自己一隻存活寵物恢復 50 HP'],
 ['rebirth-card','死者甦醒','rebirthCards','☥','前往寵物分頁選擇死亡寵物復活'],['pet-candy','神奇軟糖','petCandy','🍬','前往寵物分頁選擇寵物升級'],['pet-sale-card','寵物販賣卡','petSaleCards','🎫','前往競標區使用'],
 ['capture-basic','精靈球','ballBasic','🔴','開啟捕捉介面'],['capture-great','高級球','ballGreat','🔵','開啟捕捉介面'],['capture-ultra','超高級球','ballUltra','🟡','開啟捕捉介面'],['capture-master','大師球','ballMaster','🟣','開啟捕捉介面'],
 ['challenge-letter','挑戰書','challengeLetters','📜','指定一位同地圖的線上玩家單挑'],
 ['profession-change-card','職業轉換卡','professionChangeCards','🔀','選擇新的職業，保留等級與經驗'],
 ['third-hand','第三隻手','hands','🖐','選擇玩家摸取缺少的龍珠'],['rename-card','改名卡','renameCards','名','到商城使用改名卡'],['map','異世界地圖','maps','🗺','到任務欄使用地圖'],['gold-axe','金斧頭','goldAxes','🪓','在寵物分頁查看可使用的進化'],['silver-axe','銀斧頭','silverAxes','🪓','在寵物分頁查看可使用的進化']
];
export const BACKPACK_ITEMS=definitions.map(([id,name,field,icon,description])=>({id,name,field,icon,description}));
const gmUnlimited=new Set(['profession-change-card','pistol','sticky-hand','depth-bomb','dead-branch','nuke','red-potion','pet-red-potion','rebirth-card','pet-candy','pet-sale-card','capture-basic','capture-great','capture-ultra','capture-master','third-hand','rename-card','map']);
export function backpackStacks(player){return BACKPACK_ITEMS.map(item=>({...item,count:player?.isGm&&gmUnlimited.has(item.id)?Infinity:Math.max(0,Math.floor(player?.[item.field]||0))})).filter(item=>item.count>0);}

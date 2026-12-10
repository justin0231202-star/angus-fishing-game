import {ROBBERY_CARD_PRICE} from './robbery-rules.mjs';
import {POTIONS} from './backpack-rules.mjs';
import {PROFESSION_ITEMS} from './professions.mjs';
import {DRAGON_ITEMS} from './dragon-wardrobe.mjs';
import {TROLL_FACES} from './face-art.mjs';
import {JOURNEY_ITEMS} from './journey-gear.mjs';
import {CAPTURE_BALLS} from './capture-balls.mjs';
import {XP_EQUIPMENT} from './xp-equipment.mjs';
export const SHOP_ITEMS=[
 {id:'fake-news',category:'supplies',name:'假情報卡',price:100000,consumable:true,icon:'📰',description:'在背包選擇公司與利多／利空傳聞，發布未證實新聞與跑馬燈。消息本身不直接修改股價。'},
 {id:'robbery-card',category:'supplies',name:'強劫卡',price:ROBBERY_CARD_PRICE,consumable:true,icon:'🦹',description:'從背包指定玩家與金額；雙方各凍結同額 Token。受害者猜對拿回款項並取得保證金，猜錯兩筆歸強劫者。每宗只能猜一次，未猜前持續保管。'},
 ...POTIONS.map(p=>({...p,category:'supplies',consumable:true,description:p.id==='red-potion'?'從背包使用，人物恢復 50 HP；滿血不消耗。':'從背包指定自己一隻存活寵物恢復 50 HP；不能復活。'})),
 {id:'challenge-letter',category:'supplies',name:'挑戰書',price:50000,consumable:true,icon:'📜',description:'從背包指定同地圖線上玩家單挑。送出消耗 1 張，對方接受後才開戰。'},
 {id:'pet-sale-card',category:'supplies',name:'寵物販賣卡',price:500000,consumable:true,icon:'🎫',description:'在寵物競標區指定玩家的一隻寵物上架（公開前主人），台灣時間當日 18:00 結標；下班後或週末順延至下一工作日 18:00，得標款歸使用卡片的人；無人出價退回原主人。'},
 {id:'dead-branch',category:'supplies',name:'枯樹枝',price:50000,consumable:true,icon:'🪵',description:'召喚一隻隨機當地狂暴生物，會攻擊人物與寵物。未擊敗會持續留場，可連續召喚至每地圖 20 隻；晴日海灣不可使用。'},
 ...TROLL_FACES.map(face=>({id:`face-${face.id}`,category:'face',name:face.name,price:face.price,faceStyle:face.id})),
 ...DRAGON_ITEMS,
 ...PROFESSION_ITEMS,
 ...JOURNEY_ITEMS,
 ...XP_EQUIPMENT,
 ...CAPTURE_BALLS.map(ball=>({...ball,category:'capture',consumable:true,description:ball.purchaseLocked?'捕獲率 100% · 僅由 GM 贈送，持有者可使用。':`捕獲率 ${ball.rate*100}% · 每次消耗 1 顆，成功後收藏至個人水族箱。`})),
 {id:'hook-silver',category:'hook',name:'銀月小鉤',size:'小',price:500,art:0,radius:1.1},
 {id:'hook-jade',category:'hook',name:'翡翠小鉤',size:'小',price:500,art:1,radius:1.1},
 {id:'hook-copper',category:'hook',name:'赤銅中鉤',size:'中',price:1000,art:2,radius:1.3},
 {id:'hook-crystal',category:'hook',name:'紫晶中鉤',size:'中',price:1000,art:3,radius:1.3},
 {id:'hook-dragon',category:'hook',name:'龍王大鉤',size:'大',price:5000,art:4,radius:1.6},
 {id:'rod-bamboo',category:'rod',name:'青竹釣竿',price:500,art:5,color:'#71aa4d'},
 {id:'rod-coral',category:'rod',name:'珊瑚釣竿',price:1000,art:6,color:'#f36e5c'},
 {id:'rod-ice',category:'rod',name:'冰霜釣竿',price:1800,art:7,color:'#80e6ff'},
 {id:'rod-star',category:'rod',name:'星河釣竿',price:3000,art:8,color:'#c68aff'},
 {id:'rod-dragon',category:'rod',name:'金龍釣竿',price:4500,art:9,color:'#ffd467'},
 {id:'boat-teal',category:'boat',name:'翡翠木舟',price:1000,art:0},
 {id:'boat-coral',category:'boat',name:'珊瑚快艇',price:2000,art:1},
 {id:'boat-yacht',category:'boat',name:'白浪遊艇',price:3500,art:2},
 {id:'boat-star',category:'boat',name:'星河幻舟',price:6000,art:3},
 {id:'boat-dragon',category:'boat',name:'黃金龍舟',price:9000,art:4},
 {id:'outfit-sailor',category:'outfit',name:'海軍水手服',price:1000,art:0},
 {id:'outfit-space',category:'outfit',name:'橘色太空裝',price:2500,art:1},
 {id:'outfit-ninja',category:'outfit',name:'紅雲忍者袍',price:4000,art:2},
 {id:'hair-black',category:'hair',name:'俐落黑短髮',price:500,art:3},
 {id:'hair-gold',category:'hair',name:'金色爆氣髮',price:2000,art:4},
 {id:'hair-blue',category:'hair',name:'冰藍刺蝟髮',price:3000,art:5},
 {id:'face-smile',category:'face',name:'陽光微笑',price:500,art:6},
 {id:'face-fierce',category:'face',name:'認真決勝臉',price:1000,art:7},
 {id:'face-silly',category:'face',name:'搞怪吐舌臉',price:1500,art:8},
 {id:'hair-violet',category:'hair',name:'紫藤高馬尾',price:2200,art:12},
 {id:'hair-mohawk',category:'hair',name:'翡翠龐克頭',price:2800,art:13},
 {id:'hair-silver',category:'hair',name:'月光銀長髮',price:3800,art:14},
 {id:'outfit-pirate',category:'outfit',name:'尋寶海盜裝',price:3200,art:9},
 {id:'outfit-lab',category:'outfit',name:'加班實驗白袍',price:2400,art:10},
 {id:'outfit-rain',category:'outfit',name:'暴風雨衣',price:1800,art:11},
 {id:'rod-lightning',category:'rod',name:'雷霆長槍竿',price:5500,art:10},
 {id:'rod-flamingo',category:'rod',name:'紅鶴彎彎竿',price:3200,art:11},
 {id:'rod-octopus',category:'rod',name:'章魚觸手竿',price:6500,art:12},
 {id:'boat-duck',category:'boat',name:'小黃鴨漂漂船',price:4500,art:5,customHull:true},
 {id:'boat-ufo',category:'boat',name:'外星飛碟船',price:7500,art:6,customHull:true},
 {id:'boat-ramen',category:'boat',name:'豚骨拉麵船',price:5500,art:7,customHull:true},
 {id:'depth-bomb',category:'supplies',name:'深水炸彈',price:5000,consumable:true,icon:'💣'},
 {id:'nuke',category:'supplies',name:'核彈',price:100000,consumable:true,icon:'☢',description:'跨地圖攻擊其他全體玩家，每人 −50,000 Token。離線玩家也會收到通知。'},
 {id:'sticky-hand',category:'supplies',name:'黏黏手',price:30000,consumable:true,icon:'🫳',description:'選擇其他玩家，消耗 1 個，將對方拉到自己所在的地圖；離線玩家下次登入會在新地圖。'},
 {id:'third-hand',category:'supplies',name:'第三隻手',price:20000,consumable:true,icon:'🖐️'},
 {id:'pistol',category:'supplies',name:'手槍',price:20000,consumable:true,icon:'🎯'},
 {id:'pet-candy',category:'supplies',name:'神奇軟糖',price:100000,consumable:true,icon:'🍬',description:'在「我的寵物」選一隻夥伴餵食，每顆升 1 等，保留本級已累積的 XP。'},
 {id:'rebirth-card',category:'supplies',name:'死者甦醒',price:50000,consumable:true,icon:'☥',description:'每張可讓一隻陣亡寵物滿血復活。在「我的寵物」選擇要復活的夥伴。'},
 {id:'profession-change-card',category:'supplies',name:'職業轉換卡',price:500000,consumable:true,icon:'🔀',description:'已轉職玩家可在背包選擇其他職業。保留職業等級與經驗，原職業專屬造型會卸下。'},
 {id:'rename-card',category:'supplies',name:'改名卡',price:10000,consumable:true,icon:'名'}
];
export const shopItem=id=>SHOP_ITEMS.find(item=>item.id===id);
export const SUPPLY_COLUMNS=Object.freeze({'fake-news':'fake_news','robbery-card':'robbery_cards','challenge-letter':'challenge_letters','profession-change-card':'profession_change_cards','red-potion':'red_potions','pet-red-potion':'pet_red_potions','pet-sale-card':'pet_sale_cards','dead-branch':'dead_branches','pet-candy':'pet_candy','rebirth-card':'rebirth_cards','capture-basic':'ball_basic','capture-great':'ball_great','capture-ultra':'ball_ultra','capture-master':'ball_master','sticky-hand':'sticky_hands',pistol:'pistols','third-hand':'hands','depth-bomb':'bombs','rename-card':'rename_cards',nuke:'nukes',map:'maps','gold-axe':'gold_axes','silver-axe':'silver_axes'});
export const MAX_PURCHASE_QUANTITY=999,MAX_GIFT_QUANTITY=9999;
export const GM_GIFT_ITEMS=[...SHOP_ITEMS.filter(item=>!item.locked&&!item.profession),{id:'gold-axe',category:'supplies',name:'金斧頭',consumable:true},{id:'silver-axe',category:'supplies',name:'銀斧頭',consumable:true},{id:'map',category:'supplies',name:'異世界地圖',consumable:true,icon:'🗺️'}];
export const stormCharges=record=>Math.max(0,Math.floor((record?.earned||0)/1000)-(record?.stormUses||0));

export {equipmentBonus,fishingLevel,manualCatchXp,XP_MAX} from './xp-equipment.mjs';

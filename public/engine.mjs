import {FUSION_RECIPES} from './fusion-data.mjs';
import {AXES,isAxe} from './axe-rules.mjs';
import {shopItem} from './catalog.mjs';
export const SPECIES = [
  {id:'clownfish',name:'小丑魚',rarity:'常見',tier:'common',weight:[.12,.55],points:80,pull:.15,spawn:24,depth:[.40,.59],size:62,quote:'小小一尾，帶著整片海的快樂。'},
  {id:'sardine',name:'沙丁魚',rarity:'常見',tier:'common',weight:[.08,.4],points:60,pull:.1,spawn:23,depth:[.43,.64],size:59,quote:'銀光一閃，今天的好運上鉤了。'},
  {id:'butterfly',name:'蝴蝶魚',rarity:'常見',tier:'common',weight:[.2,.85],points:100,pull:.22,spawn:20,depth:[.45,.64],size:67,quote:'穿著條紋衣，在海裡翩翩起舞。'},
  {id:'mackerel',name:'鯖魚',rarity:'常見',tier:'common',weight:[.4,1.5],points:130,pull:.3,spawn:17,depth:[.47,.7],size:82,quote:'跑得很快，但你的手更快。'},
  {id:'snapper',name:'紅鯛',rarity:'少見',tier:'uncommon',weight:[.7,2.8],points:200,pull:.4,spawn:12,depth:[.53,.74],size:88,quote:'紅通通的好彩頭，送給今天的你。'},
  {id:'bass',name:'大嘴鱸魚',rarity:'少見',tier:'uncommon',weight:[1.2,5.5],points:260,pull:.48,spawn:11,depth:[.57,.81],size:112,quote:'嘴巴很大，脾氣也不小！'},
  {id:'puffer',name:'河豚',rarity:'少見',tier:'uncommon',weight:[.4,1.8],points:230,pull:.36,spawn:9,depth:[.55,.78],size:77,quote:'氣噗噗的海中小氣球。'},
  {id:'tuna',name:'鮪魚',rarity:'稀有',tier:'rare',weight:[5,16],points:420,pull:.72,spawn:6,depth:[.64,.84],size:138,quote:'好重！今天的晚餐有著落了。'},
  {id:'angelfish',name:'紫色神仙魚',rarity:'稀有',tier:'rare',weight:[.3,1.2],points:380,pull:.6,spawn:5,depth:[.58,.79],size:82,quote:'像一顆紫色寶石，悄悄游進收藏。'},
  {id:'koi',name:'錦鯉',rarity:'珍稀',tier:'epic',weight:[1.5,6],points:600,pull:.68,spawn:3,depth:[.61,.84],size:108,quote:'傳說遇到牠的人，接下來都會很幸運。'},
  {id:'marlin',name:'藍旗魚',rarity:'珍稀',tier:'epic',weight:[12,35],points:850,pull:.86,spawn:2,depth:[.72,.88],size:164,quote:'海灣的衝刺冠軍，今天向你投降。'},
  {id:'arowana',name:'黃金龍魚',rarity:'傳說',tier:'legendary',weight:[3,9],points:1500,pull:1,spawn:1,depth:[.75,.9],size:131,quote:'深水裡的金色傳說，真的被你找到了。'},
  {id:'sea-turtle',name:'海龜',rarity:'稀有',tier:'rare',weight:[3,12],points:500,pull:.62,spawn:5,depth:[.61,.84],size:142,quote:'慢慢游、慢慢來，海龜也來海灣作客了。'},
  {id:'giant-trevally',name:'牛港鰺',rarity:'珍稀',tier:'epic',weight:[4,22],points:700,pull:.92,spawn:6,depth:[.49,.83],size:146,speed:[.18,.25],quote:'海灣的高速衝刺王！這次終於追上你了。'},
  {id:'threadfin',name:'午仔魚',rarity:'少見',tier:'uncommon',weight:[.5,3.5],points:240,pull:.42,spawn:10,depth:[.51,.80],size:110,quote:'甩甩金色的魚鰭，午仔魚也來報到！'},
  {id:'sea-urchin',name:'海膽',rarity:'少見',tier:'uncommon',weight:[.08,.4],points:180,pull:.24,spawn:11,depth:[.83,.90],size:66,speed:[.005,.010],quote:'海底的小刺球，慢慢靠近就能找到牠。'},
  {id:'lanternfish',name:'燈籠魚',rarity:'稀有',tier:'rare',weight:[.3,2.2],points:480,pull:.63,spawn:6,depth:[.68,.86],size:101,quote:'提著一盞小燈，把深海的祕密帶上船。'},
  {id:'lobster',name:'龍蝦',rarity:'珍稀',tier:'epic',weight:[.5,3],points:650,pull:.78,spawn:5,depth:[.78,.90],size:121,speed:[.010,.022],quote:'揮舞大螯，今天的海底大獎是龍蝦！'}
];
export const MONSTER_CHANCE=0; // Legacy roaming encounter retired; dungeons are separate.
export const AKATSUKI_CHANCE=.05;
export const AKATSUKI={jiarong:{name:"洨組織-加溶",quote:"一袋米扛幾樓",skill:"神羅天征"},morris:{name:"洨組織-Morris",quote:"蛤罵得死",skill:"天照"}};
export const MONSTER_INDEX=SPECIES.length;
SPECIES.push({id:'leviathan',retired:true,name:'雷淵海怪',rarity:'海灣霸主',tier:'legendary',weight:[80,160],points:9999,pull:1.8,spawn:0,depth:[.43,.80],size:215,quote:'狂風停了，傳說中的海怪終於上船！'});
export const MAP_SCENES = [
 {id:'mtk',waterline:0.443,name:'MTK 公司前的小河',english:'Overtime Creek',motto:'下班打卡，魚還在加班'},
 {id:'konoha',waterline:0.443,name:'木葉忍者村',english:'Hidden Leaf River',motto:'今天的 S 級任務：釣晚餐'},
 {id:'moon',waterline:0.4,name:'月球釣場',english:'Lunar Lagoon',motto:'人類的一小竿，魚類的一大跳'},
 {id:'hawaii',waterline:0.4,name:'夏威夷海灘',english:'Aloha Bay',motto:'放下工作，拿起釣竿'},
 {id:'bathhouse',waterline:0.37,name:'女子澡堂',english:'Steam Spring',motto:'包場維修中，魚先泡一下'},
 {id:'wafer',waterline:0.32,name:'IC 晶圓廠冷卻池',english:'Wafer Waterworks',motto:'良率不夠？先提高釣獲率'},
 {id:'hotpot',waterline:0.32,name:'外星人火鍋',english:'Cosmic Hotpot',motto:'湯底不要辣，魚自己會跳'},
 {id:'cat',waterline:0.35,name:'貓咪罐罐星球',english:'Planet Tuna',motto:'所有漁獲，貓咪保留優先食用權'},
 {id:'underworld',waterline:0.35,name:'地府忘川',english:'Forgetful Ferry',motto:'孟婆：這碗魚湯喝了會忘記加班'},
 {id:'toilet',waterline:0.3,name:'巨人馬桶海',english:'Porcelain Pacific',motto:'請勿沖水，釣魚比賽進行中'},
 {id:'mist-bay',waterline:0.32,name:'迷霧海灣',english:'Mistveil Harbor',motto:'霧裡的燈火，照見了誰的祕密？'}
];
// Stable appended indexes keep existing catches and queued records compatible.
for(const s of SPECIES)if(!s.retired)s.habitat='sunny';
SPECIES.push(...[
  {"id":"lava-eel","name":"熔岩鰻","habitat":"hell","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":900,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"skeleton-piranha","name":"骷髏食人魚","habitat":"hell","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":1200,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"devil-crab","name":"惡魔螃蟹","habitat":"hell","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1000,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"hell-catfish-king","name":"地獄三頭鯰","habitat":"hell","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":12000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"badge-loach","name":"識別證泥鰍","habitat":"mtk","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":500,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"chip-hermit","name":"晶片寄居蟹","habitat":"mtk","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":800,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"overtime-carp","name":"加班黑眼圈鯉魚","habitat":"mtk","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":600,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"bonus-arowana","name":"年終分紅龍魚","habitat":"mtk","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":10000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"kunai-sailfish","name":"苦無旗魚","habitat":"konoha","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":800,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"sharingan-octopus","name":"寫輪眼章魚","habitat":"konoha","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":1200,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"clone-koi","name":"影分身錦鯉","habitat":"konoha","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1000,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"nine-tail-fish","name":"九尾妖狐魚","habitat":"konoha","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":12000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"space-goldfish","name":"太空帽金魚","habitat":"moon","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":900,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"meteor-crab","name":"隕石螃蟹","habitat":"moon","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":1100,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"antigravity-jelly","name":"反重力水母","habitat":"moon","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1500,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"lunar-whale","name":"月面巨鯨","habitat":"moon","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":15000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"hula-shrimp","name":"草裙蝦","habitat":"hawaii","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":400,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"surf-turtle","name":"衝浪海龜","habitat":"hawaii","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":700,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"coconut-puffer","name":"椰子河豚","habitat":"hawaii","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":550,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"volcano-sunfish","name":"火山曼波王","habitat":"hawaii","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":7000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"bubble-goldfish","name":"泡泡金魚","habitat":"bathhouse","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":350,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"towel-octopus","name":"毛巾章魚","habitat":"bathhouse","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":600,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"steam-jelly","name":"蒸氣水母","habitat":"bathhouse","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":800,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"scrub-catfish","name":"搓澡大鯰魚","habitat":"bathhouse","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":6000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"transistor-shrimp","name":"電晶體蝦","habitat":"wafer","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":900,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"heatsink-sailfish","name":"散熱鰭旗魚","habitat":"wafer","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":1200,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"wafer-ray","name":"晶圓魟魚","habitat":"wafer","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1800,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"yield-dragon","name":"良率百分百金龍","habitat":"wafer","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":15000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"meatball-puffer","name":"貢丸河豚","habitat":"hotpot","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":500,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"enoki-seahorse","name":"金針菇海馬","habitat":"hotpot","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":650,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"tofu-ray","name":"豆皮魟魚","habitat":"hotpot","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":850,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"spicy-lobster","name":"麻辣龍蝦王","habitat":"hotpot","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":8000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"teaser-eel","name":"逗貓棒鰻","habitat":"cat","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":700,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"churu-cucumber","name":"肉泥海參","habitat":"cat","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":900,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"tuna-hermit","name":"罐罐寄居蟹","habitat":"cat","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1200,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"oreo-whale","name":"Oreo 貓鯨","habitat":"cat","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":10000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"mengpo-jelly","name":"孟婆湯水母","habitat":"underworld","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":1000,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"paper-butterfly","name":"紙錢蝴蝶魚","habitat":"underworld","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":1300,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"ghost-carp","name":"幽靈鯉魚","habitat":"underworld","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":1600,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"soul-whale","name":"忘川渡魂鯨","habitat":"underworld","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":15000,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"},
  {"id":"tissue-squid","name":"衛生紙魷魚","habitat":"toilet","king":false,"fixedPoints":true,"rarity":"專屬・常見","tier":"common","weight":[0.3,2],"points":500,"pull":0.3,"spawn":55,"depth":[0.43,0.66],"size":82,"speed":[0.025,0.045],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"brush-urchin","name":"馬桶刷海膽","habitat":"toilet","king":false,"fixedPoints":true,"rarity":"專屬・少見","tier":"uncommon","weight":[1.3,5],"points":700,"pull":0.5,"spawn":30,"depth":[0.57,0.78],"size":94,"speed":[0.02,0.04],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"rubber-duckfish","name":"橡皮鴨嘴魚","habitat":"toilet","king":false,"fixedPoints":true,"rarity":"專屬・稀有","tier":"rare","weight":[2.3,8],"points":900,"pull":0.7,"spawn":15,"depth":[0.68,0.87],"size":108,"speed":[0.035,0.055],"quote":"只有來到這裡，才能遇見的特別漁獲。"},
  {"id":"golden-drain-eel","name":"黃金通樂巨鰻","habitat":"toilet","king":true,"fixedPoints":true,"rarity":"當地魚王","tier":"legendary","weight":[15,60],"points":8888,"pull":1.1,"spawn":0,"depth":[0.63,0.82],"size":196,"speed":[0.05,0.075],"quote":"這片水域的傳說，終於收進你的圖鑑！"}
]);
// Append only: persisted catches, aquarium pets and shared entities store indexes.
SPECIES.push(
 {id:'ghost-lantern-jelly',name:'幽燈水母',habitat:'mist-bay',king:false,fixedPoints:true,rarity:'專屬・常見',tier:'common',weight:[.3,2],points:800,pull:.3,spawn:55,depth:[.43,.66],size:94,speed:[.018,.032],faceRight:true,quote:'霧裡的小燈一閃，誰的祕密又浮了上來？'},
 {id:'false-mask-octopus',name:'偽面章魚',habitat:'mist-bay',king:false,fixedPoints:true,rarity:'專屬・少見',tier:'uncommon',weight:[1.3,5],points:1200,pull:.5,spawn:30,depth:[.57,.78],size:106,speed:[.02,.04],faceRight:true,quote:'面具正在微笑，藏在後面的眼睛卻看向別處。'},
 {id:'coffin-hermit-crab',name:'棺甲寄居蟹',habitat:'mist-bay',king:false,fixedPoints:true,rarity:'專屬・稀有',tier:'rare',weight:[2.3,8],points:1500,pull:.7,spawn:15,depth:[.73,.88],size:112,speed:[.012,.024],faceRight:true,quote:'背上的木棺輕輕響了一下，牠說只是肚子餓。'},
 {id:'mist-wreck-king',name:'迷霧船骸王',habitat:'mist-bay',king:true,fixedPoints:true,rarity:'當地魚王',tier:'legendary',weight:[15,60],points:15000,pull:1.1,spawn:0,depth:[.63,.82],size:196,speed:[.04,.065],faceRight:true,quote:'沉船不是沉船，而是背著整座幽靈港的海中王者。'}
);
SPECIES.push(...FUSION_RECIPES.map(r=>({id:r.speciesId,name:r.name,habitat:'fusion',fusion:true,rarity:'合成限定',tier:'epic',weight:[1,5],points:0,pull:.5,spawn:0,depth:[.5,.8],size:120,speed:[.018,.032],quote:'兩道生命交織而成的新夥伴。'})));
const rightFacing=[19,20,27,30,31,35,36,39,43,44,56,57,59,61,62];
for(const i of rightFacing)SPECIES[i].faceRight=true;
// Preserve the original travel indexes too (hell = 10, sunny = 11).
export const TRAVEL_SCENES=[...MAP_SCENES.slice(0,10),{id:'hell',name:'地獄釣場',motto:'小心熔岩，也小心大魚'},{id:'sunny',name:'晴日海灣',motto:'慢慢來，魚會上鉤的'},...MAP_SCENES.slice(10)];
export const habitatName=realm=>TRAVEL_SCENES.find(s=>s.id===realm)?.name||'晴日海灣';
export const habitatFish=realm=>SPECIES.flatMap((s,i)=>!s.retired&&!s.fusion&&s.habitat===realm&&!s.king?[i]:[]);
export const habitatKing=realm=>SPECIES.findIndex(s=>s.king&&s.habitat===realm);
export const fishAllowedInRealm=(index,realm)=>!!SPECIES[index]&&!SPECIES[index].retired&&!SPECIES[index].fusion&&SPECIES[index].habitat===realm;
export const habitatPopulation=realm=>realm==='sunny'?14:12;
export const KING_CHANCE=.02,KING_INTERVAL=30,KING_STAY=30;
export function pickHabitatFish(realm,random=Math.random){
 const pool=habitatFish(realm);if(!pool.length)return 0;
 let draw=random()*pool.reduce((sum,i)=>sum+SPECIES[i].spawn,0);
 for(const i of pool){draw-=SPECIES[i].spawn;if(draw<0)return i;}return pool[pool.length-1]??0;
}
export const isMap=t=>t?.kind==='map';
export const validRealm=id=>['sunny','hell',...MAP_SCENES.map(s=>s.id)].includes(id);
export const MAP_ITEM={name:'異世界地圖',pull:.35,size:76};
export const DRAGON_BALL={name:'龍珠',pull:.38,size:56};
export const isDragonBall=t=>t?.kind==='dragonball';
export const collectionKey=t=>isAxe(t)?`axe:${t.index}`:isMap(t)?'map':isDragonBall(t)?`dragonball:${t.index}`:isSwimmer(t)?`swimmer:${t.index}:${swimmerForm(t)}`:isJunk(t)?`junk:${t.index}`:isTreasure(t)?'treasure':t?.kind==='visitor'?`visitor:${t.index}`:`fish:${SPECIES[t.index]?.id}`;
export const isMonster=target=>target?.kind==='monster';
export const catchPoints=target=>isSwimmer(target)?swimmerPoints(target):target.kind==='visitor'?300:target.index===MONSTER_INDEX?9999:SPECIES[target.index]?.fixedPoints?SPECIES[target.index].points:Math.round(SPECIES[target.index].points*(.85+target.weight/SPECIES[target.index].weight[1]*.45));
export const SWIMMERS = [
  {id:'blue-shirt',name:'吉米',pull:.48,size:146},
  {id:'short-hair',name:'加溶',pull:.54,size:146}
];
export const SWIMMER_PENALTY = 200;
export const SUPER_SWIMMER_PENALTY = 1000;
export const BLUE_SWIMMER_REWARD = 1000;
export const JUNK_PENALTY = 100;
export const TREASURE = {name:'神祕寶箱',points:500,pull:.62,size:92};
export const GOLD_SWIMMER_CHANCE = .05;
export const BLUE_SWIMMER_CHANCE = .03;
export const SUPER_SWIMMER_CHANCE = GOLD_SWIMMER_CHANCE + BLUE_SWIMMER_CHANCE;
export const ULTRA_SWIMMER_CHANCE = .10;
export const RICK_STEAL_CHANCE = .30;
export const chestOutcome=roll=>roll<.20?'map':roll<.50?'rick':roll<.80?'coins':roll<.90?'pistol':'hand';
export const RICK_STEAL_PENALTY = 500;
export const BOAT_VISITOR_INTERVAL = 20;
export const MORRIS_CHANCE = .20;
export const HAMILTON_CHANCE = .10;
export const VISITOR_STAY = 20;
export const JUNK_TYPES = [
  {id:'surprised-ic',name:'驚訝 IC',pull:.30,size:70},
  {id:'smug-ic',name:'得意 IC',pull:.34,size:70},
  {id:'annoyed-ic',name:'嫌棄 IC',pull:.38,size:70},
  {id:'sad-ic',name:'委屈 IC',pull:.28,size:70},
  {id:'angry-ic',name:'生氣 IC',pull:.44,size:70},
  {id:'shocked-ic',name:'驚恐 IC',pull:.36,size:70}
];
export const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const isSwimmer=target=>target?.kind==='swimmer';
export const isJunk=target=>target?.kind==='junk';
export const isTreasure=target=>target?.kind==='treasure';
export const swimmerForm=target=>target?.form==='ultra'?'ultra':target?.form==='blue'?'blue':target?.form==='gold'||target?.super?'gold':'normal';
export const isUltra=target=>isSwimmer(target)&&swimmerForm(target)==='ultra';
export const isBlue=target=>isSwimmer(target)&&swimmerForm(target)==='blue';
export const swimmerPoints=target=>isUltra(target)?0:isBlue(target)?BLUE_SWIMMER_REWARD:swimmerForm(target)==='gold'?-SUPER_SWIMMER_PENALTY:-SWIMMER_PENALTY;
export const isPenalty=target=>(isSwimmer(target)&&!isBlue(target))||isJunk(target);
export const targetInfo=target=>target?.kind==='bottle'?{name:'瓶中信',pull:.35,tier:'rare'}:isAxe(target)?AXES[target.index]:isMap(target)?MAP_ITEM:isDragonBall(target)?{...DRAGON_BALL,name:`${target.index+1} 星龍珠`}:isTreasure(target)?TREASURE:(isSwimmer(target)?SWIMMERS:isJunk(target)?JUNK_TYPES:SPECIES)[target.index];
// Both rendering and gameplay use these same bounds.
export function tensionZone(target,steadyRank=0){
  let width=.64;
  if(isMonster(target))width=.10;
  else if(isBlue(target))width=.16;
  else if(isSwimmer(target)&&swimmerForm(target)==='gold')width=.22;
  else if(isAxe(target))width=.28;
  else if(isTreasure(target))width=.30;
  else if(isDragonBall(target)||isMap(target))width=.36;
  else if(target?.kind==='fish'&&SPECIES[target.index]?.king)width=.18;
  else if(target?.kind==='fish')width=({common:.64,uncommon:.52,rare:.40,epic:.32,legendary:.24})[SPECIES[target.index]?.tier]||.64;
  width=Math.min(.82,width+Math.max(0,Math.min(5,steadyRank))*.025);
  return {low:.5-width/2,high:.5+width/2,width};
}
export const isStormReward=result=>result?.lightning===true||result?.source==='storm'||result?.source==='lightning';
export function applyCatchToRecord(record,result){
  if(isAxe(result))return {isNew:false,isRecord:false};
  if(result.kind==='treasure'&&result.version===2)return {isNew:false,isRecord:false};
  if(!isStormReward(result)){record.caught??={};record.caught[collectionKey(result)]=true;}
  if(isMap(result)){record.realm=TRAVEL_SCENES[result.index]?.id||record.realm;return {isNew:false,isRecord:false};}
  if(isDragonBall(result)){
    const before=record.dragonMask||0,mask=before|(1<<result.index);result.duplicate=!!(before&(1<<result.index));result.summoned=mask===127;result.points=result.summoned?100000:0;
    record.dragonMask=result.summoned?0:mask;record.summons=(record.summons||0)+(result.summoned?1:0);
    record.score=Math.max(0,record.score+result.points);if(!isStormReward(result))record.earned=(record.earned||0)+result.points;
    return {isNew:!result.duplicate,isRecord:false};
  }
  record.score=Math.max(0,record.score+result.points);
  if(!isStormReward(result))record.earned=(record.earned||0)+Math.max(0,result.points);
  if(isSwimmer(result)||isJunk(result)||result.kind==='visitor')return {isNew:false,isRecord:false};
  if(isTreasure(result)){
    if(!result.stolen)record.treasures=(record.treasures||0)+1;
    record.realm=result.stolen?'sunny':'hell';return {isNew:false,isRecord:false};
  }
  const species=SPECIES[result.index],old=record.fish[species.id];
  record.total++;
  record.fish[species.id]={count:(old?.count||0)+1,best:Math.max(old?.best||0,result.weight)};
  return {isNew:!old,isRecord:!old||result.weight>old.best};
}
export class FishingEngine {
  constructor({random=Math.random,onEvent=()=>{}}={}) {
    this.random=random;this.onEvent=onEvent;this.state='idle';this.time=0;this.stateTime=0;
    this.holding=false;this.paused=false;this.hook={x:.5,y:.35};this.aim=null;
    this.keys=new Set();this.boatInputs=new Set();this.boat={x:.33,velocity:0,rock:0,bob:0};this.seaEnergy=0;
    this.fish=[];this.swimmers=[];this.junk=[];this.treasures=[];this.target=null;this.tension=.25;this.progress=0;
    this.realm='sunny';this.nextKingIn=KING_INTERVAL;this.realmChangedAt=-10;this.nextTreasureIn=7+this.random()*7;this.bursts=[];this.splashes=[];
    this.strain=0;this.slack=0;this.counter=0;this.result=null;
    for(let i=0;i<14;i++)this.fish.push(this.spawn(i===13?12:i<4?[0,1,2,5][i]:undefined));
    this.fish[0].x=.53;this.fish[0].y=.45;
    this.fish[13].x=.79;this.fish[13].y=.77;this.fish[13].dir=-1;
    this.fish[4]={...this.spawn(13),x:.92,y:.62,dir:-1};
    this.fish[5]={...this.spawn(14),x:.64,y:.69,dir:-1};
    this.fish[6]={...this.spawn(15),x:.26,y:.87,dir:-1};
    this.fish[7]={...this.spawn(16),x:.72,y:.78,dir:-1};
    this.fish[8]={...this.spawn(17),x:.88,y:.86,dir:-1};
    this.nextJunkIndex=Math.floor(this.random()*JUNK_TYPES.length);
    for(let i=0;i<3;i++)this.junk.push({...this.spawnJunk(),x:.20+i*.31,y:.59+i*.12,depth:.59+i*.12,age:1});
    this.nextSwimmerIn=4+this.random()*5;
    this.nextGuest=Math.floor(this.random()*SWIMMERS.length);
    this.axes=[];this.maps=[];this.special=null;this.specialQueue=[];this.nextSpecialIn=20;this.dragonBalls=[];this.nextDragonIn=20;this.monster=null;this.monsterTime=0;this.nextMonsterIn=20;this.stormTime=0;this.stormElapsed=0;this.stormFailed=false;this.struck=[];this.equipment={};
    this.morris=null;this.hamilton=null;this.nextVisitorIn=BOAT_VISITOR_INTERVAL;this.restockIn=0;this.restocking=false;
    this.stormCharge=null;this.stormVictims=new Set();this.stormSummary=null;
    this.bombCharge=null;this.bombEffect=null;this.bombVictims=new Set();this.bombVictimTime=0;
  }
  pick(){return pickHabitatFish(this.realm,this.random);}
  fishSpeed(index){const range=SPECIES[index].speed||[.019,.045];return range[0]+this.random()*(range[1]-range[0]);}
  spawn(index=this.pick()){
    const s=SPECIES[index];return {kind:'fish',uid:++this.counter,index,x:.14+this.random()*.78,
      y:s.depth[0]+this.random()*(s.depth[1]-s.depth[0]),dir:this.random()>.5?1:-1,
      speed:this.fishSpeed(index),phase:this.random()*Math.PI*2,
      weight:Math.round((s.weight[0]+this.random()*(s.weight[1]-s.weight[0]))*100)/100,cooldown:0};
  }
  spawnSwimmer(index=this.nextGuest){
    const roll=this.random(),form=roll<GOLD_SWIMMER_CHANCE?'gold':roll<SUPER_SWIMMER_CHANCE?'blue':roll<SUPER_SWIMMER_CHANCE+ULTRA_SWIMMER_CHANCE?'ultra':'normal';
    const dir=this.random()>.5?1:-1,depth=.40+this.random()*.24;
    return {kind:'swimmer',uid:++this.counter,index,x:dir===1?-.12:1.12,y:depth,depth,
      dir,travelDir:dir,speed:.055+this.random()*.026,phase:this.random()*Math.PI*2,cooldown:0,
      dashIn:.7+this.random(),dashTime:0,zigIn:0,zigLeg:0,verticalDir:1,trail:[],trailIn:0,
      form,super:form!=='normal',transformedVisible:false,blueBurstIn:.35,
      teleportIn:.5+this.random()*.7,jumpAge:1,burstIn:0,flashes:[],age:0,ttl:28+this.random()*8};
  }
  spawnJunk(index=this.nextJunkIndex++%JUNK_TYPES.length){
    const depth=.53+this.random()*.32;
    return {kind:'junk',uid:++this.counter,index,x:.12+this.random()*.77,y:depth,depth,
      dir:this.random()>.5?1:-1,speed:.009+this.random()*.008,phase:this.random()*Math.PI*2,
      cooldown:0,age:0,ttl:22+this.random()*10};
  }
  spawnTreasure(){return {kind:'treasure',uid:++this.counter,index:0,x:.23+this.random()*.63,y:.855+this.random()*.035,
    phase:this.random()*Math.PI*2,cooldown:0,age:0,ttl:32+this.random()*10};}
  touchesHook(entity,oldX,oldY,rx,ry){
    // Test the full movement segment so fast swimmers cannot skip over the hook.
    const ax=(oldX-this.hook.x)/rx,ay=(oldY-this.hook.y)/ry;
    const dx=(entity.x-oldX)/rx,dy=(entity.y-oldY)/ry;
    const p=clamp(-(ax*dx+ay*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(ax+dx*p,ay+dy*p)<1;
  }
  setState(state,extra={}){this.state=state;this.stateTime=0;this.onEvent({type:'state',state,...extra});}
  bombTargets(){
    const living=this.monsterTime?(this.monster?[this.monster]:[]):[...this.fish.filter(f=>!f.hostile&&f.kind!=='bottle'),...this.swimmers,...this.junk,...this.treasures,...this.maps,...this.dragonBalls,...(this.morris?[{kind:'visitor',uid:this.morris.uid,index:0,x:this.morris.x,y:.31}]:[]),...(this.hamilton?[{kind:'visitor',uid:this.hamilton.uid,index:1,x:this.hamilton.x,y:.31}]:[])];
    return living.map(t=>({kind:t.kind,index:t.kind==='map'?0:t.index,uid:t.uid,weight:t.weight,form:t.form||'normal',x:t.x,y:t.y}));
  }
  beginBombCharge({x=this.boat.x,realm=this.realm,status='charging'}={}){
    if(!this.bombCharge){this.bombCharge={elapsed:0,x,realm,status};this.clearInputs();this.reset();this.onEvent({type:'bomb-drop'});}
    else this.bombCharge.status=status;
  }
  confirmBomb(targets,{points=0,x=this.boat.x,realm=this.realm}={}){
    this.beginBombCharge({x,realm});this.bombCharge.confirmed={targets,points};
  }
  updateBombCharge(dt){
    const charge=this.bombCharge;charge.elapsed+=dt;this.updateChargeWater(dt);
    if(charge.confirmed&&charge.elapsed>=.9)this.activateBomb(charge.confirmed.targets,{points:charge.confirmed.points,x:charge.x,realm:charge.realm});
  }
  activateBomb(targets,{points=0,x=this.boat.x,realm=this.realm}={}){
    if(['casting','sinking','bite','fight'].includes(this.state))this.escape('深水炸彈震斷魚線！');
    this.bombCharge=null;this.target=null;this.result=null;this.setState('idle');this.bombEffect={time:0,x,targets:targets.slice(0,32),points};
    this.bombVictims=new Set(targets.filter(t=>t.kind==='fish'||typeof t.uid==='string').map(t=>t.uid));this.bombVictimTime=10;
    if(realm===this.realm){
      const hit=entity=>targets.some(t=>t.uid!==undefined?t.uid===entity.uid:t.kind===entity.kind&&t.index===entity.index);
      for(const key of ['fish','swimmers','junk','treasures','maps','dragonBalls'])this[key]=this[key].filter(t=>!hit(t));
      if(targets.some(t=>t.kind==='monster'))this.monster=null;
      if(targets.some(t=>t.kind==='visitor'&&t.index===0))this.morris=null;
      if(targets.some(t=>t.kind==='visitor'&&t.index===1))this.hamilton=null;
      this.restocking=true;
    }
    this.seaEnergy=1;for(const at of [x-.25,x-.12,x,x+.12,x+.25])this.splash(clamp(at,.06,.94),1.5,'blue');
    this.onEvent({type:'bomb-blast',x});
  }
  isStunned(){return this.stormTime>0&&this.stormFailed&&this.stormElapsed<2.8;}
  cast(x=this.boat.x+.17){
    if(this.paused||this.stormCharge||this.bombCharge||this.isStunned()||!['idle','result','escape'].includes(this.state))return false;
    this.holding=false;this.target=null;this.result=null;this.aim=null;
    this.hook={x:clamp(x,.08,.95),y:.35};this.setState('casting');this.rollMap();return true;
  }
  moveAim(x,y){if(this.state==='sinking')this.aim={x:clamp(x,.08,.95),y:clamp(y,.36,.9)};}
  setBoatInput(direction,active){if(!['left','right'].includes(direction))return;if(active)this.boatInputs.add(direction);else this.boatInputs.delete(direction);}
  clearInputs(){this.keys.clear();this.boatInputs.clear();this.boat.velocity=0;this.setHolding(false);}
  updateSea(dt){
    if(this.bombVictimTime>0){this.bombVictimTime=Math.max(0,this.bombVictimTime-dt);if(!this.bombVictimTime)this.bombVictims.clear();}
    if(this.bombEffect){this.bombEffect.time+=dt;if(this.bombEffect.time>3.6){this.bombEffect=null;if(this.realm==='sunny'&&!this.junk.length)for(let i=0;i<3;i++)this.junk.push(this.spawnJunk());this.onEvent({type:'bomb-end'});}}
    this.seaEnergy=Math.max(0,this.seaEnergy-dt*.34);
    this.boat.rock=Math.sin(this.time*9)*this.seaEnergy*.13;
    this.boat.bob=Math.sin(this.time*11)*this.seaEnergy*.012;
  }
  updateBoat(dt){
    const canMove=!this.isStunned()&&!['landing','result'].includes(this.state);
    const direction=canMove?Number(this.keys.has('KeyD')||this.boatInputs.has('right'))-Number(this.keys.has('KeyA')||this.boatInputs.has('left')):0;
    const drift=canMove?Math.sin(this.time*7)*this.seaEnergy*.024:0;
    const ram=!this.stormCharge&&!this.bombCharge&&!this.monsterTime&&this.hamilton?.phase==='pushing'?this.hamilton:null;
    const old=this.boat.x;this.boat.x=clamp(old+(ram?ram.dir*.65:direction*.19+drift)*dt*((this.playerHealth?.slowUntil||0)>Date.now()+(this.skillClockOffset||0) ? .5 : 1),.13,.83);
    const dx=this.boat.x-old;this.boat.velocity=dt?dx/dt:0;
    if(['casting','sinking','bite','fight'].includes(this.state)){
      this.hook.x=clamp(this.hook.x+dx,.08,.95);
      if(this.aim)this.aim.x=clamp(this.aim.x+dx,.08,.95);
    }
  }
  rollBoatVisitors(){
    // Each absent visitor gets one independent roll per 20 active gameplay seconds.
    if(!this.morris&&this.random()<MORRIS_CHANCE)this.spawnBoatVisitor('morris');
    if(!this.hamilton&&this.random()<HAMILTON_CHANCE)this.spawnBoatVisitor('hamilton');
  }
  spawnBoatVisitor(name){
    if(this[name])return;
    const dir=this.random()<.5?1:-1;
    this[name]={name,dir,x:dir===1?-.16:1.16,age:0,phase:'entering',hitAt:null,
      moorX:this.boat.x<.5?.72:.26,netAge:-1,netRound:-1,captured:[],capturedRound:-1};
    this.onEvent({type:'visitor-arrive',name});
  }
  morrisSweep(visitor){
    // An already-landed catch belongs to the player. An underwater hooked fish can be netted.
    const caught=this.fish.filter(f=>!f.hostile&&f.kind!=='bottle'&&f.y>=.30&&!(f===this.target&&['landing','result'].includes(this.state)));
    visitor.captured=caught.map(f=>({...f}));
    if(caught.includes(this.target))this.escape('Morris 的漁網把魚帶走了！等魚群回來再試試。');
    const ids=new Set(caught.map(f=>f.uid));this.fish=this.fish.filter(f=>!ids.has(f.uid));
    this.onEvent({type:'visitor-net',name:'morris',count:caught.length,uids:caught.map(f=>f.uid)});
  }
  updateBoatVisitors(dt){
    if(this.sharedWorld)return;
    this.nextVisitorIn-=dt;
    if(this.nextVisitorIn<=0){this.rollBoatVisitors();this.nextVisitorIn+=BOAT_VISITOR_INTERVAL;}
    const m=this.morris;
    if(m){
      m.age+=dt;
      if(m.age>=VISITOR_STAY){
        if(m.phase!=='leaving'){m.phase='leaving';m.netAge=-1;this.onEvent({type:'visitor-leave',name:'morris'});}
        m.x+=m.dir*.65*dt;
        if(m.x<-.22||m.x>1.22){this.morris=null;this.restocking=true;}
      }else{
        m.x+=clamp(m.moorX-m.x,-dt*.46,dt*.46);
        if(Math.abs(m.x-m.moorX)<.005){
          m.phase='fishing';m.netAge=Math.max(0,m.age-2)%6;m.netRound=Math.floor(Math.max(0,m.age-2)/6);
          if(m.netAge>=2&&m.capturedRound!==m.netRound){m.capturedRound=m.netRound;this.morrisSweep(m);}
        }
      }
    }
    const h=this.hamilton;
    if(h){
      h.age+=dt;
      if(h.hitAt!==null&&h.age-h.hitAt>=VISITOR_STAY){
        if(h.phase!=='leaving'){h.phase='leaving';this.onEvent({type:'visitor-leave',name:'hamilton'});}
        h.x+=h.dir*.75*dt;
        if(h.x<-.22||h.x>1.22)this.hamilton=null;
      }else if(h.phase==='entering'){
        const gap=(this.boat.x-h.x)*h.dir;
        h.x+=h.dir*Math.min(Math.max(0,gap-.115),dt*.46);
        if(gap<=.125&&!['landing','result'].includes(this.state)){
          h.hitAt=h.age;h.phase='pushing';this.splash(this.boat.x,1.1);
          if(['casting','sinking','bite','fight'].includes(this.state))this.escape('Hamilton 撞斷了魚線！漁獲逃走了。');
          this.onEvent({type:'visitor-collision',name:'hamilton',dir:h.dir});
        }
      }else if(h.phase==='pushing'){
        h.x=this.boat.x-h.dir*.115;
        if(h.dir===1?this.boat.x>=.829999:this.boat.x<=.130001)h.phase='waiting';
      }
    }
    // Let fresh fish swim in from the edges after Morris has sailed away.
    if(this.restocking&&!this.morris&&this.fish.filter(f=>!SPECIES[f.index].king).length<habitatPopulation(this.realm)){
      this.restockIn-=dt;
      if(this.restockIn<=0&&!this.sharedEnabled){const fish=this.spawn();fish.x=fish.dir===1?-.09:1.09;this.fish.push(fish);this.restockIn=.35;if(this.fish.filter(f=>!SPECIES[f.index].king).length>=habitatPopulation(this.realm))this.restocking=false;}
    }
  }
  action(){
    if(this.paused||this.isStunned())return false;
    if(['idle','result','escape'].includes(this.state))return this.cast();
    if(this.state==='sinking'||this.state==='casting'){this.escape('收回魚鉤，開船換個地方試試。');return true;}
    if(this.state==='bite'){
      this.tension=.5;this.progress=.06;this.strain=0;this.slack=0;
      this.fightDepth=this.hook.y;this.holding=false;this.setState('fight');return true;
    }
    return false;
  }
  setHolding(value){this.holding=this.state==='fight'&&!this.paused&&value;}
  escape(reason){this.holding=false;if(this.target)this.target.cooldown=6;this.target=null;this.setState('escape',{reason});}
  reset(){this.holding=false;this.target=null;this.result=null;this.setState('idle');}
  updateBlueBurst(guest,dt){
    guest.blueBurstIn-=dt;
    if(guest.blueBurstIn<=0){this.superBurst(guest);guest.blueBurstIn=2.2+this.random()*.8;}
  }
  updateSwimmers(dt){
    if(this.sharedWorld)return;
    this.nextSwimmerIn-=dt;
    if(this.nextSwimmerIn<=0&&this.swimmers.length<2){
      const index=SWIMMERS.findIndex((_,i)=>!this.swimmers.some(g=>g.index===i));
      if(index>=0)this.swimmers.push(this.spawnSwimmer(index));this.nextGuest=1-index;
      this.nextSwimmerIn=10+this.random()*9;
    }
    for(const guest of this.swimmers){
      guest.trail=guest.trail.filter(point=>this.time-point.time<.3);
      guest.flashes=guest.flashes.filter(point=>this.time-point.time<.36);
      if(guest===this.target){
        guest.dashTime=0;
        if(isBlue(guest)&&['bite','fight'].includes(this.state))this.updateBlueBurst(guest,dt);
        continue;
      }
      let oldX=guest.x,oldY=guest.y;guest.age+=dt;
      guest.cooldown=Math.max(0,guest.cooldown-dt);
      if(isUltra(guest)){
        guest.x+=guest.dir*guest.speed*1.3*dt;guest.y=guest.depth+Math.sin(this.time*2+guest.phase)*.022;
        if(guest.x<.06||guest.x>.94){guest.x=clamp(guest.x,.06,.94);guest.dir*=-1;}
        if(['casting','sinking','bite','fight'].includes(this.state)&&this.touchesHook(guest,oldX,oldY,.13,.10)){
          guest.flashes.push({x:guest.x,y:guest.y,time:this.time});
          guest.x=clamp(this.hook.x+(this.hook.x<.5?.30:-.30),.08,.92);
          guest.depth=guest.y=this.hook.y>.60?.44:.77;
          guest.flashes.push({x:guest.x,y:guest.y,time:this.time});
          this.onEvent({type:'ultra-dodge',index:guest.index});
        }
      }else if(swimmerForm(guest)==='gold'||isBlue(guest)){
        const moveDt=dt*(isBlue(guest)?4:1);
        guest.teleportIn-=moveDt;guest.jumpAge+=moveDt;
        if(guest.teleportIn<=0){
          const departure={x:guest.x,y:guest.y,time:this.time};guest.flashes.push(departure);
          let destination=.12+this.random()*.78;
          if(Math.abs(destination-guest.x)<.23)destination=clamp(guest.x+(guest.x<.5?.45:-.45),.12,.90);
          guest.x=destination;guest.depth=.48+this.random()*.28;guest.y=guest.depth;
          guest.dir=guest.travelDir=this.random()>.5?1:-1;guest.jumpAge=0;guest.teleportIn=.5+this.random()*.55;guest.burstIn=.1;
          guest.flashes.push({x:guest.x,y:guest.y,time:this.time});
          // Instant travel only collides at its destination, never along the skipped path.
          oldX=guest.x;oldY=guest.y;
        }
        guest.x+=guest.dir*guest.speed*1.6*moveDt;
        guest.y=guest.depth-Math.sin(clamp(guest.jumpAge/.45,0,1)*Math.PI)*.085;
        if(guest.x<.1||guest.x>.92)guest.dir*=-1;
        if(guest.burstIn>0){guest.burstIn-=moveDt;if(guest.burstIn<=0)this.superBurst(guest);}
      }else{
      if(guest.x>.04&&guest.x<.96)guest.dashIn-=dt;
      if(guest.dashTime<=0&&guest.dashIn<=0){
        guest.dashTime=.65+this.random()*.2;guest.zigIn=.15;guest.zigLeg=0;
        guest.verticalDir=guest.y>.61?-1:1;guest.dir=guest.travelDir;
      }
      if(guest.dashTime>0){
        guest.dashTime-=dt;guest.zigIn-=dt;
        if(guest.zigIn<=0){
          guest.zigLeg++;guest.verticalDir*=-1;
          if(guest.zigLeg%2===0)guest.dir*=-1;
          guest.zigIn=.12+this.random()*.05;
        }
        guest.x+=guest.dir*guest.speed*7.5*dt;
        guest.y=clamp(guest.y+guest.verticalDir*(.20+guest.zigLeg*.025)*dt,.40,.82);
        guest.trailIn-=dt;
        if(guest.trailIn<=0){guest.trail.push({x:oldX,y:oldY,dir:guest.dir,time:this.time});guest.trailIn=.03;}
        if(guest.dashTime<=0){guest.dir=guest.travelDir;guest.depth=guest.y;guest.dashIn=1.8+this.random()*2.1;}
      }else{
        guest.dir=guest.travelDir;guest.x+=guest.dir*guest.speed*dt;
        guest.y=guest.depth+Math.sin(this.time*.9+guest.phase)*.013;
      }
      }
      if(swimmerForm(guest)!=='normal'&&!guest.transformedVisible&&guest.x>.06&&guest.x<.94){
        guest.transformedVisible=true;this.splash(guest.x,1.25,swimmerForm(guest));
        this.onEvent({type:'transform',x:guest.x,index:guest.index,form:swimmerForm(guest)});
      }
      if(!isUltra(guest)&&this.state==='sinking'&&!guest.cooldown&&this.touchesHook(guest,oldX,oldY,.043,.035)){
        this.target=guest;this.setState('bite');this.onEvent({type:'bite',swimmer:true});
      }
    }
    this.swimmers=this.swimmers.filter(g=>g===this.target||(g.age<g.ttl&&g.x>-.2&&g.x<1.2));
  }
  updateJunk(dt){
    if(this.realm!=='sunny'){this.junk=[];return;}
    for(let i=0;i<this.junk.length;i++){
      const item=this.junk[i];if(item===this.target)continue;
      const oldX=item.x,oldY=item.y;
      item.cooldown=Math.max(0,item.cooldown-dt);item.age+=dt;
      item.x+=item.dir*item.speed*dt;item.y=item.depth+Math.sin(this.time*.7+item.phase)*.012;
      if(item.age>item.ttl||item.x<-.1||item.x>1.1){this.junk[i]=this.spawnJunk();continue;}
      if(this.state==='sinking'&&!item.cooldown&&item.age>.65&&item.ttl-item.age>1.3&&this.touchesHook(item,oldX,oldY,.03,.035)){
        this.target=item;this.setState('bite');this.onEvent({type:'bite',junk:true});
      }
    }
  }
  rollMap(){
    if(this.realm!=='sunny'||this.maps.length||this.monsterTime||this.stormTime||this.special?.cast)return;
    if(this.random()<.05){
      const y=.67+this.random()*.18;
      this.maps.push({kind:'map',index:0,uid:++this.counter,x:.15+this.random()*.7,y,depth:y,age:0,cooldown:0,phase:this.random()*6.28});
      this.onEvent({type:'map-spawn'});
    }
  }
  updateMaps(dt){
    for(const item of this.maps){if(item===this.target)continue;item.age+=dt;item.cooldown=Math.max(0,item.cooldown-dt);const oldY=item.y;item.y=item.depth+Math.sin(this.time+item.phase)*.012;
      if(this.state==='sinking'&&!item.cooldown&&this.touchesHook(item,item.x,oldY,.037,.04)){this.target=item;this.setState('bite');this.onEvent({type:'bite'});}
    }

  }
  updateDragonBalls(dt){
    this.nextDragonIn-=dt;
    if(this.nextDragonIn<=0){this.nextDragonIn=20;if(!(this.petLootMask&1)&&!this.dragonBalls.length&&this.random()<.05){
      const index=Math.floor(this.random()*7),y=.58+this.random()*.28;
      this.dragonBalls.push({kind:'dragonball',index,uid:++this.counter,x:.15+this.random()*.7,y,depth:y,age:0,ttl:40,cooldown:0,phase:this.random()*6.28});
      this.onEvent({type:'dragonball-spawn',index});
    }}
    for(const ball of this.dragonBalls){if(ball===this.target)continue;ball.age+=dt;ball.cooldown=Math.max(0,ball.cooldown-dt);const oldY=ball.y;ball.y=ball.depth+Math.sin(this.time*1.5+ball.phase)*.012;
      if(this.state==='sinking'&&!ball.cooldown&&this.touchesHook(ball,ball.x,oldY,.03,.04)){this.target=ball;this.setState('bite');this.onEvent({type:'bite'});}
    }
    this.dragonBalls=this.dragonBalls.filter(b=>b===this.target||b.age<b.ttl);
  }
  updateTreasures(dt){
    this.nextTreasureIn-=dt;
    if(this.nextTreasureIn<=0){
      if(!(this.petLootMask&2)&&!this.treasures.length&&this.random()<.4){this.treasures.push(this.spawnTreasure());this.onEvent({type:'treasure-spawn'});}
      this.nextTreasureIn=10+this.random()*8;
    }
    for(const chest of this.treasures){
      if(chest===this.target)continue;
      chest.age+=dt;chest.cooldown=Math.max(0,chest.cooldown-dt);
      if(this.state==='sinking'&&!chest.cooldown&&chest.age>.6&&this.touchesHook(chest,chest.x,chest.y,.039,.04)){
        this.target=chest;this.setState('bite');this.onEvent({type:'bite',treasure:true});
      }
    }
    this.treasures=this.treasures.filter(chest=>chest===this.target||chest.age<chest.ttl);
  }
  setRealm(realm){
    const next=validRealm(realm)?realm:'sunny';if(next===this.realm)return;
    if(['casting','sinking','bite','fight'].includes(this.state))this.escape('抵達新釣場，重新拋竿找專屬生物吧！');
    this.releasedPets=[];this.skillEffects=[];this.hostileEffects=[];this.hostileHits=[];this.hostileTargetUid=null;this.petEffects=[];this.skillVictims?.clear();this.skillCharge=null;
    this.realm=next;this.realmChangedAt=this.time;this.nextKingIn=KING_INTERVAL;
    this.monster=null;this.monsterTime=0;this.fish=[];this.axes=[];this.maps=[];this.treasures=[];this.dragonBalls=[];
    this.morris=null;this.hamilton=null;this.swimmers=[];this.special=null;this.specialQueue=[];this.struck=[];this.bursts=[];this.splashes=[];this.bombEffect=null;this.stormTime=0;this.seaEnergy=0;this.stormVictims.clear();this.stormSummary=null;
    this.nextSwimmerIn=4;this.nextVisitorIn=BOAT_VISITOR_INTERVAL;
    this.junk=next==='sunny'?Array.from({length:3},()=>this.spawnJunk()):[];
    if(!this.sharedEnabled)for(let i=0;i<habitatPopulation(next);i++)this.fish.push(this.spawn());
    this.nextTreasureIn=4+this.random()*6;this.restocking=false;
  }
  updateHabitat(dt){
    if(this.sharedEnabled)return;
    this.fish=this.fish.filter(f=>f===this.target||!f.expires||f.expires>this.time);
    if(this.realm==='sunny')return;
    this.nextKingIn-=dt;if(this.nextKingIn>0)return;this.nextKingIn=KING_INTERVAL;
    if(this.random()<KING_CHANCE&&!this.fish.some(f=>SPECIES[f.index].king)){
      const king={...this.spawn(habitatKing(this.realm)),expires:this.time+KING_STAY};this.fish.push(king);this.splash(king.x,1.2,'blue');
      this.onEvent({type:'king-arrive',index:king.index});
    }
  }
  splash(x,strength=1,form='gold'){
    this.splashes.push({x:clamp(x,.06,.94),time:this.time,strength,form});
    if(this.splashes.length>24)this.splashes.shift();
  }
  superBurst(guest,{seed}={}){
    let roll=0;const rng=seed===undefined?this.random:()=>{const n=Math.sin((seed+(++roll))*12.9898)*43758.5453;return n-Math.floor(n);};
    const blue=isBlue(guest),form=blue?'blue':'gold';
    this.bursts.push({x:guest.x,y:guest.y,time:this.time,form});
    this.splash(guest.x,blue?2.1:1,form);
    if(blue){for(const x of [.16,.38,.62,.84])this.splash(x,1.4,form);}
    if(blue)this.seaEnergy=1;
    for(const fish of this.fish){
      if(fish.hostile||fish===this.target||fish.flight||fish.x<.02||fish.x>.98)continue;
      const direction=fish.x<guest.x?-1:1;
      fish.flight={time:0,duration:(blue?1.8:1.3)+rng()*.4,startX:fish.x,startY:fish.y,
        endX:clamp(fish.x+direction*(.06+rng()*.10),.06,.94),peak:(blue?.015:.14)+rng()*(blue?.075:.09)};
    }
    // This is a world effect, never a catch or a score event.
    this.onEvent({type:'super-burst',x:guest.x,y:guest.y,index:guest.index,form});
  }
  rollSpecials(){
    for(const type of ['jiarong','morris'])if(this.random()<AKATSUKI_CHANCE)this.specialQueue.push(type);
  }
  spawnSpecial(type){
    if(!AKATSUKI[type]||this.special||this.stormTime||['landing','result'].includes(this.state))return false;
    this.special={type,age:0,cast:false,castAge:0,targets:[],x:.5,y:.43};
    this.onEvent({type:'special-arrive',actor:type,...AKATSUKI[type]});return true;
  }
  castSpecial(){
    const actor=this.special;if(!actor||actor.cast)return false;
    actor.cast=true;actor.castAge=actor.age;actor.targets=this.stormTargets();
    if(['casting','sinking','bite','fight'].includes(this.state))this.escape(`${AKATSUKI[actor.type].skill}震斷魚線！`);
    if(this.monsterTime)this.monster=null;
    else{this.fish=[];this.swimmers=[];this.morris=null;this.hamilton=null;this.restocking=false;}
    this.seaEnergy=1;this.bursts=[];this.splashes=[];
    if(actor.type==='jiarong'){this.boat.x=this.boat.x<actor.x?.13:.83;this.splash(actor.x,2,'blue');}
    this.onEvent({type:'special-cast',actor:actor.type,count:actor.targets.length,uids:actor.targets.filter(t=>t.kind==='fish'||typeof t.uid==='string').map(t=>t.uid)});return true;
  }
  updateSpecials(dt){
    if(this.sharedWorld)return;
    if(this.stormTime)return;
    if(this.special){
      const actor=this.special;actor.age+=dt;
      // Never erase a catch already flying onto the boat; wait until the result is closed.
      if(!actor.cast&&actor.age>=1.8&&!['landing','result'].includes(this.state))this.castSpecial();
      if(actor.cast&&actor.age-actor.castAge>=3.2){this.special=null;this.restocking=true;this.nextSwimmerIn=Math.min(this.nextSwimmerIn,4);this.onEvent({type:'special-leave',actor:actor.type});}
      return;
    }
    if(this.specialQueue.length){if(this.spawnSpecial(this.specialQueue[0]))this.specialQueue.shift();return;}
    this.nextSpecialIn-=dt;if(this.nextSpecialIn<=0){this.nextSpecialIn=20;this.rollSpecials();if(this.specialQueue.length&&this.spawnSpecial(this.specialQueue[0]))this.specialQueue.shift();}
  }
  spawnMonster(){return false;}
  stormTargets(){
    const living=this.monsterTime?(this.monster?[this.monster]:[]):[
      ...this.fish.filter(f=>!f.hostile&&f.kind!=='bottle'),...this.swimmers,
      ...(this.morris?[{kind:'visitor',uid:this.morris.uid,index:0,x:this.morris.x,y:.28}]:[]),
      ...(this.hamilton?[{kind:'visitor',uid:this.hamilton.uid,index:1,x:this.hamilton.x,y:.28}]:[])];
    return living.map(f=>({kind:f.kind,index:f.index,weight:f.weight,form:f.form,x:f.x,y:f.y,uid:f.uid,points:catchPoints(f),lightning:true}));
  }
  beginStormCharge(){
    if(!this.stormCharge){this.stormCharge={elapsed:0,status:'charging'};this.clearInputs();this.reset();for(const g of this.swimmers){g.trail=[];g.flashes=[];}}
    else this.stormCharge.status='charging';
  }
  updateStormCharge(dt){
    // Keep the sea, boat and fish moving while the outcome is pending. No
    // encounters, catches, damage or rewards may be simulated in this phase.
    this.stormCharge.elapsed+=dt;this.updateChargeWater(dt);
  }
  updateChargeWater(dt){
    this.seaEnergy=.3;
    this.boat.rock=Math.sin(this.time*4)*.025;this.boat.bob=Math.sin(this.time*3)*.004;
    this.updateBoat(dt);
    for(const f of [...(this.sharedEnabled?[]:this.fish),...(this.sharedWorld?[]:this.swimmers)]){
      f.x+=f.dir*f.speed*dt;
      if(f.x<-.08||f.x>1.08){f.x=clamp(f.x,-.08,1.08);f.dir*=-1;}
    }
  }
  activateStorm(targets,{failed=false,points=0}={}){
    if(this.stormTime||this.special)return false;
    this.stormCharge=null;this.stormSummary={count:failed?0:targets.length,points};
    this.stormVictims=new Set(failed?[]:targets.filter(t=>t.kind==='fish'||typeof t.uid==='string').map(t=>t.uid));
    this.stormCenter=failed?this.boat.x:clamp(targets.length?targets.reduce((n,t)=>n+t.x,0)/targets.length:this.boat.x+.15,.18,.82);
    this.target=null;this.holding=false;this.result=null;this.setState('idle');this.stormTime=10;this.stormElapsed=0;this.stormFailed=failed;this.struck=failed?[]:targets;
    if(failed){this.clearInputs();this.onEvent({type:'thunder',failed:true});return true;}
    if(this.monsterTime)this.monster=null;
    else{this.fish=this.fish.filter(f=>!this.stormVictims.has(f.uid));this.swimmers=this.swimmers.filter(g=>!targets.some(t=>t.kind==='swimmer'&&t.index===g.index&&t.form===g.form));if(targets.some(t=>t.kind==='visitor'&&t.index===0))this.morris=null;if(targets.some(t=>t.kind==='visitor'&&t.index===1))this.hamilton=null;this.restocking=true;}
    this.splash(this.stormCenter,1.6,'blue');this.onEvent({type:'thunder'});return true;
  }
  updateWeather(dt){
    if(this.stormTime>0){this.stormTime=Math.max(0,this.stormTime-dt);this.stormElapsed+=dt;if(!this.stormTime){this.struck=[];this.stormVictims.clear();this.stormSummary=null;this.onEvent({type:'storm-end'});}}
    if(this.monsterTime>0){
      this.monsterTime=Math.max(0,this.monsterTime-dt);
      if(!this.monsterTime){if(isMonster(this.target)&&this.state!=='landing')this.escape('20 秒到了！海怪潛回深海。');if(this.state!=='landing')this.monster=null;this.onEvent({type:'monster-leave'});return;}
      const m=this.monster;
      if(m&&m!==this.target){
        const ox=m.x,oy=m.y;m.cooldown=Math.max(0,m.cooldown-dt);m.turnIn-=dt;
        if(m.turnIn<=0){m.turnIn=.12+this.random()*.18;m.vertical*=-1;if(this.random()<.4)m.dir*=-1;}
        m.x+=m.dir*.68*dt;m.y+=m.vertical*.42*dt;
        if(m.x<.10||m.x>.9){m.dir*=-1;m.x=clamp(m.x,.10,.9);}if(m.y<.42||m.y>.82){m.vertical*=-1;m.y=clamp(m.y,.42,.82);}
        if(this.state==='sinking'&&!m.cooldown&&this.touchesHook(m,ox,oy,.055,.045)){this.target=m;this.setState('bite');this.onEvent({type:'bite'});}
      }
    }else if(!this.stormTime&&!this.special){
      this.nextMonsterIn-=dt;
      if(this.nextMonsterIn<=0&&!['landing','result'].includes(this.state)){this.nextMonsterIn=20;if(this.random()<MONSTER_CHANCE)this.spawnMonster();}
    }
    if(this.monsterTime||this.stormTime)this.seaEnergy=1;
  }
  updateFish(dt){
    for(const f of this.fish){
      if(f===this.target)continue;
      if(this.sharedEnabled&&!f.flight){if(this.state==='sinking'&&!f.owner&&!f.cooldown&&Math.hypot(f.x-this.hook.x,f.y-this.hook.y)<.045*(shopItem(this.equipment.hook)?.radius||1))this.claimFish?.(f);continue;}
      f.cooldown=Math.max(0,f.cooldown-dt);let chasing=false;
      if(f.flight){
        const flight=f.flight,oldY=f.y;flight.time+=dt;const p=clamp(flight.time/flight.duration,0,1);
        f.x=flight.startX+(flight.endX-flight.startX)*p;f.y=flight.startY-(flight.startY-flight.peak)*4*p*(1-p);
        if((oldY>=.30&&f.y<.30)||(oldY<.30&&f.y>=.30)){this.splash(f.x,.35);this.onEvent({type:'fish-splash',x:f.x});}
        if(p>=1){f.y=flight.startY;f.flight=null;f.cooldown=Math.max(f.cooldown,.35);}
        continue;
      }
      if(this.seaEnergy>0){
        f.x=clamp(f.x+Math.sin(this.time*7+f.phase)*this.seaEnergy*dt*.052,-.12,1.12);
        f.y=clamp(f.y+Math.cos(this.time*9+f.phase)*this.seaEnergy*dt*.12,.37,.90);
      }
      if(this.state==='sinking'&&f.cooldown===0){
        const dx=this.hook.x-f.x,dy=this.hook.y-f.y,distance=Math.hypot(dx,dy);
        if(distance<.19){
          chasing=true;const speed=Math.max(f.speed,.078+(distance<.08?.025:0));
          f.x+=dx/Math.max(.001,distance)*dt*speed;f.y+=dy/Math.max(.001,distance)*dt*speed*.8;f.dir=dx>0?1:-1;
          if(distance<.026*(shopItem(this.equipment.hook)?.radius||1)){this.target=f;this.setState('bite');this.onEvent({type:'bite'});}
        }
      }
      if(!chasing){
        f.x+=f.dir*f.speed*dt;
        if(f.x>1.13||f.x<-.13){
          f.x=f.x>1.13?-.13:1.13;if(!SPECIES[f.index].king)f.index=this.pick();const s=SPECIES[f.index];
          f.speed=this.fishSpeed(f.index);
          f.y=s.depth[0]+this.random()*(s.depth[1]-s.depth[0]);
          f.weight=Math.round((s.weight[0]+this.random()*(s.weight[1]-s.weight[0]))*100)/100;
        }
      }
    }
  }
  update(dt){
    if(this.paused)return;
    dt=clamp(dt,0,.05);this.time+=dt;this.stateTime+=dt;
    this.bursts=this.bursts.filter(burst=>this.time-burst.time<(burst.form==='blue'?1.2:.6));
    this.splashes=this.splashes.filter(splash=>this.time-splash.time<1.1);
    if(this.stormCharge){this.updateStormCharge(dt);return;}
    if(this.bombCharge){this.updateBombCharge(dt);return;}
    this.updateWeather(dt);this.updateSpecials(dt);this.updateSea(dt);this.updateBoat(dt);
    if(!this.monsterTime&&(!this.stormTime||this.stormFailed)&&!this.special?.cast){this.updateBoatVisitors(dt);this.updateSwimmers(dt);this.updateJunk(dt);this.updateTreasures(dt);this.updateDragonBalls(dt);this.updateMaps(dt);this.updateHabitat(dt);this.updateFish(dt);}
    if(this.state==='casting'&&this.stateTime>.65)this.setState('sinking');
    if(this.state==='sinking'){
      const dx=Number(this.keys.has('ArrowRight'))-Number(this.keys.has('ArrowLeft'));
      const dy=Number(this.keys.has('ArrowDown'))-Number(this.keys.has('ArrowUp'));
      if(dx||dy){this.aim=null;this.hook.x+=dx*dt*.26;this.hook.y+=dy*dt*.23;}
      else if(this.aim){this.hook.x+=clamp(this.aim.x-this.hook.x,-dt*.3,dt*.3);this.hook.y+=clamp(this.aim.y-this.hook.y,-dt*.2,dt*.2);}
      else this.hook.y+=dt*.057;
      this.hook.x=clamp(this.hook.x,.08,.95);this.hook.y=clamp(this.hook.y,.36,.9);
      if(this.stateTime>38)this.escape('魚兒還在躲貓貓，開船換個落點再試試！');
    }
    if(this.state==='bite'){
      this.target.x=this.hook.x;this.target.y=this.hook.y;
      if(this.stateTime>2.8)this.escape(isSwimmer(this.target)?'泳圈鬆開了，朋友繼續游泳。':isJunk(this.target)?'IC 脫鉤了，繼續找魚兒吧！':isTreasure(this.target)?'寶箱脫鉤了，再往金光的方向試試！':'慢了一步，魚兒游走了！');
    }
    if(this.state==='fight'){
      const guest=isSwimmer(this.target),junk=isJunk(this.target),penalty=isPenalty(this.target),p=isBlue(this.target)?1.05:guest&&swimmerForm(this.target)==='gold'?.9:targetInfo(this.target).pull;
      const monster=isMonster(this.target),zone=tensionZone(this.target,this.steadyRank);
      const surge=Math.sin(this.time*(monster?11:3.2)+this.target.phase)*(monster?.18:.075);
      this.tension=clamp(this.tension+dt*(this.holding?.25+p*.18+surge:-.38+p*.035+surge),.025,1);
      this.progress=clamp(this.progress+dt*(this.holding?(monster?.36:(.20-p*.07))*(this.tension>=zone.low&&this.tension<=zone.high?1:.2):-.015-p*.008),0,1);
      this.strain=this.tension>Math.min(.94,zone.high+.12)?this.strain+dt:Math.max(0,this.strain-dt*1.8);
      this.slack=this.tension<Math.max(.07,zone.low-.12)?this.slack+dt:0;
      this.hook.y=.355+(1-this.progress)*Math.max(.06,this.fightDepth-.355);
      this.target.x=this.hook.x+Math.sin(this.time*6)*.012;this.target.y=this.hook.y;
      if(this.strain>(monster?.28:1.05))this.escape(guest?'泳圈鬆開了，朋友繼續游泳。':junk?'IC 脫鉤了，這次沒有扣 Token。':isTreasure(this.target)?'魚線斷了，寶箱沉回海底。再試一次吧！':'拉得太緊，魚線斷了！下次記得鬆開放鬆。');
      else if(this.slack>(monster?1.4:penalty?2.4:6))this.escape(guest?'朋友游走了，再找找魚兒吧！':junk?'IC 鬆開了，繼續找魚兒吧！':isTreasure(this.target)?'魚線太鬆，寶箱掉回海底了。':'魚線太鬆，魚兒趁機溜走了！');
      else if(this.stateTime>75)this.escape(guest?'泳客回到水裡了。':junk?'IC 掉回水裡了，這次沒有扣 Token。':isTreasure(this.target)?'寶箱卡住了，再換個角度試試。':'這尾魚太有耐心了，下次再來挑戰！');
      else if(this.progress>=1){
        if(monster&&this.random()>=.05){this.escape('海怪扯斷魚線！收線完成仍只有 5% 機率捕獲。');return;}
        if(this.target.kind==='bottle')this.result={kind:'bottle',index:this.target.index,points:0,big:false};
        else if(isAxe(this.target))this.result={kind:'axe',index:this.target.index,points:0,big:false};
        else if(isMap(this.target)){const choices=TRAVEL_SCENES.map((s,i)=>i).filter(i=>TRAVEL_SCENES[i].id!==this.realm);this.result={kind:'map',index:choices[Math.floor(this.random()*choices.length)],points:0,big:false};}
        else if(isDragonBall(this.target))this.result={kind:'dragonball',index:this.target.index,points:0,big:false};
        else if(guest)this.result={kind:'swimmer',index:this.target.index,points:swimmerPoints(this.target),big:false,super:this.target.super,form:swimmerForm(this.target)};
        else if(junk)this.result={kind:'junk',index:this.target.index,points:-JUNK_PENALTY,big:false};
        else if(isTreasure(this.target)){
          // Resolve once when the chest is landed; animation and network retries reuse this outcome.
          this.result={kind:'treasure',index:0,version:2,points:0,big:false};
        }
        else{const species=SPECIES[this.target.index];this.result={kind:monster?'monster':'fish',index:this.target.index,weight:this.target.weight,
          points:catchPoints(this.target),big:this.target.weight>=5};}
        if(this.target?.shared)this.result.shared={...this.target.shared};
        this.holding=false;this.setState('landing');this.onEvent({type:'land',result:this.result});
      }
    }
    if(this.state==='landing'&&this.stateTime>(this.result?.stolen?2.8:1.6)){
      if(isAxe(this.target))this.axes=this.axes.filter(a=>a!==this.target);
      else if(isMap(this.target)){this.maps=this.maps.filter(m=>m!==this.target);this.setRealm(TRAVEL_SCENES[this.result.index].id);}
      else if(isDragonBall(this.target))this.dragonBalls=this.dragonBalls.filter(b=>b!==this.target);
      else if(isMonster(this.target))this.monster=null;
      else if(isSwimmer(this.target))this.swimmers=this.swimmers.filter(g=>g!==this.target);
      else if(isJunk(this.target)){const index=this.junk.indexOf(this.target);if(index>=0)this.junk.splice(index,1,this.spawnJunk());}
      else if(isTreasure(this.target)){this.treasures=this.treasures.filter(chest=>chest!==this.target);}
      else{const index=this.fish.indexOf(this.target);if(index>=0){if(this.sharedEnabled)this.fish.splice(index,1);else if(SPECIES[this.target.index]?.king)this.fish.splice(index,1);else this.fish.splice(index,1,this.spawn());}}
      this.target=null;this.setState('result');this.onEvent({type:'caught',result:this.result});
    }
  }
}

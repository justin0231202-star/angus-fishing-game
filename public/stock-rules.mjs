// Shared presentation/rules only. Prices, ownership and transactions live in D1.
export const STOCK_TICK_MS=5*60*1000;
export function stockSession(now=Date.now()){
 const day=86400000,hour=3600000,start=Math.floor((now+8*hour)/day)*day-8*hour;
 const opensAt=start+9*hour,closesAt=start+20*hour;
 return {open:now>=opensAt&&now<closesAt,closesAt,nextOpenAt:now<opensAt?opensAt:opensAt+day};
}
export const STOCK_MAX_ORDER=Number.MAX_SAFE_INTEGER;
export const STOCK_MAX_HOLDING=Number.MAX_SAFE_INTEGER;
export const COMPANIES=Object.freeze([
 {symbol:'BAY',name:'晴日漁業',icon:'🐟',sector:'海洋養殖',initial:100,description:'海灣最熟悉的漁業公司，魚群與漁獲消息牽動行情。'},
 {symbol:'SHIP',name:'七海航運',icon:'⛵',sector:'遠洋運輸',initial:180,description:'運送海底珍寶的船隊，航線與天候都是市場焦點。'},
 {symbol:'PET',name:'萌獸生技',icon:'🐾',sector:'寵物研究',initial:260,description:'研究寵物照護與進化，實驗成果常引起交易熱潮。'},
 {symbol:'ROD',name:'神竿工坊',icon:'🎣',sector:'釣具製造',initial:420,description:'從魚鉤到傳說釣竿，新裝備訂單帶來價格波動。'},
 {symbol:'DRGN',name:'龍珠能源',icon:'🔮',sector:'神祕能源',initial:650,description:'探索海底能源的冒險企業，市場消息瞬息萬變。'},
 {symbol:'MIST',name:'迷霧探索',icon:'🌫️',sector:'深海探勘',initial:900,description:'專注迷霧海灣的探勘公司，沉船發現與迷航消息交錯。'},
 {"symbol": "LFK", "name": "聯FK", "icon": "📱", "sector": "晶片設計", "initial": 780, "description": "海底通訊晶片大廠，工程師的分紅是市場熱門話題。"},
 {"symbol": "TJD", "name": "抬雞店", "icon": "🐔", "sector": "晶圓代工", "initial": 980, "description": "主打先進雞米製程，每隻雞都要通過良率測試。"},
 {"symbol": "PIDA", "name": "皮達", "icon": "🟩", "sector": "算力科技", "initial": 880, "description": "以海底運算卡聞名，訂單多到魚王也來排隊。"},
 {"symbol": "HONG", "name": "鴻嗨", "icon": "🦊", "sector": "電子代工", "initial": 230, "description": "從釣竿到智慧船都能代工，全年都在嗨。"},
 {"symbol": "DALEE", "name": "大力光", "icon": "🔍", "sector": "光學鏡頭", "initial": 720, "description": "讓寶箱與魚王看得更清楚，鏡頭訂單決定忙碌程度。"},
 {"symbol": "CHANG", "name": "長龍航運", "icon": "🚢", "sector": "貨櫃運輸", "initial": 210, "description": "貨櫃船拉成一條龍，運價隨海灣需求起伏。"},
 {"symbol": "YANG", "name": "陽冥海運", "icon": "🌊", "sector": "海上物流", "initial": 150, "description": "晴天跑海運，迷霧天研究導航，航線橫跨各海域。"},
 {"symbol": "OREO", "name": "歐reo罐罐", "icon": "🐱", "sector": "寵物食品", "initial": 320, "description": "專研讓貓咪點頭的罐罐，口味評測由貓董事長把關。"},
 {"symbol": "GOLD", "name": "金斧投控", "icon": "🪓", "sector": "資源開採", "initial": 450, "description": "投資海底資源與金屬回收，寶物發現影響市場期待。"},
 {"symbol": "BEGG", "name": "乞丐金控", "icon": "🥣", "sector": "趣味金融", "initial": 120, "description": "從一只碗起家的海灣企業，口號是大爺投資點吧。"}
 ,{symbol:'APPL',name:'愛瘋果園',icon:'🍎',sector:'智慧裝置',initial:560,description:'每年推出新款智慧魚餌，海灣居民排隊搶購。'}
 ,{symbol:'GOOG',name:'咕狗導航',icon:'🧭',sector:'搜尋導航',initial:430,description:'從魚群位置到寶箱路線，提供海底搜尋服務。'}
 ,{symbol:'AMZN',name:'阿馬送',icon:'📦',sector:'電商物流',initial:350,description:'訂單下到海底，包裹送到船頭。'}
 ,{symbol:'TSLA',name:'特濕拉',icon:'⚡',sector:'電動船舶',initial:680,description:'研發電動快艇，試航與新船消息牽動市場。'}
 ,{symbol:'MSFT',name:'微軟蟹',icon:'🦀',sector:'雲端軟體',initial:510,description:'替海灣船隊打造雲端管理與辦公工具。'}
 ,{symbol:'META',name:'臉魚社群',icon:'🐠',sector:'社群娛樂',initial:290,description:'讓全海灣分享漁獲、寵物與冒險故事。'}
 ,{symbol:'NETF',name:'網飛魚',icon:'🎬',sector:'串流娛樂',initial:470,description:'專播海底冒險影集，魚王也追劇。'}
 ,{symbol:'COFF',name:'星巴鯊',icon:'☕',sector:'餐飲連鎖',initial:170,description:'每個港口都有一杯提神的海鹽咖啡。'}
 ,{symbol:'NINT',name:'任天魷',icon:'🎮',sector:'遊戲娛樂',initial:390,description:'開發適合船上同樂的掌上遊戲機。'}
 ,{symbol:'UBER',name:'優鰻接送',icon:'🚕',sector:'海上接駁',initial:140,description:'隨叫隨到的海灣接駁服務，船票訂單帶動營運。'}
]);
export const ETFS=Object.freeze([
 {symbol:'BAY50',name:'海灣50 ETF',icon:'🏝️',sector:'全市場 ETF',initial:100,etf:true,description:'追蹤仍上市的海灣公司；成分異動時保留基金價值再平衡，50為基金名稱，非固定成分股數。'},
 {symbol:'TECH',name:'海灣科技 ETF',icon:'💻',sector:'科技 ETF',initial:100,etf:true,components:['LFK','TJD','PIDA','HONG','DALEE','APPL','GOOG','MSFT'],description:'一筆布局晶片、電子代工、光學與軟體科技公司。'},
 {symbol:'SEA',name:'海灣航運 ETF',icon:'🚢',sector:'航運 ETF',initial:100,etf:true,components:['SHIP','CHANG','YANG'],description:'追蹤仍上市的海灣航運公司；全數下市時改追蹤其餘上市公司。'},
 {symbol:'PAWS',name:'海灣寵物 ETF',icon:'🐾',sector:'寵物 ETF',initial:100,etf:true,components:['PET','OREO'],description:'追蹤仍上市的萌獸生技與歐reo罐罐；全數下市時改追蹤其餘上市公司。'}
]);
export const STOCKS=Object.freeze([...COMPANIES,...ETFS]);
export const fundComponents=def=>def.components||COMPANIES.map(s=>s.symbol);
export const stockFee=amount=>Math.max(1,Math.ceil(amount/100));
// Integer Token pricing remains positive. This ceiling is only an arithmetic
// precision guard for complete portfolios, not a daily market movement limit.
export const STOCK_PRICE_PRECISION_MAX=2814749767;
export const nextStockPrice=(price,movement)=>Math.max(1,Math.min(STOCK_PRICE_PRECISION_MAX,Math.round(price*(1+movement))));

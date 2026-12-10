export const GAMES = [
  {id:'slots',boss:'雷霆海龍',name:'雷鳴老虎機',en:'TEMPEST LEVIATHAN',color:'#62dcff',asset:'0',short:'三連線，喚醒雷霆',action:'開始轉動',tag:'經典連線',desc:'轉動三道雷霆轉軸。相同圖案連成一線，讓海龍為你降下獎勵。'},
  {id:'race',boss:'深淵巨鯊',name:'深海賽魚',en:'ABYSSAL PREDATOR',color:'#68b6ff',asset:'1',short:'選一隻，衝過終點',action:'開始競速',tag:'緊張追逐',desc:'四隻魚、一條終點線。選好你的選手，看牠能不能甩開巨鯊，第一個抵達。'},
  {id:'wheel',boss:'觸手海皇',name:'命運轉盤',en:'KRAKEN EMPEROR',color:'#be98ff',asset:'2',short:'讓命運停在指針下',action:'轉動輪盤',tag:'一轉定勝負',desc:'海皇的觸手推動命運之輪。指針停下的那一格，就是這一局的獎勵。'},
  {id:'tiles',boss:'裝甲巨龜',name:'龜甲尋寶',en:'ANCIENT COLOSSUS',color:'#73e7b5',asset:'3',short:'帶走寶藏，還是再翻一格',action:'開始尋寶',tag:'見好就收',desc:'九片龜甲藏著五份寶藏和四個陷阱。每翻開一份寶藏，獎勵就再往上升。'},
  {id:'dice',boss:'三頭海蛇',name:'三頭骰盅',en:'TRINITY HYDRA',color:'#f399c3',asset:'4',short:'三顆骰子，一個預言',action:'擲出命運',tag:'猜大小・猜點數',desc:'三顆頭各守著一顆骰子。猜大、猜小，或直接預言三顆骰子的總點數。'}
];
export const SYMBOLS = [
  {id:'fish',name:'金魚',payout:3}, {id:'shell',name:'珍珠',payout:4},
  {id:'chest',name:'寶箱',payout:6}, {id:'bolt',name:'雷電',payout:10}, {id:'ball',name:'龍珠',payout:15}
];
export const FISH = [{name:'紅尾鮪',color:'#ff797f',icon:'fish'}, {name:'黃金河豚',color:'#ffcf66',icon:'puffer'}, {name:'閃電旗魚',color:'#6bdfff',icon:'swordfish'}, {name:'紫翼魟',color:'#c7a0ff',icon:'ray'}];
export const WHEEL = [0,1,0,2,0,1,0,3,0,1,0,'ball'];
export const TILE_MULTIPLIERS = [0,1.2,1.5,1.9,2.6,3.7,6,12];
const EXACT_MULTIPLIERS = [0,0,0,100,50,28,16,10,7.5,6.5,6,6,6.5,7.5,10,16,28,50,100];
export const diceMultiplier = (choice,total) => choice==='exact' ? EXACT_MULTIPLIERS[total] : 1.8;
export const randomInt = (n,rng=Math.random) => Math.min(n-1,Math.max(0,Math.floor(rng()*n)));
export function slotOutcome(symbols) {
  const same=symbols[0]===symbols[1]&&symbols[1]===symbols[2];
  if(same) {const s=SYMBOLS[symbols[0]];return {multiplier:s.payout,dragon:s.id==='ball',label:`${s.name}三連線`,symbols};}
  const pair=new Set(symbols).size===2;
  return {multiplier:pair?1:0,dragon:false,label:pair?'兩個相同・返還投入':'這次沒有連線',symbols};
}
export function diceOutcome(dice,choice,total) {
  const sum=dice.reduce((a,b)=>a+b,0);
  const win=choice==='small'?sum<=10:choice==='large'?sum>=11:sum===Number(total);
  return {dice,sum,multiplier:win?diceMultiplier(choice,total):0,dragon:win&&new Set(dice).size===1,label:win?`猜中了！總點數 ${sum}`:`總點數 ${sum}・沒有猜中`};
}
export function rollOutcome(game,options={},rng=Math.random) {
  if(game==='slots') return slotOutcome(Array.from({length:3},()=>randomInt(SYMBOLS.length,rng)));
  if(game==='race') {const winner=randomInt(4,rng),win=winner===options.fish;return {winner,selected:options.fish,multiplier:win?3.6:0,dragon:win&&rng()<.05,label:win?`${FISH[winner].name}奪冠！`:`${FISH[winner].name}第一名`};}
  if(game==='wheel') {const index=randomInt(WHEEL.length,rng),v=WHEEL[index];return {index,multiplier:v==='ball'?1:v,dragon:v==='ball',label:v==='ball'?'命運龍珠！':v===0?'海皇收下了本局投入':`命運停在 ×${v}`};}
  if(game==='dice') return diceOutcome(Array.from({length:3},()=>randomInt(6,rng)+1),options.choice,options.total);
  throw new Error('未知的遊戲');
}

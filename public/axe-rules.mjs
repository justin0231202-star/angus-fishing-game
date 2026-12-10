export const AXE_CHANCE=.001;
export const AXE_INTERVAL=20;
export const AXES=[
 {name:'金斧頭',id:'gold-axe',pull:.58,size:76,color:'#ffd46f'},
 {name:'銀斧頭',id:'silver-axe',pull:.58,size:76,color:'#d1edff'}
];
export const AXE_REBUKE='你太貪心了，你早就知道答案了對吧？';
export const isAxe=t=>t?.kind==='axe';
export const axeAppears=roll=>roll>=0&&roll<AXE_CHANCE;

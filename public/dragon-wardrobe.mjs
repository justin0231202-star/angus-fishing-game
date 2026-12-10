// Each costume is three independent shop purchases. The seated artwork faces right.
const sets = [
  ['majin-vegeta', '魔人達爾', '深藍戰鬥服', '魔印金髮', '金雷釣竿', '#efba30'],
  ['future-trunks', '未來特南克斯', '背劍短外套', '淡紫中分', '勇者劍竿', '#a593db'],
  ['goku-black', '黑悟空玫瑰', '紅腰帶道服', '玫瑰粉髮', '玫瑰氣鐮竿', '#e352aa'],
  ['roshi', '龜仙人', '龜殼花襯衫', '墨鏡白鬍頭飾', '龜殼浮標杖', '#ef953c'],
];
const slots = [['outfit', 100000], ['hair', 35000], ['rod', 50000]];
export const DRAGON_ITEMS = sets.flatMap(([slug, name, outfit, hair, rod, accent], column) =>
  slots.map(([category, price], row) => ({
    id: category + '-dragon-' + slug, name: name + '・' + [outfit, hair, rod][row],
    category, price, row, column, atlas: 'dragon', journey: true, dragon: true,
    look: slug, portrait: {accent}, description: '七龍珠系列，可與其他裝備自由搭配。',
  }))
);

const battleGear = [
  ['outfit', 'elite-armor', '賽亞人菁英戰甲', 0, 0, '#d3a132'],
  ['outfit', 'light-armor', '賽亞人輕型戰甲', 0, 1, '#d3a132'],
  ['outfit', 'turtle-gi', '孫悟空・龜仙流道服', 0, 2, '#ef8535'],
  ['outfit', 'piccolo-cape', '比克・披風修練服', 0, 3, '#9476bb'],
  ['hair', 'goku-spikes', '孫悟空・黑刺髮', 1, 0, '#65483c'],
  ['hair', 'white-turban', '比克・白頭巾', 1, 1, '#9ba1bf'],
  ['eyewear', 'green-scouter', '戰鬥力探測器・綠', 1, 2, '#69bf42'],
  ['eyewear', 'red-scouter', '戰鬥力探測器・紅', 1, 3, '#ce4645'],
];
const battlePrices = {outfit: 100000, hair: 35000, eyewear: 25000};
for (const [category, slug, name, row, column, accent] of battleGear) {
  DRAGON_ITEMS.push({
    id: category + '-dragon-' + slug, category, name, price: battlePrices[category],
    row, column, atlas: 'dragon-battle', journey: true, dragon: true,
    look: slug, portrait: {accent},
    description: category === 'eyewear' ? '獨立單眼探測器，可與髮型及表情混搭。鏡片讀數為裝飾。' : '七龍珠系列，可與其他裝備自由搭配。',
  });
}

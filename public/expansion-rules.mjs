export const RUMOR_PRICE=100000;
export const NUCLEAR_MODES=[{id:'standard',name:'衝擊核彈',description:'隨機 8 張非安全區地圖受衝擊；每圖 10% 出現核災哥吉拉。',chance:.1},{id:'radiation',name:'輻射核彈',description:'隨機 8 張非安全區地圖受輻射；每圖 25% 出現核災哥吉拉。',chance:.25},{id:'emp',name:'電磁核彈',description:'隨機 8 張非安全區地圖受電磁脈衝；每圖 5% 出現核災哥吉拉。',chance:.05}];
export const assetWeek=now=>Math.floor((now+8*3600000-4*86400000)/(7*86400000));

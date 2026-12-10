const HOUR=3600000,DAY=24*HOUR,TAIPEI=8*HOUR;
export const AUCTION_HOURS='台灣時間週一至週五 09:00～18:00';
function windowFor(time){
 const local=time+TAIPEI,start=Math.floor(local/DAY)*DAY-TAIPEI;
 const weekday=new Date(local).getUTCDay();
 return {start,end:start+18*HOUR,open:start+9*HOUR,weekday:weekday>=1&&weekday<=5};
}
export function auctionIsOpen(time){
 const {weekday,open,end}=windowFor(time);
 return weekday&&time>=open&&time<end;
}
export function auctionDeadline(time){
 let cursor=time;
 for(let i=0;i<8;i++){
  const {weekday,start,end}=windowFor(cursor);
  if(weekday&&cursor<end)return end;
  cursor=start+DAY;
 }
 throw new Error('Invalid auction time');
}
export const auctionEndLabel=time=>new Date(time).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})+'（台灣時間）';

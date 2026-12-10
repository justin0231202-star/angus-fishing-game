const HOUR=3600000,DAY=24*HOUR,TAIPEI=8*HOUR;
export const PVP_HOURS='台灣時間週一至週五 09:00～18:00';
export const PVP_CLOSED=`PvP 目前暫停，開放時間為${PVP_HOURS}。`;

// Return today's closing time only during an open session.
export function pvpClosesAt(now){
 const local=now+TAIPEI,day=new Date(local).getUTCDay();
 const start=Math.floor(local/DAY)*DAY-TAIPEI;
 return day>=1&&day<=5&&now>=start+9*HOUR&&now<start+18*HOUR?start+18*HOUR:0;
}

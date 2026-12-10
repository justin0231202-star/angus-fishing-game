export const DUNGEON_PERIODS=[2400,1900,2200,2800,1700];
export const DUNGEON_INPUT_GRACE=1500;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function dungeonPhase(boss,beat,at){return at<beat?0:((at-beat)%DUNGEON_PERIODS[boss])/DUNGEON_PERIODS[boss];}
export function dungeonStrikeTime(run,input,now){
  const at=input.pressedAt===undefined?now:input.pressedAt;
  if(!Number.isSafeInteger(at)||at<now-DUNGEON_INPUT_GRACE||at>now+150||at<run.beat||at>=run.expires)return null;
  const phase=dungeonPhase(run.boss,run.beat,at);
  return {at,hit:phase>=.35&&phase<=.65};
}

// Estimate network travel separately from server processing, then advance with
// a monotonic clock. A computer clock adjustment cannot jump the combat needle.
export class DungeonClock {
  constructor(read=()=>performance.now()){this.read=read;this.anchor=read();this.serverAt=Date.now();}
  sync(data,sent,received=this.read()){
    const roundTrip=Math.max(0,received-sent),processing=Number.isFinite(data.receivedAt)?clamp(data.now-data.receivedAt,0,roundTrip):roundTrip;
    this.anchor=received;this.serverAt=data.now+Math.max(0,roundTrip-processing)/2;
  }
  now(){return this.serverAt+Math.max(0,this.read()-this.anchor);}
}

export function bindDungeonStrike(button,dialog,strike){
  const activate=()=>{if(!button.disabled)strike();};
  button.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();button.focus({preventScroll:true});activate();});
  // Pointer taps resolve on press; detail=0 retains screen-reader activation.
  button.addEventListener('click',event=>{if(event.detail===0)activate();});
  const ownSpace=event=>event.code==='Space'&&(event.target===button||!['BUTTON','INPUT','TEXTAREA','SELECT'].includes(event.target.tagName));
  dialog.addEventListener('keydown',event=>{if(!ownSpace(event))return;event.preventDefault();if(!event.repeat)activate();});
  dialog.addEventListener('keyup',event=>{if(ownSpace(event))event.preventDefault();});
}

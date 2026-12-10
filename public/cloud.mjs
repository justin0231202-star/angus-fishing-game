import {confirmedFirstFish} from './catch-result-policy.mjs';
import {applyCatchToRecord,isStormReward} from './engine.mjs';
const PROFILE_KEY='angus-player-v1',QUEUE_KEY='angus-pending-catches-v1';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
export const eventId=()=>{
  if(crypto.randomUUID)return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
};
export class GameCloud {
  constructor({onRecord,onStatus,onRanking,onIdentity,onTreasure,onShared,onAxe}){
    this.onRecord=onRecord;this.onStatus=onStatus;this.onRanking=onRanking;this.onIdentity=onIdentity;this.onTreasure=onTreasure;this.onShared=onShared;this.onAxe=onAxe;
    this.preference=read(PROFILE_KEY,{});const pending=read(QUEUE_KEY,[]);
    this.queue=Array.isArray(pending)?pending.filter(item=>item&&typeof item.playerId==='string'&&item.event&&item.result&&!isStormReward(item.event)&&!isStormReward(item.result)):[];
    if(Array.isArray(pending)&&pending.length!==this.queue.length)write(QUEUE_KEY,this.queue);
    this.revision=0;this.player=null;this.flushing=null;this.ranking=null;this.resuming=null;this.mutating=0;this.requests=new Map();
  }
  async request(path,options={}){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
    const abort=()=>controller.abort();
    options.signal?.addEventListener('abort',abort,{once:true});
    if(options.signal?.aborted)abort();
    this.requests.set(controller,Date.now());
    try{
      const response=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',...options,signal:controller.signal,
        headers:{'Content-Type':'application/json',...(this.player?{'X-Angus-Player':this.player.id}:{}),...options.headers}});
      const value=await response.json().catch(()=>{throw new Error('連線暫時中斷，請再試一次。');});if(!response.ok){if(['IDENTITY_CHANGED','GM_SESSION_EXPIRED'].includes(value.code))location.reload();const error=new Error(value.error||'暫時無法連線，請再試一次。');error.status=response.status;throw error;}return value;
    }catch(error){if(error.name==='AbortError'||error instanceof TypeError)throw new Error('連線不穩，請稍後重試。');throw error;}finally{clearTimeout(timeout);options.signal?.removeEventListener('abort',abort);this.requests.delete(controller);}
  }
  recoverRequests(){
    // Browser suspension can delay timer callbacks. Expire them by wall time
    // when returning, retaining each pending transaction's original event ID.
    const now=Date.now();for(const [controller,began] of this.requests)if(now-began>=12000)controller.abort();
  }
  async resume(){
    this.recoverRequests();
    if(this.resuming)return this.resuming;
    if(!this.player)return;
    this.resuming=(async()=>{
      try{
        if(this.flushing)await this.flushing;
        await this.flush();
        const id=this.player?.id,revision=this.revision;
        if(!id||this.mutating||this.queue.some(item=>item.playerId===id))return;
        const {player}=await this.request('player');
        if(player?.id!==id||this.player?.id!==id||this.revision!==revision||this.mutating||this.flushing||this.queue.some(item=>item.playerId===id))return;
        this.player=player;this.revision++;this.onIdentity(player);this.onRecord(player);
      }catch{this.onStatus('Token待同步，連線恢復後會補上');}
      finally{this.resuming=null;void this.refreshRanking();}
    })();
    return this.resuming;
  }
  async load(){
    const {player}=await this.request('player');this.player=player;
    if(player)this.onIdentity(player);return player;
  }
  async join(name,legacy){
    if(this.flushing)await this.flushing;
    const payload={name};if(!this.player&&!this.preference.id)payload.legacy=legacy;
    const {player}=await this.request('player',{method:'POST',body:JSON.stringify(payload)});
    this.player=player;if(!player.isGm){this.preference={id:player.id,name:player.name};write(PROFILE_KEY,this.preference);}this.onIdentity(player);
    if(!this.queue.some(item=>item.playerId===player.id))this.onRecord(player);
    await this.flush();await this.refreshRanking();return player;
  }
  async acceptAccount(player){
    if(this.flushing)await this.flushing;
    this.player=player;this.revision++;this.preference={id:player.id,name:player.name};write(PROFILE_KEY,this.preference);
    this.onIdentity(player);this.onRecord(player);
    await this.flush();void this.refreshRanking();return player;
  }
  enqueue(result){
    if(!this.player||isStormReward(result))return;
    const event={id:eventId(),kind:result.kind,index:result.index};if(result.shared)event.shared=result.shared;if(result.weight!==undefined)event.weight=result.weight;
    if(result.kind==='treasure'){if(result.version===2)event.version=2;else event.stolen=result.stolen===true;}
    if(result.kind==='swimmer'&&result.form)event.form=result.form;
    this.queue.push({playerId:this.player.id,event,result});const saved=write(QUEUE_KEY,this.queue);
    this.onStatus(saved?'Token同步中…':'Token同步中，先別關閉頁面');void this.flush();
  }
  async flush(){
    if(this.flushing)return this.flushing;if(!this.player)return;
    if(!this.queue.some(entry=>entry.playerId===this.player.id)){this.onStatus('Token已儲存到雲端');return;}
    this.flushing=(async()=>{
      try{
        let item;
        while((item=this.queue.find(entry=>entry.playerId===this.player.id))){
          let response;try{response=await this.request('catches',{method:'POST',body:JSON.stringify(item.event)});}catch(error){if(item.result.shared&&error.status===409){this.queue=this.queue.filter(entry=>entry!==item);write(QUEUE_KEY,this.queue);this.onShared?.(null,error.message);continue;}throw error;}
          const {player,treasure,axe}=response;
          this.queue=this.queue.filter(entry=>entry!==item);write(QUEUE_KEY,this.queue);
          const isNewFish=confirmedFirstFish(this.player,player,item.result);
          this.player=player;const record={...player,fish:structuredClone(player.fish)};
          for(const pending of this.queue.filter(entry=>entry.playerId===player.id))if(!pending.result.shared)applyCatchToRecord(record,pending.result);
          this.revision++;this.onRecord(record);
          if(treasure)this.onTreasure?.(treasure);
          if(axe)this.onAxe?.(axe);
          if(item.result.shared&&!axe)this.onShared?.({...item.result,resolved:true,isNewFish});
        }
        this.onStatus('Token已儲存到雲端');
      }catch{this.onStatus('Token待同步，連線恢復後會補上');}
      finally{this.flushing=null;}
    })();
    return this.flushing;
  }
  async mutate(path,payload){
    this.mutating++;
    try{
    await this.flush();
    if(!this.player||this.queue.some(item=>item.playerId===this.player.id))throw new Error('請等漁獲Token同步後再試一次。');
    const result=await this.request(path,{method:'POST',body:JSON.stringify(payload)});
    this.player=result.player;this.revision++;this.onRecord(result.player);this.onStatus('Token與裝備已儲存到雲端');
    void this.refreshRanking();return result;
    }finally{this.mutating--;}
  }
  async refreshRanking(){
    if(this.ranking)return this.ranking;
    this.ranking=(async()=>{try{this.onRanking(await this.request('leaderboard'));}catch{this.onRanking(null);}finally{this.ranking=null;}})();
    return this.ranking;
  }
}

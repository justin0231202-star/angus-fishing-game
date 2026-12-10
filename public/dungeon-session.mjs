import {DungeonClock} from './dungeon-timing.mjs';

// A pending action is immutable. Only the explicit retry path may replay it.
export class DungeonSession {
  constructor(cloud,{clock=new DungeonClock(),readPending=()=>null,writePending=()=>{},changed=()=>{}}={}){
    Object.assign(this,{cloud,clock,readPending,writePending,changed});
    this.run=null;this.pending=null;this.busy=false;this.needsSync=false;
  }
  restore(){this.pending=this.readPending();this.run=null;this.needsSync=false;}
  setPending(value){this.pending=value;this.writePending(value);}
  canAct(){return !this.busy&&!this.pending&&!this.needsSync&&this.run?.status==='active'&&this.clock.now()>=this.run.beat&&this.clock.now()<this.run.expires;}
  async readState(){
    await this.cloud.flush();const sent=this.clock.read(),data=await this.cloud.request('dungeon');
    this.clock.sync(data,sent);this.run=data.run;this.needsSync=false;
    this.cloud.player=data.player;this.cloud.revision++;this.cloud.onRecord(data.player);
    return data;
  }
  async sync(){
    if(this.busy)return null;
    if(this.pending)return this.send('retry');
    this.busy=true;this.changed();
    try{return {data:await this.readState(),action:'sync'};}
    catch(error){this.needsSync=true;throw error;}
    finally{this.busy=false;this.changed();}
  }
  async send(action,value){
    if(this.busy)return null;
    if(this.pending&&action!=='retry')throw new Error('請先按「重試上次操作」確認結果。');
    if(!this.pending){
      if(action==='retry')return this.sync();
      if(['strike','storm'].includes(action)&&!this.canAct())return null;
      if(action!=='enter'&&!this.run)throw new Error('請先同步戰況。');
      this.setPending({id:crypto.randomUUID(),action,...(action==='enter'?{boss:value}:{runId:this.run.id,step:this.run.step,...(action==='claim'?{star:value}:{}),...(action==='strike'?{pressedAt:Math.round(value??this.clock.now())}:{})})});
    }
    const attempt=this.pending;this.busy=true;this.changed();
    try{
      // The press timestamp is already captured, before either network request.
      await this.cloud.flush();const sent=this.clock.read(),data=await this.cloud.mutate('dungeon',attempt);
      this.clock.sync(data,sent);this.run=data.run;this.needsSync=false;this.setPending(null);
      return {data,action:attempt.action};
    }catch(error){
      if(error.status&&error.status<500){
        this.setPending(null);this.needsSync=true;
        try{await this.readState();}catch{/* Keep actions disabled until a successful sync. */}
      }
      throw error;
    }finally{this.busy=false;this.changed();}
  }
}

import {confirmedStormTargets as confirmedTargets} from './storm-cast.mjs';

// The drop starts before any network work. A stored event ID makes retries safe.
export class BombCast {
  constructor(engine,send,{pending=null,persist=()=>{},id=()=>crypto.randomUUID()}={}){Object.assign(this,{engine,send,pending,persist,id,busy:false});}
  store(value){this.pending=value;this.persist(value);}
  restore(playerId){
    if(this.pending?.playerId!==playerId){this.store(null);return;}
    this.engine.beginBombCharge({x:this.pending.x,realm:this.pending.realm,status:'retry'});
  }
  async cast(playerId){
    if(this.busy)return null;
    if(this.pending?.playerId!==playerId)this.store(null);
    if(!this.pending)this.store({playerId,id:this.id(),targets:this.engine.bombTargets(),x:this.engine.boat.x,realm:this.engine.realm});
    this.busy=true;const attempt=this.pending;
    this.engine.beginBombCharge({x:attempt.x,realm:attempt.realm});
    try{
      const result=await this.send({id:attempt.id,targets:attempt.targets});
      const sameRealm=!attempt.realm||attempt.realm===this.engine.realm;
      const targets=confirmedTargets(attempt.targets,sameRealm?this.engine.bombTargets():[],result.results||[]);
      this.engine.confirmBomb(targets,{points:result.points,x:attempt.x,realm:attempt.realm});
      this.store(null);return result;
    }catch(error){
      if([400,401,409].includes(error.status)){this.store(null);this.engine.bombCharge=null;}
      else if(this.engine.bombCharge)this.engine.bombCharge.status='retry';
      throw error;
    }finally{this.busy=false;}
  }
}

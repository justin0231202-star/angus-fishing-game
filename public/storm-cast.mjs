// Keep one server-authoritative cast across slow connections and retries.
// Charging animates immediately; only confirmed victims receive impact effects.
export function confirmedStormTargets(requested,current,results){
  const used=new Set();
  return results.flatMap(result=>{
    const index=requested.findIndex((t,i)=>!used.has(i)&&(result.uid!==undefined?t.uid===result.uid:t.kind===result.kind&&t.index===result.index&&(t.form||'normal')===(result.form||'normal')&&(result.weight===undefined||t.weight===result.weight)));
    if(index<0)return [];
    used.add(index);const original=requested[index];
    const live=current.find(t=>original.uid!==undefined?t.uid===original.uid:t.kind===original.kind&&t.index===original.index);
    return [{...original,...result,x:live?.x??original.x,y:live?.y??original.y}];
  });
}

export class StormCast {
  constructor(engine,send,{id=()=>crypto.randomUUID()}={}){this.engine=engine;this.send=send;this.id=id;this.pending=null;this.busy=false;}
  async cast(){
    if(this.busy)return null;
    this.pending??={id:this.id(),targets:this.engine.stormTargets(),shared:true};
    this.busy=true;this.engine.beginStormCharge();
    try{
      const result=await this.send(this.pending);
      const failed=result.failed===true||result.outcome==='shock',results=result.results||[];
      const targets=failed?[]:confirmedStormTargets(this.pending.targets,this.engine.stormTargets(),results);
      this.engine.activateStorm(targets,{failed,points:result.points});
      this.pending=null;
      return {...result,failed,results};
    }catch(error){
      if([400,401,409].includes(error.status)){this.pending=null;this.engine.stormCharge=null;}
      else if(this.engine.stormCharge)this.engine.stormCharge.status='retry';
      throw error;
    }finally{this.busy=false;}
  }
}

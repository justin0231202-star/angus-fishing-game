// The parent page owns identity and the durable mutation outbox.
export class ArcadeSession {
 constructor(cloud,{read=()=>null,write=()=>{}}={}){Object.assign(this,{cloud,read,write});this.busy=false;}
 async send(action,payload={}){
  if(this.busy)throw new Error('上一筆操作仍在確認，請稍候。');
  this.busy=true;
  try{
   let attempt=this.read();
   if(action!=='sync'){
    if(attempt)throw new Error('請先按「同步／重試」確認上一筆結果。');
    attempt={...payload,id:crypto.randomUUID(),action};this.write(attempt);
   }
   if(attempt){
    try{const data=await this.cloud.mutate('arcade',attempt);this.write(null);return {...data,action:attempt.action};}
    catch(error){if(error.status&&error.status<500)this.write(null);throw error;}
   }
   await this.cloud.flush();const data=await this.cloud.request('arcade');
   this.cloud.player=data.player;this.cloud.revision++;this.cloud.onRecord(data.player);
   return {...data,action:'sync'};
  }finally{this.busy=false;}
 }
}

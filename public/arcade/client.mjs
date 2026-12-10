import '../browser-compat.mjs';
const requests=new Map();
window.addEventListener('message',event=>{
 if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='angus-arcade'||event.data.type!=='response')return;
 const request=requests.get(event.data.id);if(!request)return;requests.delete(event.data.id);clearTimeout(request.timeout);
 event.data.error?request.reject(new Error(event.data.error)):request.resolve(event.data.data);
});
function rpc(action,payload={}){
 if(parent===window)return Promise.reject(new Error('請從 Angus 釣魚日的「五大海怪秘境」進入。'));
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID(),timeout=setTimeout(()=>{requests.delete(id);reject(new Error('確認結果逾時，請按「同步／重試」。'));},35000);
  requests.set(id,{resolve,reject,timeout});parent.postMessage({channel:'angus-arcade',type:'request',id,action,payload},location.origin);
 });
}
export class ArcadeClient {
 constructor(){this.needsSync=true;this.state={balance:0,isGm:false,balls:[],history:[],pending:null,unclaimed:0,rewards:[],unlocked:false};this.result=null;}
 async call(action,payload){try{const data=await rpc(action,payload);this.state=data.state;this.needsSync=false;return data;}catch(error){this.needsSync=true;throw error;}}
 sync(){return this.call('sync');}
 async begin(game,bet,options){
  const before=this.state;const data=await this.call('begin',{game,bet,options});this.result=data.result;
  // Keep the reveal exciting while the server already durably owns settlement.
  this.presenting=game==='tiles'?null:{...before,balance:before.isGm?before.balance:Math.max(0,before.balance-bet)};
  return data.round;
 }
 settle(){const result=this.result;this.result=null;return result;}
 async reveal(index){const p=this.state.pending;return this.call('reveal',{roundId:p.id,step:p.step,index});}
 async cashout(){const p=this.state.pending;return (await this.call('cashout',{roundId:p.id,step:p.step})).result;}
 async claimBall(star){return this.call('claim',{roundId:this.state.rewards[0],star});}
}

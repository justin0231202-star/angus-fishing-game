import {balancedOutcome,TILE_TRAPS} from './arcade-balance.mjs';
import {GAMES,randomInt,TILE_MULTIPLIERS} from '../public/arcade/core.mjs';

// Only this server module chooses results. Every monetary write is guarded by
// an immutable request ID inside one D1 transaction.
const secureRandom=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const uuid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
export function visibleRound(row){
 if(!row)return null;
 const outcome=JSON.parse(row.outcome);
 if(row.status==='active'&&row.game==='tiles')outcome.traps=[];
 return {id:row.id,game:row.game,bet:row.bet,options:JSON.parse(row.options),outcome,step:row.step,status:row.status,payout:row.payout,net:row.payout-row.bet,at:row.created_at,choice:row.choice};
}
export async function arcadeApi({database,player,publicPlayer,InputError,input=null,now=Date.now(),rng=secureRandom}){
 const pid=player.id,stmt=(sql,...values)=>database.prepare(sql).bind(...values);
 const fail=(message,status=409)=>{throw new InputError(message,status);};
 await stmt('UPDATE players SET arcade_unlocked=1 WHERE id=? AND arcade_unlocked=0 AND (is_gm=1 OR MAX(earned,score)>=100000)',pid).run();
 const getRound=id=>stmt('SELECT * FROM arcade_rounds WHERE player_id=? AND id=?',pid,id).first();
 const requestGate='EXISTS(SELECT 1 FROM arcade_actions WHERE player_id=? AND id=? AND applied=0)';
 let reply={};
 if(input){
  if(!uuid(input.id))fail('操作識別不正確。',400);
  if(input.action==='begin'){
   if(!GAMES.some(g=>g.id===input.game)||!Number.isSafeInteger(input.bet)||input.bet<100||input.bet>100000)fail('請輸入 100～100,000 的整數 Token。',400);
   const options=input.options||{};
   if(input.game==='race'&&(!Number.isInteger(options.fish)||options.fish<0||options.fish>3))fail('請選擇一隻魚。',400);
   if(input.game==='dice'&&(!['small','large','exact'].includes(options.choice)||(options.choice==='exact'&&(!Number.isInteger(options.total)||options.total<3||options.total>18))))fail('請選擇有效的預言。',400);
   // Repeat begins reuse their stored result; never roll a second time.
   let round=await getRound(input.id);
   if(!round){
    let outcome;
    if(input.game==='tiles'){
     const cells=Array.from({length:9},(_,i)=>i);
     for(let i=8;i>0;i--){const j=randomInt(i+1,rng);[cells[i],cells[j]]=[cells[j],cells[i]];}
     outcome={traps:cells.slice(0,TILE_TRAPS),revealed:[],multiplier:0,dragon:false};
    }else outcome=balancedOutcome(input.game,options,rng);
    const active=input.game==='tiles',payout=active?0:Math.floor(input.bet*outcome.multiplier),won=!active&&(payout>input.bet||outcome.dragon),boss=GAMES.findIndex(g=>g.id===input.game);
    await database.batch([
     stmt(`INSERT INTO arcade_rounds(player_id,id,game,bet,options,outcome,status,payout,dragon,created_at,finished_at) SELECT id,?,?,?,?,?,?,?,?,?,? FROM players WHERE id=? AND arcade_unlocked=1 AND (is_gm=1 OR score>=?) AND NOT EXISTS(SELECT 1 FROM arcade_rounds WHERE player_id=? AND status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id=? AND ((status='active' AND expires>?) OR (status='won' AND choice=-1))) ON CONFLICT DO NOTHING`,input.id,input.game,input.bet,JSON.stringify(options),JSON.stringify(outcome),active?'active':'done',payout,outcome.dragon?1:0,now,active?0:now,pid,input.bet,pid,pid,now),
     stmt(`UPDATE players SET score=CASE WHEN is_gm=1 THEN score ELSE score-?+? END,caught=CASE WHEN ? THEN json_set(caught,?,json('true')) ELSE caught END,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM arcade_rounds WHERE player_id=? AND id=? AND paid=0)`,input.bet,payout,won?1:0,'$."boss:'+boss+'"',now,pid,pid,input.id),
     stmt('UPDATE arcade_rounds SET paid=1 WHERE player_id=? AND id=?',pid,input.id)
    ]);
    round=await getRound(input.id);
   }
   if(!round)fail('尚未解鎖、Token 不足，或有未完成的挑戰。請同步後再試。');
   if(round.game!==input.game||round.bet!==input.bet)fail('這筆操作已存在，請同步原本結果。');
   reply={round:visibleRound(round),result:round.status==='done'?visibleRound(round):null};
  }else{
   if(!['reveal','cashout','claim'].includes(input.action)||!uuid(input.roundId))fail('無效的副本操作。',400);
   const previous=await stmt('SELECT * FROM arcade_actions WHERE player_id=? AND id=?',pid,input.id).first();
   if(previous){
    if(previous.round_id!==input.roundId||previous.action!==input.action)fail('操作不符。');
    reply=JSON.parse(previous.response);
   }else{
    const row=await getRound(input.roundId);if(!row)fail('找不到這局挑戰。',404);
    if(input.action==='claim'){
     if(!Number.isInteger(input.star)||input.star<1||input.star>7)fail('請選擇一至七星龍珠。',400);
     if(row.status!=='done'||!row.dragon||row.choice!==-1)fail('這局沒有待領取的龍珠。');
     const bit=1<<(input.star-1),response={claimed:input.star};
     await database.batch([
      stmt(`INSERT INTO arcade_actions(player_id,id,round_id,action,response) SELECT ?,?,?,?,? FROM arcade_rounds WHERE player_id=? AND id=? AND status='done' AND dragon=1 AND choice=-1 ON CONFLICT DO NOTHING`,pid,input.id,row.id,input.action,JSON.stringify(response),pid,row.id),
      stmt(`UPDATE players SET score=score+CASE WHEN (dragon_mask|?)=127 AND is_gm=0 THEN 100000 ELSE 0 END,summons=summons+CASE WHEN (dragon_mask|?)=127 THEN 1 ELSE 0 END,dragon_mask=CASE WHEN (dragon_mask|?)=127 THEN 0 ELSE dragon_mask|? END,updated_at=? WHERE id=? AND ${requestGate}`,bit,bit,bit,bit,now,pid,pid,input.id),
      stmt(`UPDATE arcade_rounds SET choice=? WHERE player_id=? AND id=? AND ${requestGate}`,input.star,pid,row.id,pid,input.id),
      stmt('UPDATE arcade_actions SET applied=1 WHERE player_id=? AND id=?',pid,input.id)
     ]);
    }else{
     if(row.game!=='tiles'||row.status!=='active'||!Number.isInteger(input.step)||input.step!==row.step)fail('這局已更新，請同步後繼續。');
     const o=JSON.parse(row.outcome);let response={};
     if(input.action==='reveal'){
      if(!Number.isInteger(input.index)||input.index<0||input.index>8||o.revealed.includes(input.index))fail('請選擇還沒翻開的龜甲。',400);
      o.revealed.push(input.index);
      if(o.traps.includes(input.index)){o.ended=true;o.multiplier=0;o.label='碰到陷阱！這局寶藏留在海底';response.trap=true;}
      else{o.multiplier=TILE_MULTIPLIERS[o.revealed.length];response.safe=true;response.count=o.revealed.length;if(o.revealed.length===9-o.traps.length){o.ended=true;o.dragon=true;o.label=`${o.revealed.length} 份寶藏！巨龜獻上龍珠`;response.complete=true;}}
     }else{
      if(!o.revealed.length)fail('至少找到一份寶藏才能領獎。');
      o.ended=true;o.label=`帶走 ${o.revealed.length} 份寶藏`;
     }
     const payout=o.ended?Math.floor(row.bet*o.multiplier):0,won=payout>row.bet||o.dragon;
     const next={...row,outcome:JSON.stringify(o),payout,dragon:o.dragon?1:0,status:o.ended?'done':'active',step:row.step+1};
     response={...response,round:visibleRound(next),result:o.ended?visibleRound(next):null};
     await database.batch([
      stmt(`INSERT INTO arcade_actions(player_id,id,round_id,action,response) SELECT ?,?,?,?,? FROM arcade_rounds WHERE player_id=? AND id=? AND status='active' AND step=? ON CONFLICT DO NOTHING`,pid,input.id,row.id,input.action,JSON.stringify(response),pid,row.id,row.step),
      stmt(`UPDATE arcade_rounds SET outcome=?,payout=?,dragon=?,status=?,step=step+1,finished_at=? WHERE player_id=? AND id=? AND ${requestGate}`,next.outcome,payout,next.dragon,next.status,o.ended?now:0,pid,row.id,pid,input.id),
      stmt(`UPDATE players SET score=CASE WHEN is_gm=1 THEN score ELSE score+? END,caught=CASE WHEN ? THEN json_set(caught,'$."boss:3"',json('true')) ELSE caught END,updated_at=? WHERE id=? AND ${requestGate}`,payout,won?1:0,now,pid,pid,input.id),
      stmt('UPDATE arcade_actions SET applied=1 WHERE player_id=? AND id=?',pid,input.id)
     ]);
    }
    const receipt=await stmt('SELECT response FROM arcade_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
    if(!receipt)fail('戰況已更新，請同步後繼續。');reply=JSON.parse(receipt.response);
   }
  }
 }
 const current=await stmt('SELECT * FROM players WHERE id=?',pid).first();
 const pending=await stmt("SELECT * FROM arcade_rounds WHERE player_id=? AND status='active'",pid).first();
 const history=await stmt("SELECT * FROM arcade_rounds WHERE player_id=? AND status='done' ORDER BY created_at DESC,id DESC LIMIT 12",pid).all();
 const rewards=await stmt("SELECT id FROM arcade_rounds WHERE player_id=? AND status='done' AND dragon=1 AND choice=-1 ORDER BY created_at LIMIT 100",pid).all();
 return {...reply,player:publicPlayer(current),state:{unlocked:!!current.arcade_unlocked,balance:Math.max(0,current.score),isGm:current.is_gm===1,balls:Array.from({length:7},(_,i)=>i+1).filter(star=>current.dragon_mask&(1<<(star-1))),history:history.results.map(visibleRound),pending:visibleRound(pending),rewards:rewards.results.map(r=>r.id),unclaimed:rewards.results.length}};
}

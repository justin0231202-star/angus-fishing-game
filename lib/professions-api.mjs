import {PVP_ACTIONS,pvpAction,pvpState} from './pvp.mjs';
import {professionSocial,socialState,settleProfessionEscrow} from './profession-interactions.mjs';
import {professionById,PROFESSION_ITEMS,JOB_QUESTS,TRANSFER_XP,jobProgress,trialAction} from '../public/professions.mjs';
import {professionTransaction} from './profession-transactions.mjs';
export async function professionsApi({database,player,input,publicPlayer,InputError,now=Date.now()}){
 const pid=player.id,stmt=(q,...a)=>database.prepare(q).bind(...a),fresh=()=>stmt('SELECT * FROM players WHERE id=?',pid).first();let outcome=null;await settleProfessionEscrow(database,pid,now);
 if(input){
  if(!/^[a-f0-9-]{36}$/.test(input.id||''))throw new InputError('職業操作不正確。',400);
  const previous=await stmt('SELECT * FROM profession_actions WHERE player_id=? AND id=? AND applied=1',pid,input.id).first();
  if(previous){if(previous.payload!==JSON.stringify(input))throw new InputError('請重試原本的操作。',409);outcome=JSON.parse(previous.result);}
  else{
   const row=await fresh(),q=await stmt('SELECT * FROM profession_quests WHERE player_id=?',pid).first(),data=JSON.parse(q?.data||'{}');
   const run=options=>professionTransaction({database,player:row,input,InputError,now,...options});
   if(PVP_ACTIONS.includes(input.action))outcome=await pvpAction({database:database,player:row,input,InputError,now});
   else if(['invite','accept','leave','tip','reject-tip','block-beg'].includes(input.action))outcome=await professionSocial({database,player:row,input,InputError,now});
   else if(input.action==='change'){
    const next=professionById(input.profession),current=professionById(row.profession);
    if(!current)throw new InputError('先完成第一次轉職，才能使用職業轉換卡。',409);
    if(!next||next.id===current.id)throw new InputError('請選擇另一個職業。',400);
    if(input.from!==current.id)throw new InputError('目前職業已變更，請重新選擇。',409);
    if(!row.is_gm&&row.profession_change_cards<1)throw new InputError('需要 1 張職業轉換卡。',409);
    const changes=[[`UPDATE players SET profession=?,profession_change_cards=profession_change_cards-CASE WHEN is_gm=1 THEN 0 ELSE 1 END,updated_at=? WHERE id=? AND {gate}`,next.id,now,pid]];
    for(const item of PROFESSION_ITEMS.filter(i=>i.profession===current.id)){
     const path='$.'+item.category;
     changes.push(['UPDATE players SET equipment=json_remove(equipment,?) WHERE id=? AND json_extract(equipment,?)=? AND {gate}',path,pid,path,item.id]);
    }
    outcome=await run({condition:'p.profession=? AND (p.profession_change_cards>0 OR p.is_gm=1)',params:[current.id],changes,result:{message:`已更換為${next.name}，職業等級與經驗已保留。`}});
   }else if(input.action==='start'){
    if(row.fishing_xp<TRANSFER_XP||row.profession)throw new InputError('人物 50 等以上、尚未轉職才能接取。',409);
    if(!JOB_QUESTS[input.profession])throw new InputError('請先選擇職業。',400);
    if(q)throw new InputError('已接取轉職任務；可繼續完成或先放棄。',409);
    const state={job:input.profession,items:[],trial:null};
    outcome=await run({condition:"p.profession='' AND p.fishing_xp>=? AND NOT EXISTS(SELECT 1 FROM profession_quests WHERE player_id=p.id)",params:[TRANSFER_XP],changes:[["INSERT INTO profession_quests(player_id,started_at,base_total,base_casts,data) SELECT ?,?,?,0,? WHERE {gate}",pid,now,row.total,JSON.stringify(state)]],result:{message:'已接取，前往指定海域點選海底發光的任務物件。'}});
   }else if(['collect','trial-start','trial-step','complete','abandon','travel'].includes(input.action)){
    if(!q||!JOB_QUESTS[data.job]||row.profession)throw new InputError('請先接取尚未完成的轉職任務。',409);
    const definition=JOB_QUESTS[data.job],state={...data},changes=[],ready=definition.materials.every(m=>state.items?.includes(m.id));let condition="p.profession='' AND EXISTS(SELECT 1 FROM profession_quests WHERE player_id=p.id AND data=? AND completed_at=0)",params=[q.data],message='進度已更新。';
    if(input.action==='abandon'){changes.push(['DELETE FROM profession_quests WHERE player_id=? AND {gate}',pid]);message='已放棄，可重新選擇職業。';}
    else if(input.action==='travel'){
     const allowed=definition.materials.map(m=>m.realm).concat('sunny');if(!allowed.includes(input.realm))throw new InputError('只能前往任務指定海域。',400);
     condition+=" AND NOT EXISTS(SELECT 1 FROM arcade_rounds WHERE player_id=p.id AND status='active') AND NOT EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id=p.id AND status='active' AND expires>?)";params.push(now);
     changes.push(['UPDATE players SET realm=? WHERE id=? AND {gate}',input.realm,pid],['DELETE FROM room_presence WHERE player_id=? AND {gate}',pid],['UPDATE room_fish SET owner=NULL,client=NULL,claim=NULL,lease=0 WHERE owner=? AND {gate}',pid],['UPDATE auto_fishing_sessions SET enabled=0 WHERE player_id=? AND {gate}',pid]);message='已前往任務海域。';
    }else if(input.action==='collect'){
     const material=definition.materials.find(m=>m.id===input.materialId);if(!material||state.items?.includes(material.id))throw new InputError('這個任務物件已收集或不存在。',409);
     if(row.realm!==material.realm)throw new InputError('請到任務指定海域收集。',409);
     condition+=' AND p.realm=? AND EXISTS(SELECT 1 FROM room_presence WHERE player_id=p.id AND realm=p.realm AND updated_at>?)';params.push(material.realm,now-15000);
     state.items=[...(state.items||[]),material.id];message=`取得 ${material.name}！`;
    }else if(input.action==='trial-start'){
     if(!ready||row.realm!=='sunny')throw new InputError('集齊材料後，到晴日海灣啟動試煉。',409);
     if(state.trial?.step>=definition.steps)throw new InputError('試煉已完成，可確認轉職。',409);
     state.trial={id:crypto.randomUUID(),step:0,due:now+2500,deadline:now+7500};message=`${definition.trial}：等待發光時點擊${trialAction(data.job)}目標。`;
    }else if(input.action==='trial-step'){
     const trial=state.trial;if(!trial||input.trialId!==trial.id||input.step!==trial.step||trial.step>=definition.steps||row.realm!=='sunny')throw new InputError('試煉狀態已變動，請重新同步。',409);
     condition+=' AND p.realm=\'sunny\' AND EXISTS(SELECT 1 FROM room_presence WHERE player_id=p.id AND realm=p.realm AND updated_at>?)';params.push(now-15000);
     if(now<trial.due)throw new InputError('還沒到行動時機，等待目標發光。',409);
     if(now>trial.deadline){state.trial=null;message='這次試煉失敗，材料保留，隨時可以重新挑戰。';}
     else{state.trial={...trial,step:trial.step+1,due:now+2500,deadline:now+7500};message=state.trial.step>=definition.steps?'試煉成功！回到任務欄確認轉職。':`${trialAction(data.job)}成功，繼續保護／追擊目標！`;}
    }else if(input.action==='complete'){
     if(!ready||state.trial?.step<definition.steps||!state.trial)throw new InputError('請先完成材料收集與最終試煉。',409);
     changes.push(['UPDATE players SET profession=?,job_xp=0,job_cooldowns=\'{}\',skill_helper=\'{}\' WHERE id=? AND {gate}',data.job,pid],['UPDATE profession_quests SET completed_at=? WHERE player_id=? AND {gate}',now,pid]);changes.push(['UPDATE skill_bindings SET until=? WHERE caster_id=? AND {gate}',now,pid]);if(data.job==='tamer'){
      const target=JSON.stringify({kind:'fish',index:12});
      const noPet="NOT EXISTS(SELECT 1 FROM pet_companions WHERE player_id=? AND dead=0 AND consumed_at=0)";
      changes.push([`INSERT INTO aquarium_captures(player_id,target_key,target,count,realm,first_at,last_at) SELECT ?,'fish:sea-turtle',?,1,'sunny',?,? WHERE ${noPet} AND {gate} ON CONFLICT(player_id,target_key) DO UPDATE SET count=count+1`,pid,target,now,now,pid]);
      changes.push([`INSERT INTO pet_companions(player_id,id,target_key,target,ordinal,created_at) SELECT ?,?,'fish:sea-turtle',?,COALESCE((SELECT MAX(ordinal) FROM pet_companions WHERE player_id=? AND target_key='fish:sea-turtle'),0)+1,? WHERE ${noPet} AND {gate} ON CONFLICT DO NOTHING`,pid,'profession-turtle:'+pid,target,pid,now,pid]);
      changes.push(["INSERT INTO pet_slots(player_id,pet_id,last_attack) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM pet_companions WHERE player_id=? AND id=? AND dead=0 AND consumed_at=0) AND {gate} ON CONFLICT(player_id) DO UPDATE SET pet_id=excluded.pet_id",pid,'profession-turtle:'+pid,now,pid,'profession-turtle:'+pid]);
     }message=`轉職成功！${professionById(data.job).name} Lv.1，已學會第一招。`;
    }
    if(!['abandon','travel','complete'].includes(input.action))changes.push(['UPDATE profession_quests SET data=? WHERE player_id=? AND {gate}',JSON.stringify(state),pid]);
    outcome=await run({condition,params,changes,result:{message}});
   }else throw new InputError('職業操作不正確。',400);
  }
 }
 const row=await fresh(),q=await stmt('SELECT * FROM profession_quests WHERE player_id=?',pid).first();
 return {player:publicPlayer(row),quest:q?{started:q.started_at,completed:q.completed_at,...JSON.parse(q.data||'{}')}:null,progress:jobProgress(row.job_xp),outcome,...await socialState(database,pid,now),duels:await pvpState(database,pid,row.realm,now),now};
}

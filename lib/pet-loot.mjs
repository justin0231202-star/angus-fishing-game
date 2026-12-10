import {petLoyalty} from '../public/pet-rules.mjs';
import {chestOutcome,TRAVEL_SCENES} from '../public/engine.mjs';
const uuid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
// The pet's selected collectible streams are rolled here instead of in the
// client engine. One shared cursor per player prevents extra rolls across tabs,
// reloads, equipment changes and retries. No offline catch-up is performed.
export async function petLootApi({database:db,player,input,publicPlayer,InputError,now=Date.now(),rng=random}){
 const pid=player.id,stmt=(sql,...args)=>db.prepare(sql).bind(...args);
 const reply=async(result={})=>({player:publicPlayer(await stmt('SELECT * FROM players WHERE id=?',pid).first()),choices:(await stmt('SELECT choices FROM pet_loot_sessions WHERE player_id=?',pid).first())?.choices??3,...result});
 if(!input)return reply();
 if(!uuid(input.id)||!['settings','collect'].includes(input.action))throw new InputError('代撿設定不正確。');
 if(input.action==='settings'){
  if(!Number.isInteger(input.choices)||input.choices<0||input.choices>3)throw new InputError('請選擇要代撿的物品。');
  await stmt('INSERT INTO pet_loot_sessions(player_id,choices,next_dragon,next_chest) VALUES(?,?,?,?) ON CONFLICT(player_id) DO UPDATE SET choices=excluded.choices,revision=revision+1',pid,input.choices,now+20000,now+14000).run();return reply();
 }
 if(!uuid(input.client))throw new InputError('請先回到釣場。');
 const previous=await stmt("SELECT result FROM pet_events WHERE player_id=? AND id=? AND action='collect' AND applied=1",pid,input.id).first();
 if(previous)return reply({loot:JSON.parse(previous.result)});
 await stmt('INSERT INTO pet_loot_sessions(player_id,next_dragon,next_chest) VALUES(?,?,?) ON CONFLICT DO NOTHING',pid,now+20000,now+14000).run();
 const state=await stmt('SELECT * FROM pet_loot_sessions WHERE player_id=?',pid).first();
 const pet=await stmt(`SELECT c.* FROM pet_slots s JOIN pet_companions c ON c.player_id=s.player_id AND c.id=s.pet_id JOIN room_presence r ON r.player_id=c.player_id JOIN players p ON p.id=c.player_id WHERE c.player_id=? AND c.dead=0 AND c.consumed_at=0 AND p.realm=? AND r.realm=p.realm AND r.client=? AND r.updated_at>?`,pid,player.realm,input.client,now-15000).first();
 if(!pet||petLoyalty(pet)<85||!state.choices)return reply({eligible:false});
 const dragonDue=now>=state.next_dragon,chestDue=now>=state.next_chest;
 if(!dragonDue&&!chestDue)return reply({eligible:true});
 const dragon=(state.choices&1)&&dragonDue&&rng()<.05?Math.floor(rng()*7):null;
 const chest=(state.choices&2)&&chestDue&&rng()<.4?chestOutcome(rng()):null;
 const destinations=TRAVEL_SCENES.filter(s=>s.id!==player.realm);
 const destination=chest==='map'?destinations[Math.floor(rng()*destinations.length)].id:chest==='rick'?'sunny':null;
 const loot={dragon,chest,destination,petId:pet.id},result=JSON.stringify(loot);
 const gate="EXISTS(SELECT 1 FROM pet_events WHERE player_id=? AND id=? AND action='collect' AND applied=0)",g=[pid,input.id];
 const statements=[stmt(`INSERT INTO pet_events(player_id,id,pet_id,action,result,created_at)
 SELECT p.id,?,c.id,'collect',?,? FROM players p JOIN pet_slots s ON s.player_id=p.id JOIN pet_companions c ON c.player_id=p.id AND c.id=s.pet_id JOIN pet_loot_sessions l ON l.player_id=p.id
 WHERE p.id=? AND p.realm=? AND c.id=? AND c.dead=0 AND c.consumed_at=0 AND c.xp=? AND c.loyalty IS ? AND l.revision=?
 AND EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.realm=p.realm AND r.client=? AND r.updated_at>?)
 AND NOT EXISTS(SELECT 1 FROM arcade_rounds a WHERE a.player_id=p.id AND a.status='active')
 AND NOT EXISTS(SELECT 1 FROM dungeon_runs d WHERE d.player_id=p.id AND d.status='active' AND d.expires>?) ON CONFLICT DO NOTHING`,input.id,result,now,pid,player.realm,pet.id,pet.xp,pet.loyalty??null,state.revision,input.client,now-15000,now),
 stmt(`UPDATE pet_loot_sessions SET next_dragon=?,next_chest=?,revision=revision+1 WHERE player_id=? AND ${gate}`,dragonDue?now+20000:state.next_dragon,chestDue?now+10000+Math.floor(rng()*8000):state.next_chest,pid,...g)];
 if(dragon!==null){const bit=1<<dragon;
 statements.push(stmt(`UPDATE players SET score=score+CASE WHEN (dragon_mask|?)=127 THEN 100000 ELSE 0 END,summons=summons+CASE WHEN (dragon_mask|?)=127 THEN 1 ELSE 0 END,earned=MAX(0,earned)+CASE WHEN (dragon_mask|?)=127 THEN 100000 ELSE 0 END,dragon_mask=CASE WHEN (dragon_mask|?)=127 THEN 0 ELSE dragon_mask|? END,caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,?,json('true')),updated_at=? WHERE id=? AND ${gate}`,bit,bit,bit,bit,bit,`$."dragonball:${dragon}"`,now,pid,...g));}
 if(chest){const points=chest==='coins'?5000:chest==='rick'?-500:0;
 statements.push(stmt(`UPDATE players SET score=MAX(0,score+?),earned=MAX(0,earned)+?,hands=hands+?,pistols=pistols+?,treasures=treasures+1,realm=COALESCE(?,realm),caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,'$.treasure',json('true')),updated_at=? WHERE id=? AND ${gate}`,points,Math.max(0,points),Number(chest==='hand'),Number(chest==='pistol'),destination,now,pid,...g));
 if(chest==='map')statements.push(stmt(`UPDATE players SET caught=json_set(CASE WHEN caught='' THEN '{}' ELSE caught END,'$.map',json('true')) WHERE id=? AND ${gate}`,pid,...g));}
 statements.push(stmt(`UPDATE pet_events SET applied=1 WHERE player_id=? AND id=? AND action='collect' AND applied=0`,...g));
 await db.batch(statements);
 const saved=await stmt("SELECT result FROM pet_events WHERE player_id=? AND id=? AND action='collect' AND applied=1",...g).first();
 return reply({eligible:!!saved,loot:saved?JSON.parse(saved.result):null});
}

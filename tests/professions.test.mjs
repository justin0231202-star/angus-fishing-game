import test from 'node:test';import assert from 'node:assert/strict';
import {fixture,id} from './profession-fixture.mjs';
import {PROFESSIONS,PROFESSION_ITEMS,JOB_QUESTS,JOB_SKILLS,TRANSFER_XP,jobProgress,jobRequiredXp,jobCost,jobCatchXp} from '../public/professions.mjs';
import {GM_GIFT_ITEMS} from '../public/catalog.mjs';
for(const job of PROFESSIONS)test(`${job.name}: materials exist in required seas, replay safely, trial survives failure and transfers to Lv1`,async t=>{
 const f=fixture(t),p=f.player();await f.call(p,{id:id(),action:'start',profession:job.id});
 await assert.rejects(f.call(p,{id:id(),action:'complete'}),e=>e.status===409);
 const def=JOB_QUESTS[job.id];for(const m of def.materials){f.realm(p,m.realm==='sunny'?'mtk':'sunny');await assert.rejects(f.call(p,{id:id(),action:'collect',materialId:m.id}),e=>e.status===409);f.realm(p,m.realm);const req={id:id(),action:'collect',materialId:m.id};await Promise.all([f.call(p,req),f.call(p,req)]);}
 f.realm(p,'sunny');let q=(await f.call(p,{id:id(),action:'trial-start'})).quest;await assert.rejects(f.call(p,{id:id(),action:'trial-step',trialId:q.trial.id,step:0}),e=>e.status===409);
 f.tick(8000);q=(await f.call(p,{id:id(),action:'trial-step',trialId:q.trial.id,step:0})).quest;assert.equal(q.items.length,3);assert.equal(q.trial,null);
 q=(await f.call(p,{id:id(),action:'trial-start'})).quest;for(let step=0;step<def.steps;step++){f.tick(2501);q=(await f.call(p,{id:id(),action:'trial-step',trialId:q.trial.id,step})).quest;}
 const complete={id:id(),action:'complete'},result=await f.call(p,complete);await f.call(p,complete);assert.equal(result.player.profession,job.id);assert.equal(result.player.jobXp,0);assert.equal(result.player.fishing_xp,TRANSFER_XP);assert.equal(jobProgress(result.player.jobXp).level,1);assert.equal(JOB_SKILLS.filter(s=>s.profession===job.id&&s.levels[0]===1).length,1);
 for(const item of PROFESSION_ITEMS){if(item.profession!==job.id){await assert.rejects(f.shop(p,item),e=>e.status===403);assert(!GM_GIFT_ITEMS.some(g=>g.id===item.id));continue;}const before=f.get(p).score;await Promise.all([f.shop(p,item),f.shop(p,item)]);assert.equal(f.get(p).score,before-item.price);}
});
test('Lv49 cannot start, foreign materials and malformed choices cannot progress; XP boundaries follow approved curve',async t=>{const f=fixture(t),p=f.player();f.sql.prepare('UPDATE players SET fishing_xp=?').run(TRANSFER_XP-1);await assert.rejects(f.call(p,{id:id(),action:'start',profession:'pirate'}),e=>e.status===409);f.sql.prepare('UPDATE players SET fishing_xp=?').run(TRANSFER_XP);await assert.rejects(f.call(p,{id:id(),action:'start',profession:'fake'}),e=>e.status===400);assert.equal(jobCost(1),10500);assert.equal(jobRequiredXp(10),232500);assert.equal(jobRequiredXp(30),4567500);for(const level of [1,10,15,20,30,70])assert.equal(jobProgress(jobRequiredXp(level)).level,level);assert.equal(jobCatchXp({tier:'common'},true),50);});
test('skills enforce ownership, level and safe area; damage and replay are bounded',async t=>{const f=fixture(t),p=f.player('thunder'),enemy=f.player('pirate'),uid=f.fish();f.realm(p,'mtk');f.realm(enemy,'mtk');
 await assert.rejects(f.cast(p,{id:id(),action:'cast',skill:'job-pirate-0',targetUid:uid}),e=>e.status===403);await assert.rejects(f.cast(p,{id:id(),action:'cast',skill:'job-thunder-4',targetUid:uid}),e=>e.status===403);
 const input={id:id(),action:'cast',skill:'job-thunder-0',targetUid:uid};const hit=await f.cast(p,input);const before=f.sql.prepare('SELECT data FROM room_fish WHERE uid=?').get(uid).data;await f.cast(p,input);assert.equal(f.sql.prepare('SELECT data FROM room_fish WHERE uid=?').get(uid).data,before);assert(hit.context.hits[0].damage>0);await assert.rejects(f.cast(p,{...input,id:id()}),e=>e.status===409);
 f.tick(10000);f.realm(p,'sunny');f.realm(enemy,'sunny');await assert.rejects(f.cast(p,{...input,id:id(),targetUid:undefined,targetId:enemy.id}),e=>e.status===409);
});
test('pirate protects floor and cooldown, escrow and transfer conserve money, refunds only once',async t=>{const f=fixture(t),p=f.player('pirate'),victim=f.player();f.realm(p,'mtk');f.realm(victim,'mtk');const req={id:id(),action:'cast',skill:'job-pirate-0',targetId:victim.id};const r=await f.cast(p,req);assert.equal(r.context.stolen,2000);await f.cast(p,req);assert.equal(f.get(victim).score,998000);assert.equal(f.get(p).score,997000);assert.equal(f.get(p).score+f.get(victim).score+5000,2000000);f.tick(10000);await assert.rejects(f.cast(p,{...req,id:id()}),e=>e.status===409);f.tick(300000);await f.call(p);await f.call(p);assert.equal(f.get(p).score,1002000);assert.equal(f.get(p).score+f.get(victim).score,2000000);});
test('party consent is required for pet healing',async t=>{const f=fixture(t),tamer=f.player('tamer',jobRequiredXp(10)),other=f.player('beggar',jobRequiredXp(10));f.realm(tamer,'mtk');f.realm(other,'mtk');const pet=f.pet(other);f.sql.prepare('UPDATE pet_companions SET wounds=50 WHERE id=?').run(pet);
 const heal={id:id(),action:'cast',skill:'job-tamer-1',targetId:other.id};await assert.rejects(f.cast(tamer,heal),e=>e.status===409);await f.call(tamer,{id:id(),action:'invite',targetId:other.id});await f.call(other,{id:id(),action:'accept',targetId:tamer.id});await f.cast(tamer,heal);assert(f.sql.prepare('SELECT wounds FROM pet_companions WHERE id=?').get(pet).wounds<50);
});

test('all 35 skills execute their server effects and every five level boundary is enforced',async t=>{
 for(const s of JOB_SKILLS){const f=fixture(t),p=f.player(s.profession,jobRequiredXp(30)),other=f.player('beggar');f.realm(p,'mtk');f.realm(other,'mtk');f.pet(p);f.pet(other);f.sql.prepare('UPDATE player_health SET wounds=100 WHERE player_id=?').run(p.id);
 f.sql.prepare('INSERT INTO profession_links VALUES(?,?,1,?)').run(p.id,other.id,f.now()+3600000);let extra={};
 if(['pet-heal','pet-guard','guard','share','group-guard','pet-power'].includes(s.mode))extra.targetId=other.id;
 else if(s.mode==='dash')extra.x=.65;
 else if(!['evade','rest','counter','beg'].includes(s.mode))extra.targetUid=f.fish();
 const r=await f.cast(p,{id:id(),action:'cast',skill:s.id,...extra});assert.equal(r.context.skill,s.id);assert.equal(f.get(p).job_xp,jobRequiredXp(30));
 if(s.levels[0]>1){const early=f.player(s.profession,jobRequiredXp(s.levels[0])-1);f.realm(early,'mtk');await assert.rejects(f.cast(early,{id:id(),action:'cast',skill:s.id,...extra}),e=>e.status===403);}
 }
});
test('remote profession effects never move the local boat',async()=>{const {receiveProfessionEffect}=await import('../public/profession-art.mjs'),e={time:1,playerId:'me',boat:{x:.5},fish:[]};receiveProfessionEffect(e,{id:'remote',ownerId:'other',moveX:.8});assert.equal(e.boat.x,.5);receiveProfessionEffect(e,{id:'own',ownerId:'me',moveX:.65});assert.equal(e.boat.x,.65);});

test('profession card costs 500000, requires an existing job and atomically retains XP, inventory and cooldowns',async t=>{
 const {purchaseSupply}=await import('../lib/commerce-api.mjs');
 const {shopItem}=await import('../public/catalog.mjs');
 const {backpackStacks}=await import('../public/backpack-rules.mjs');
 const {InputError}=await import('./profession-fixture.mjs');
 const f=fixture(t),xp=jobRequiredXp(30),p=f.player('thunder',xp),newbie=f.player();
 const item=shopItem('profession-change-card'),purchase={id:id()};
 const buy=(player,input=purchase)=>purchaseSupply({database:f.database,player:f.get(player),input,item,publicPlayer:p=>p,InputError});
 assert.equal(item.price,500000);
 await Promise.all([buy(p),buy(p)]);
 assert.equal(f.get(p).score,500000);
 assert.equal(f.get(p).profession_change_cards,1);
 assert.equal(backpackStacks({professionChangeCards:1})[0].id,item.id);
 await assert.rejects(buy(p,{id:id(),quantity:2}),e=>e.status===409);
 await buy(newbie);
 const change={id:id(),action:'change',from:'thunder',profession:'pirate'};
 await assert.rejects(f.call(newbie,change),e=>e.status===409);
 await assert.rejects(f.call(p,{...change,profession:'thunder'}),e=>e.status===400);
 await assert.rejects(f.call(p,{...change,profession:'missing'}),e=>e.status===400);
 const equipment={outfit:'outfit-profession-thunder',hair:'hair-profession-thunder',rod:'rod-coral',face:'face-smile'};
 const inventory=Object.values(equipment),cooldowns={'job-thunder-4':f.now()+45000};
 f.sql.prepare('UPDATE players SET inventory=?,equipment=?,job_cooldowns=? WHERE id=?').run(JSON.stringify(inventory),JSON.stringify(equipment),JSON.stringify(cooldowns),p.id);
 const rival={...change,id:id(),profession:'hunter'};
 const race=await Promise.allSettled([f.call(p,change),f.call(p,rival)]);
 assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
 const winner=race[0].status==='fulfilled'?change:rival;
 const row=f.get(p);
 await f.call(p,winner);
 assert.equal(row.profession,winner.profession);
 assert.equal(f.get(p).profession_change_cards,0);
 assert.equal(row.job_xp,xp);
 assert.equal(row.fishing_xp,TRANSFER_XP);
 assert.equal(row.score,500000);
 assert.deepEqual(JSON.parse(row.job_cooldowns),cooldowns);
 assert.deepEqual(JSON.parse(row.inventory),inventory);
 assert.deepEqual(JSON.parse(row.equipment),{rod:equipment.rod,face:equipment.face});
 await assert.rejects(f.call(p,{...change,id:id(),from:row.profession,profession:'thunder'}),e=>e.status===409);
});

test('all 35 profession effects render distinct motifs in full and reduced motion',async()=>{
 const {drawProfessionSkillFx,PROFESSION_MOTIFS}=await import('../public/profession-skill-fx.mjs');
 assert.equal(new Set(Object.values(PROFESSION_MOTIFS).flat()).size,35);
 for(const skill of JOB_SKILLS)for(const reduced of [true,false]){
  let depth=0,paths=0;
  const ctx=new Proxy({save(){depth++;},restore(){depth--;},beginPath(){paths++;}},{
   get(target,key){return target[key]??((...args)=>assert(args.every(Number.isFinite)));},
  });
  drawProfessionSkillFx({ctx,w:1100,h:640,reduced},{x:.5,targets:[{x:.7,y:.65},{x:.75,y:.55}]},skill,.6);
  assert.equal(depth,0);
  assert(paths>0&&paths<130);
 }
});

test('大爺賞點吧 charges only live players on its map, including 晴日海灣, and notifies exact charges once',async t=>{
 const f=fixture(t),caster=f.player('beggar',jobRequiredXp(10));
 const zero=f.player(),low=f.player(),full=f.player(),gm=f.player(),offline=f.player(),elsewhere=f.player();
 f.realm(elsewhere,'mtk');
 f.sql.prepare('UPDATE players SET is_gm=1 WHERE id=?').run(gm.id);
 f.sql.prepare('UPDATE players SET score=35 WHERE id=?').run(low.id);
 f.sql.prepare('UPDATE room_presence SET updated_at=? WHERE player_id=?').run(f.now()-20000,offline.id);
 const rolls=[0,5000,5000];
 const recipients=[zero,low,full].sort((a,b)=>a.id.localeCompare(b.id));
 // The query plan can choose any recipient order. Endpoint draws and zero/low balances are checked independently.
 f.sql.function('random',()=>rolls.shift()??5000);
 const input={id:id(),action:'cast',skill:'job-beggar-1',targetId:elsewhere.id};
 await Promise.all([f.cast(caster,input),f.cast(caster,input)]);
 const hits=f.sql.prepare('SELECT * FROM profession_beg_hits WHERE actor_id=? AND event_id=? ORDER BY recipient').all(caster.id,input.id);
 assert.deepEqual(hits.map(h=>h.recipient),recipients.map(r=>r.id));
 assert(hits.some(h=>h.amount===0));
 assert(hits.some(h=>h.amount===5000));
 for(const h of hits){
  const before=h.recipient===low.id?35:1000000;
  assert.equal(f.get(h.recipient).score,before-h.amount);
  assert(h.amount>=0&&h.amount<=Math.min(before,5000));
  assert.equal(h.seen,0);
 }
 for(const p of [caster,offline,elsewhere])assert.equal(f.get(p).score,1000000);
 assert.equal(f.get(gm).score,1000000000);
 assert.equal(f.get(caster).job_xp,jobRequiredXp(10));
 await assert.rejects(f.cast(caster,{...input,id:id()}),e=>e.status===409);
 f.tick(60000);
 f.sql.prepare('UPDATE room_presence SET updated_at=? WHERE player_id=?').run(f.now()-20000,offline.id);
 const next={...input,id:id()};
 const before=f.get(low).score;
 await f.cast(caster,next);
 assert.equal(f.get(low).score,0);
 assert.equal(f.sql.prepare('SELECT amount FROM profession_beg_hits WHERE recipient=? AND event_id=?').get(low.id,next.id).amount,before);
});

test('challenge cards authorize a sunny duel only on acceptance; defeat loot and notices apply once',async t=>{
 const {purchaseSupply}=await import('../lib/commerce-api.mjs');
 const {shopItem}=await import('../public/catalog.mjs');
 const {InputError}=await import('./profession-fixture.mjs');
 const {playerMaxHp}=await import('../public/player-combat.mjs');
 const f=fixture(t,Date.parse('2026-11-16T09:00:00+08:00')),p=f.player(),opponent=f.player('thunder'),outsider=f.player();
 const strike={id:id(),action:'cast',skill:'pvp-strike',targetId:opponent.id};
 await assert.rejects(f.cast(p,strike),e=>e.status===409);
 const item=shopItem('challenge-letter');assert.equal(item.price,50000);
 await purchaseSupply({database:f.database,player:f.get(p),input:{id:id()},item,publicPlayer:x=>x,InputError});
 const invitation={id:id(),action:'pvp-invite',targetId:opponent.id};
 await Promise.all([f.call(p,invitation),f.call(p,invitation)]);
 assert.equal(f.get(p).challenge_letters,0);assert.equal(f.get(p).score,950000);
 await assert.rejects(f.cast(p,strike),e=>e.status===409);
 const acceptance={id:id(),action:'pvp-accept',duelId:invitation.id};
 await assert.rejects(f.call(outsider,acceptance),e=>e.status===409);
 await f.call(opponent,acceptance);
 assert.equal((await f.call(p)).duels[0].status,'active');
 const equipment={rod:'rod-coral',hair:'hair-profession-thunder'};
 f.sql.prepare('UPDATE players SET equipment=?,inventory=? WHERE id=?').run(JSON.stringify(equipment),JSON.stringify(Object.values(equipment)),opponent.id);
 f.sql.prepare('UPDATE player_health SET wounds=? WHERE player_id=?').run(playerMaxHp(f.get(opponent).fishing_xp)-1,opponent.id);
 const result=await f.cast(p,strike);assert.equal(result.context.defeated,true);
 await f.cast(p,strike);
 assert.equal(f.get(p).score,1000000);assert.equal(f.get(opponent).score,950000);
 assert.deepEqual(JSON.parse(f.get(p).inventory),['rod-coral']);
 assert.deepEqual(JSON.parse(f.get(opponent).equipment),{hair:equipment.hair});
 assert.deepEqual((await f.call(p)).duels,[]);
 assert.equal(f.sql.prepare("SELECT count(*) AS n FROM pet_battle_notices WHERE actor='pvp' AND event=?").get('result:'+strike.id).n,2);
});

test('free PvP requires two opt-ins outside 晴日海灣',async t=>{
 const f=fixture(t,Date.parse('2026-11-16T09:00:00+08:00')),p=f.player('thunder'),opponent=f.player();
 const strike={id:id(),action:'cast',skill:'job-thunder-0',targetId:opponent.id};
 f.realm(p,'mtk');f.realm(opponent,'mtk');
 await f.call(p,{id:id(),action:'pvp-toggle',enabled:true});
 await assert.rejects(f.cast(p,strike),e=>e.status===409);
 await f.call(opponent,{id:id(),action:'pvp-toggle',enabled:true});
 assert((await f.cast(p,strike)).context.damage>0);
 f.tick(9000);f.realm(p,'sunny');f.realm(opponent,'sunny');
 await assert.rejects(f.cast(p,{...strike,id:id()}),e=>e.status===409);
});

test('PvP uses Taipei weekdays and caps invitations and duels at 18:00 without off-hours charges',async t=>{
 const {pvpClosesAt}=await import('../public/pvp-hours.mjs');
 const close=Date.parse('2026-11-20T18:00:00+08:00');
 assert.equal(pvpClosesAt(Date.parse('2026-11-20T08:59:59+08:00')),0);
 assert.equal(pvpClosesAt(Date.parse('2026-11-20T09:00:00+08:00')),close);
 assert.equal(pvpClosesAt(Date.parse('2026-11-21T12:00:00+08:00')),0);
 assert.equal(pvpClosesAt(Date.parse('2026-11-22T12:00:00+08:00')),0);
 const f=fixture(t,close-60000),p=f.player('thunder'),opponent=f.player();
 f.sql.prepare('UPDATE players SET challenge_letters=2 WHERE id=?').run(p.id);
 const invitation={id:id(),action:'pvp-invite',targetId:opponent.id};
 await f.call(p,invitation);
 assert.equal((await f.call(opponent)).duels[0].expires,close);
 await f.call(opponent,{id:id(),action:'pvp-accept',duelId:invitation.id});
 assert.equal((await f.call(p)).duels[0].expires,close);
 const strike={id:id(),action:'cast',skill:'pvp-strike',targetId:opponent.id};
 await f.cast(p,strike);
 f.tick(60000);
 await f.cast(p,strike); // A replay still returns the original receipt.
 await assert.rejects(f.cast(p,{...strike,id:id()}),/目前暫停/);
 await assert.rejects(f.call(p,{...invitation,id:id()}),/目前暫停/);
 assert.equal(f.get(p).challenge_letters,1);
 f.realm(p,'mtk');f.realm(opponent,'mtk');
 await f.call(p,{id:id(),action:'pvp-toggle',enabled:true});
 await f.call(opponent,{id:id(),action:'pvp-toggle',enabled:true});
 await assert.rejects(f.cast(p,{...strike,skill:'job-thunder-0',id:id()}),/目前暫停/);
});

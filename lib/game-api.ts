import { suggestionsApi, SuggestionError } from './suggestions-api.mjs';
import {companiesApi} from './companies-api.mjs';
import {CompanyError} from './company-core.mjs';
import {playerTrading} from './player-trading.mjs';
import {petIncomeTick} from './pet-income.mjs';
import {weeklyAssetSnapshot} from './weekly-assets.mjs';
import {marketSnapshot} from './stocks-api.mjs';
import {sharedBottleCatch} from './bottle-catch.mjs';
import {petLootApi} from './pet-loot.mjs';
import {robberyApi} from './robbery-api.mjs';
import {returnNovember17Auctions} from './auction-return-20261117.mjs';
import {levelLeaderboard} from './leaderboard-api.mjs';
import {backpackApi} from './backpack-api.mjs';
import {gmSetLevel} from './gm-levels.mjs';
import {professionCombat} from './profession-combat.mjs';
import {jobCatchXp,JOB_XP_MAX,professionLabel,jobProgress} from '../public/professions.mjs';
import {professionShop} from './profession-shop.mjs';
import {professionsApi} from './professions-api.mjs';
import {stocksApi} from './stocks-api.mjs';
import {auctionsApi,settleAuctions,auctionPetName} from './auctions-api.mjs';
import {deadBranchApi} from './dead-branch.mjs';
import {settleBackgroundFishing,backgroundFishingApi,touchAutoFishing} from './background-fishing.mjs';
import {hostileState} from '../public/hostile-rules.mjs';
import {updatePlayerCombat,readPlayerHealth} from './player-combat.mjs';
import {hostileSpawn,playerMaxHp} from '../public/player-combat.mjs';
import {upgradeJourneyOwnership} from './journey-upgrade.mjs';
import {stickyApi} from './sticky-api.mjs';
import {petsApi,roomPets} from './pets-api.mjs';
import {captureApi,aquariumApi} from './capture-api.mjs';
import {accountSession} from './accounts-api.mjs';
import {catchAxe,axeApi} from './axe-api.mjs';
import {purchaseSupply,giftItems,launchNuke} from './commerce-api.mjs';
import {updateRoomWorld,fishPosition} from './room-world.mjs';
import {expireSkillBindings,readSkillBindings} from './skill-bindings.mjs';
import {skillsApi} from './skills-api.mjs';
import {arcadeApi} from './arcade-api.mjs';
import {dungeonStrikeTime} from '../public/dungeon-timing.mjs';
import {botRealm,botSeed,botPose} from '../public/offline-bots.mjs';
import { env } from 'cloudflare:workers';
import { isStormReward, chestOutcome, TRAVEL_SCENES, habitatFish, habitatKing, habitatPopulation, fishAllowedInRealm, pickHabitatFish, KING_CHANCE, KING_INTERVAL, KING_STAY, SPECIES, SWIMMERS, JUNK_TYPES, swimmerPoints, JUNK_PENALTY, TREASURE, RICK_STEAL_PENALTY, MONSTER_INDEX, catchPoints, collectionKey } from '../public/engine.mjs';
import {useTravelMap} from './map-travel.mjs';

import {shopItem,manualCatchXp,fishingLevel,XP_MAX} from '../public/catalog.mjs';

type PlayerRow = {fake_news?:number;robbery_cards?:number;pvp_enabled?:number;challenge_letters?:number;profession_change_cards?:number;red_potions?:number;pet_red_potions?:number;profession?:string;job_xp?:number;job_cooldowns?:string;pet_candy?:number;rebirth_cards?:number;id:string; session_hash:string; name:string; is_gm?:number;arcade_unlocked?:number;score:number; fishing_xp?:number;skill_ranks?:string;skill_cooldowns?:string;skill_helper?:string; total:number; fish:string; treasures:number; realm:string; created_at:number; updated_at:number;earned?:number;storm_uses?:number;inventory?:string;equipment?:string;caught?:string;dragon_mask?:number;summons?:number;pistols?:number;rename_cards?:number;maps?:number;hands?:number;sticky_hands?:number;journey_split_version?:number;bombs?:number;nukes?:number;gold_axes?:number;silver_axes?:number;offline_total?:number;ball_basic?:number;ball_great?:number;pet_sale_cards?:number;dead_branches?:number;ball_master?:number;ball_ultra?:number};
const GM_COOKIE='angus_gm',GM_SESSION_MS=12*60*60*1000;
const json = (data:unknown,status=200,extra:Record<string,string>={}) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
function db(){const binding=(env as unknown as {DB?:D1Database}).DB;if(!binding)throw new Error('Game database unavailable');return binding;}
class InputError extends Error {constructor(message:string,public status=400,public code?:string){super(message);}}
async function body(request:Request){
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw new InputError('請重新整理後再試。',415);
  if(request.headers.get('Sec-Fetch-Site')==='cross-site')throw new InputError('請從遊戲頁面操作。',403);
  if(request.headers.has('Origin')&&request.headers.get('Origin')!==new URL(request.url).origin)throw new InputError('請從遊戲頁面操作。',403);
  const raw=await request.text();if(raw.length>12000)throw new InputError('資料太長，請再試一次。',413);
  try{const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();return value;}catch{throw new InputError('資料格式不正確。');}
}
async function hash(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');}
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32))).map(b=>b.toString(16).padStart(2,'0')).join('');
function cookieValue(request:Request,key:string){return request.headers.get('Cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1);}
function gmCookie(request:Request,token:string){return `${GM_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token?GM_SESSION_MS/1000:0}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
async function gmPlayer(request:Request){
 const token=cookieValue(request,GM_COOKIE);if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 return db().prepare('SELECT p.* FROM gm_sessions s JOIN players p ON p.id=s.player_id WHERE s.session_hash=? AND s.expires>? AND p.is_gm=1').bind(await hash(token),Date.now()).first<PlayerRow>();
}
async function gmApi(request:Request){
 const input=await body(request),database=db(),now=Date.now();
 if(input.action==='logout'){
  const token=cookieValue(request,GM_COOKIE);
  if(token)await database.prepare('DELETE FROM gm_sessions WHERE session_hash=?').bind(await hash(token)).run();
  return json({ok:true},200,{'Set-Cookie':gmCookie(request,'')});
 }
 if(input.action==='login'){
  const secrets=env as unknown as {GM_ACCOUNT?:string;GM_PASSWORD?:string};
  if(!secrets.GM_ACCOUNT||!secrets.GM_PASSWORD)throw new InputError('管理登入暫未啟用。',503);
  const key=await hash('gm-login:'+secrets.GM_PASSWORD+':'+(request.headers.get('CF-Connecting-IP')||'unknown'));
  await database.batch([
   database.prepare('DELETE FROM gm_login_attempts WHERE expires<=?').bind(now),
   database.prepare('INSERT INTO gm_login_attempts(key,attempts,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=attempts+1').bind(key,now+300000)
  ]);
  const limit=await database.prepare('SELECT attempts FROM gm_login_attempts WHERE key=?').bind(key).first<{attempts:number}>();
  if((limit?.attempts||0)>10)throw new InputError('登入嘗試過多，請 5 分鐘後再試。',429);
  const supplied=await hash(JSON.stringify([input.account,input.password])),expected=await hash(JSON.stringify([secrets.GM_ACCOUNT,secrets.GM_PASSWORD]));
  let difference=0;for(let i=0;i<expected.length;i++)difference|=expected.charCodeAt(i)^supplied.charCodeAt(i);
  if(difference)throw new InputError('帳號或密碼不正確。',401);
  const token=randomToken();
  await database.batch([
   database.prepare("INSERT INTO players(id,session_hash,name,is_gm,earned,caught,created_at,updated_at) VALUES(?,?,'GM',1,0,'{}',?,?) ON CONFLICT DO NOTHING").bind(crypto.randomUUID(),await hash(randomToken()),now,now),
   database.prepare('DELETE FROM gm_sessions WHERE expires<=?').bind(now),
   database.prepare('INSERT INTO gm_sessions(session_hash,player_id,expires) SELECT ?,id,? FROM players WHERE is_gm=1').bind(await hash(token),now+GM_SESSION_MS),
   database.prepare('DELETE FROM gm_login_attempts WHERE key=?').bind(key)
  ]);
  return json({ok:true},200,{'Set-Cookie':gmCookie(request,token)});
 }
 const player=await currentPlayer(request);if(!player?.is_gm)throw new InputError('需要 GM 登入。',403);
 if(input.action==='players'){
  const search=typeof input.search==='string'?input.search.trim().slice(0,40):'',offset=Number.isInteger(input.offset)&&input.offset>=0?Math.min(input.offset,1000000):0;
  const rows=await database.prepare('SELECT id,name,score,profession,fishing_xp AS fishingXp,job_xp AS jobXp FROM players WHERE is_gm=0 AND instr(name,?)>0 ORDER BY name,id LIMIT 31 OFFSET ?').bind(search,offset).all();
  return json({entries:rows.results.slice(0,30),hasMore:rows.results.length>30});
 }
 if(input.action==='set-level')return json(await gmSetLevel({database,player,input,publicPlayer,InputError}));
 if(input.action==='gift-item')return json(await giftItems({database,player,input,publicPlayer,InputError}));
 if(input.action==='gift'||input.action==='reclaim'){
  if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||typeof input.targetId!=='string'||!Number.isSafeInteger(input.amount)||input.amount<1||input.amount>1000000000)throw new InputError('請選擇玩家並輸入 1～1,000,000,000 的整數 Token。');
  const reclaim=input.action==='reclaim',delta=reclaim?-input.amount:input.amount;
  // Keep one transaction identity across both directions. Negative ledger
  // amounts are GM reclamations; existing positive gift entries stay valid.
  const gate='EXISTS(SELECT 1 FROM gm_gifts WHERE gm_id=? AND event_id=? AND applied=0)';
  await database.batch([
   database.prepare(`INSERT INTO gm_gifts(gm_id,event_id,target_id,target_name,amount,created_at) SELECT ?,?,id,name,?,? FROM players WHERE id=? AND is_gm=0 AND ${reclaim?'score>=?':'score<=1000000000000-?'} ON CONFLICT(gm_id,event_id) DO NOTHING`).bind(player.id,input.id,delta,now,input.targetId,input.amount),
   database.prepare(`UPDATE players SET score=score+(SELECT amount FROM gm_gifts WHERE gm_id=? AND event_id=?),updated_at=? WHERE id=(SELECT target_id FROM gm_gifts WHERE gm_id=? AND event_id=?) AND is_gm=0 AND ${gate}`).bind(player.id,input.id,now,player.id,input.id,player.id,input.id),
   database.prepare('UPDATE gm_gifts SET applied=1 WHERE gm_id=? AND event_id=?').bind(player.id,input.id)
  ]);
  const adjustment=await database.prepare('SELECT target_id AS targetId,target_name AS targetName,amount FROM gm_gifts WHERE gm_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first<{targetId:string;targetName:string;amount:number}>();
  if(!adjustment)throw new InputError(reclaim?'找不到可收回的玩家，或玩家 Token 不足；請查詢最新餘額後再試。':'找不到可贈送的玩家，或對方 Token 已達上限。',409);
  if((adjustment.amount<0)!==reclaim)throw new InputError('這筆操作編號已用於另一種 Token 調整，請重新操作。',409);
  const target=await database.prepare('SELECT score FROM players WHERE id=?').bind(adjustment.targetId).first<{score:number}>();
  return json({player:publicPlayer(player),[input.action]:{...adjustment,amount:Math.abs(adjustment.amount)},balance:target?.score});
 }
 if(input.action!=='realm'||!TRAVEL_SCENES.some(scene=>scene.id===input.realm))throw new InputError('請選擇有效的地圖。');
 if(await database.prepare("SELECT 1 FROM dungeon_runs WHERE player_id=? AND (status='active' OR (status='won' AND choice=-1))").bind(player.id).first())throw new InputError('請先結束副本並領取獎勵，再切換地圖。',409);
 await database.batch([
  database.prepare('UPDATE players SET realm=?,updated_at=? WHERE id=? AND is_gm=1').bind(input.realm,now,player.id),
  database.prepare('UPDATE room_fish SET owner=NULL,client=NULL,claim=NULL,lease=0 WHERE owner=?').bind(player.id),
  database.prepare('DELETE FROM room_presence WHERE player_id=?').bind(player.id)
 ]);
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 return json({player:publicPlayer(updated!)});
}
async function currentPlayer(request:Request){
  if(cookieValue(request,GM_COOKIE)){
    const gm=await gmPlayer(request);if(!gm)throw new InputError('GM 登入已到期，請重新登入。',401,'GM_SESSION_EXPIRED');
    verifyIdentity(request,gm);return gm;
  }
  let row=await accountSession(db(),request) as PlayerRow|null;
  verifyIdentity(request,row);
  if(row&&row.score<0){await db().prepare('UPDATE players SET score=0 WHERE id=? AND score<0').bind(row.id).run();row={...row,score:0};}
  if(row&&row.earned===-1){await db().prepare('UPDATE players SET earned = MAX(score,0) WHERE id = ? AND earned = -1').bind(row.id).run();row=await db().prepare('SELECT * FROM players WHERE id = ?').bind(row.id).first<PlayerRow>();}
  if(row&&row.caught===''){
    const caught:Record<string,boolean>={};for(const [id,f] of Object.entries(JSON.parse(row.fish)) as [string,{count:number}][])if(f.count>0)caught['fish:'+id]=true;
    if(row.treasures>0)caught.treasure=true;
    await db().prepare("UPDATE players SET caught = ? WHERE id = ? AND caught = ''").bind(JSON.stringify(caught),row.id).run();row=await db().prepare('SELECT * FROM players WHERE id = ?').bind(row.id).first<PlayerRow>();
  }
  if(row)row=await upgradeJourneyOwnership(db(),row) as PlayerRow;
  return row;
}
function verifyIdentity(request:Request,row:PlayerRow|null){const expected=request.headers.get('X-Angus-Player');if(expected&&expected!==row?.id)throw new InputError('帳號已切換，正在重新載入。',409,'IDENTITY_CHANGED');}
export function publicPlayer(row:PlayerRow){return {id:row.id,name:row.name,fakeNews:row.fake_news||0,stockBottles:JSON.parse(row.caught||'{}')._bottles||0,robberyCards:row.robbery_cards||0,profession:row.profession||'',jobXp:row.job_xp||0,pvpEnabled:row.pvp_enabled===1,challengeLetters:row.challenge_letters||0,professionChangeCards:row.is_gm?1000000000:row.profession_change_cards||0,redPotions:row.is_gm?1000000000:row.red_potions||0,petRedPotions:row.is_gm?1000000000:row.pet_red_potions||0,jobCooldowns:JSON.parse(row.job_cooldowns||'{}'),isGm:row.is_gm===1,arcadeUnlocked:!!row.arcade_unlocked,score:Math.max(0,row.score),fishingXp:row.fishing_xp||0,skillRanks:JSON.parse(row.skill_ranks||'{}'),skillCooldowns:JSON.parse(row.skill_cooldowns||'{}')._seconds===5?JSON.parse(row.skill_cooldowns||'{}'):{},skillHelper:JSON.parse(row.skill_helper||'{}'),total:row.total,fish:JSON.parse(row.fish),treasures:row.treasures,realm:row.realm,earned:Math.max(0,row.earned??0),stormUses:row.storm_uses||0,inventory:JSON.parse(row.inventory||'[]'),equipment:JSON.parse(row.equipment||'{}'),caught:JSON.parse(row.caught||'{}'),dragonMask:row.dragon_mask||0,summons:row.summons||0,pistols:row.pistols||0,renameCards:row.rename_cards||0,maps:row.maps||0,hands:row.hands||0,stickyHands:row.sticky_hands||0,bombs:row.bombs||0,nukes:row.is_gm?1000000000:row.nukes||0,petCandy:row.is_gm?1000000000:row.pet_candy||0,rebirthCards:row.is_gm?1000000000:row.rebirth_cards||0,goldAxes:row.gold_axes||0,silverAxes:row.silver_axes||0,ballBasic:row.ball_basic||0,ballGreat:row.ball_great||0,ballUltra:row.ball_ultra||0,petSaleCards:row.is_gm?1000000000:row.pet_sale_cards||0,deadBranches:row.is_gm?1000000000:row.dead_branches||0,ballMaster:row.is_gm?1000000000:row.ball_master||0,offlineTotal:row.offline_total||0};}
// Lazy server settlement: one atomic UPDATE awards only unpaid whole minutes.
// The cursor stays anchored to the last heartbeat, so ranking reads never reset the 8h cap.
function offlineSettlement(now:number,playerId?:string){
  const ticks=`MIN(480,MAX(0,CAST((${Math.floor(now)}-offline_since-15000)/60000 AS INTEGER)))`;
  return db().prepare(`UPDATE players SET score=score+(${ticks}-offline_paid)*50,
    total=total+(${ticks}-offline_paid),offline_total=offline_total+(${ticks}-offline_paid)*50,
    offline_paid=${ticks} WHERE is_gm=0 AND offline_since>0 AND ${ticks}>offline_paid AND NOT EXISTS(SELECT 1 FROM auto_fishing_sessions a WHERE a.player_id=players.id AND a.enabled=1)${playerId?' AND id=?':''}`)
    .bind(...(playerId?[playerId]:[]));
}
async function offlineReturn(playerId:string){
  const now=Date.now();
  await db().batch([offlineSettlement(now,playerId),db().prepare('UPDATE players SET offline_since=?,offline_paid=0 WHERE id=?').bind(now,playerId)]);
  return (await db().prepare('SELECT * FROM players WHERE id=?').bind(playerId).first<PlayerRow>())!;
}
async function profile(request:Request){
  let existing=await currentPlayer(request);
  if(existing&&!existing.is_gm)existing=await offlineReturn(existing.id);
  if(request.method==='GET'){if(existing){await settleAuctions(db());await settleBackgroundFishing(db(),existing.id);const fresh=await db().prepare('SELECT * FROM players WHERE id=?').bind(existing.id).first<PlayerRow>();return json({player:publicPlayer(fresh!)});}return json({player:null});}
  const input=await body(request);
  const name=typeof input.name==='string'?input.name.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim().replace(/\s+/g,' '):'';
  if(!name||Array.from(name).length>12)throw new InputError('請輸入 1～12 個字的暱稱。');
  if(existing){if(name!==existing.name)throw new InputError('更改排行榜名稱需要使用改名卡。',409);return json({player:publicPlayer(existing)});}
  throw new InputError('請先註冊或登入帳號。',401);
}
async function leaderboard(request:Request){
 const database=db();await offlineSettlement(Date.now()).run();const player=await currentPlayer(request);
 return json(await levelLeaderboard(database,player));
}
async function catchResult(request:Request){
  const player=await currentPlayer(request);if(!player)throw new InputError('請先輸入暱稱，再開始釣魚。',401);
  const input=await body(request);
  if(isStormReward(input))throw new InputError('雷擊獎勵必須透過雷雲結算，不計入充能。');
  if(typeof input.id!=='string'||! /^[a-f0-9-]{36}$/.test(input.id)||!Number.isInteger(input.index))throw new InputError('漁獲資料不正確。');
  if(input.kind==='axe')return json(await catchAxe({database:db(),player,input,publicPlayer,InputError}));
  if(input.shared)return sharedCatch(player,input);
  if(input.kind==='dragonball')return catchDragon(player,input);
  if(input.kind==='treasure'&&input.version===2&&input.index===0)return openChest(player,input);
  let points:number,fishId='',weight=0,fishCount=0,treasureCount=0,realmChange:string|null=null;
  if(input.kind==='fish'||input.kind==='monster'){
    const species=SPECIES[input.index];if(input.index>MONSTER_INDEX)throw new InputError('專屬漁獲需要連線確認。');if((input.kind==='monster')!==(input.index===MONSTER_INDEX))throw new InputError('海怪資料不正確。');if(!species||!Number.isFinite(input.weight)||input.weight<species.weight[0]||input.weight>species.weight[1])throw new InputError('漁獲重量不正確。');
    weight=Math.round(input.weight*100)/100;fishId=species.id;fishCount=1;points=catchPoints({kind:input.kind,index:input.index,weight});
  }else if(input.kind==='swimmer'&&SWIMMERS[input.index]){
    if(input.form!==undefined&&!['normal','gold','blue'].includes(input.form))throw new InputError('泳客型態不正確。');
    // Previously queued catches have no form and keep the original normal-swimmer penalty.
    points=swimmerPoints({kind:'swimmer',form:input.form||'normal'});
  }
  else if(input.kind==='map'&&TRAVEL_SCENES[input.index]){points=0;realmChange=TRAVEL_SCENES[input.index].id;}
  else if(input.kind==='junk'&&JUNK_TYPES[input.index])points=-JUNK_PENALTY;
  else if(input.kind==='treasure'&&input.index===0){
    // Older saved outbox entries have no stolen field and retain their original reward.
    if(input.stolen!==undefined&&typeof input.stolen!=='boolean')throw new InputError('寶箱資料不正確。');
    const stolen=input.stolen===true;
    points=stolen?-RICK_STEAL_PENALTY:TREASURE.points;treasureCount=stolen?0:1;realmChange=stolen?'sunny':'hell';
  }
  else throw new InputError('找不到這種漁獲。');
  const xp=fishCount?manualCatchXp(SPECIES[input.index],publicPlayer(player)):0;
  const database=db(),now=Date.now(),countPath=`$."${fishId}".count`,bestPath=`$."${fishId}".best`;
  const automatic=!!await database.prepare('SELECT 1 FROM auto_fishing_sessions WHERE player_id=? AND enabled=1 AND last_seen>?').bind(player.id,now-15000).first();
  // One transaction and an event ID make retries safe: an award is applied once.
  await database.batch([
    database.prepare('INSERT INTO catch_events (player_id, event_id, points, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(player_id, event_id) DO NOTHING').bind(player.id,input.id,points,now),
    database.prepare(`UPDATE players SET fishing_xp=CASE WHEN profession='' THEN MIN(${XP_MAX},fishing_xp+?) ELSE fishing_xp END, job_xp=CASE WHEN profession<>'' THEN MIN(${JOB_XP_MAX},job_xp+${fishCount?jobCatchXp(SPECIES[input.index],automatic):0}) ELSE job_xp END, score = score + ?, earned = earned + ?, total = total + ?, treasures = treasures + ?, realm = COALESCE(?, realm),
      fish = CASE WHEN ? = 1 THEN json_set(fish, ?, COALESCE(json_extract(fish, ?), 0) + 1, ?, MAX(COALESCE(json_extract(fish, ?), 0), ?)) ELSE fish END,
      caught = json_set(caught, ?, json('true')), updated_at = ? WHERE id = ? AND EXISTS (SELECT 1 FROM catch_events WHERE player_id = ? AND event_id = ? AND applied = 0)`)
      .bind(xp,points,Math.max(0,points),fishCount,treasureCount,realmChange,fishCount,countPath,countPath,bestPath,bestPath,weight,`$."${collectionKey(input)}"`,now,player.id,player.id,input.id),
    database.prepare(`UPDATE quests SET progress=MIN(goal,progress+1) WHERE player_id=? AND state='active' AND target=? AND ?='fish' AND EXISTS(SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=0)`).bind(player.id,input.index,input.kind,player.id,input.id),
    database.prepare('UPDATE catch_events SET applied = 1 WHERE player_id = ? AND event_id = ?').bind(player.id,input.id),
  ]);
  const updated=await database.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first<PlayerRow>();
  return json({player:publicPlayer(updated!)});
}
async function openChest(player:PlayerRow,input:{id:string}){
 const database=db(),outcome=chestOutcome(Math.random()),choices=TRAVEL_SCENES.filter(s=>s.id!==player.realm);
 const destination=outcome==='map'?choices[Math.floor(Math.random()*choices.length)].id:outcome==='rick'?'sunny':null;
 const points=outcome==='coins'?5000:outcome==='rick'?-500:0,now=Date.now();
 const gate='EXISTS(SELECT 1 FROM chest_events WHERE player_id = ? AND event_id = ? AND applied = 0)';
 const value=(column:string)=>`(SELECT ${column} FROM chest_events WHERE player_id = ? AND event_id = ?)`;
 await database.batch([
  database.prepare('INSERT INTO chest_events(player_id,event_id,outcome,destination,points,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(player_id,event_id) DO NOTHING').bind(player.id,input.id,outcome,destination,points,now),
  database.prepare(`UPDATE players SET score=score+${value('points')},earned=earned+MAX(0,${value('points')}),
    hands=hands+CASE WHEN ${value('outcome')}='hand' THEN 1 ELSE 0 END,
    pistols=pistols+CASE WHEN ${value('outcome')}='pistol' THEN 1 ELSE 0 END,
    treasures=treasures+1,realm=COALESCE(${value('destination')},realm),caught=json_set(caught,'$.treasure',json('true')),updated_at=? WHERE id=? AND ${gate}`)
    .bind(player.id,input.id,player.id,input.id,player.id,input.id,player.id,input.id,player.id,input.id,now,player.id,player.id,input.id),
  database.prepare(`UPDATE players SET caught=json_set(caught,'$.map',json('true')) WHERE id=? AND ${gate} AND ${value('outcome')}='map'`).bind(player.id,player.id,input.id,player.id,input.id),
  database.prepare('UPDATE chest_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 const treasure=await database.prepare('SELECT outcome,destination,points FROM chest_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first();
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 return json({player:publicPlayer(updated!),treasure});
}
async function shoot(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request);if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||typeof input.targetId!=='string'||input.targetId===player.id)throw new InputError('請選擇另一位玩家。');
 const database=db(),now=Date.now(),gate='EXISTS(SELECT 1 FROM shots WHERE shooter_id=? AND event_id=? AND applied=0)';
 await database.batch([
  database.prepare(`INSERT INTO shots(shooter_id,event_id,target_id,target_name,shooter_name,created_at)
   SELECT id,?,?,(SELECT name FROM players WHERE id=?),CASE WHEN is_gm=1 THEN '神祕訪客' ELSE name END,? FROM players WHERE id=? AND pistols>0 AND EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=0)
   ON CONFLICT(shooter_id,event_id) DO NOTHING`).bind(input.id,input.targetId,input.targetId,now,player.id,input.targetId),
  database.prepare(`UPDATE players SET pistols=pistols-1,updated_at=? WHERE id=? AND ${gate}`).bind(now,player.id,player.id,input.id),
  database.prepare(`UPDATE players SET score=score-5000,updated_at=? WHERE id=(SELECT target_id FROM shots WHERE shooter_id=? AND event_id=?) AND ${gate}`).bind(now,player.id,input.id,player.id,input.id),
  database.prepare('UPDATE shots SET applied=1 WHERE shooter_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 const shot=await database.prepare('SELECT target_id FROM shots WHERE shooter_id=? AND event_id=?').bind(player.id,input.id).first<{target_id:string}>();
 if(!shot)throw new InputError('沒有可用手槍，或目標已不存在。',409);
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 const target=await database.prepare('SELECT equipment FROM players WHERE id=?').bind(shot.target_id).first<{equipment:string}>();
 return json({player:publicPlayer(updated!),targetId:shot.target_id,targetEquipment:JSON.parse(target?.equipment||'{}'),points:-5000});
}
async function notices(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const database=db();
 if(request.method==='POST'){
  const input=await body(request),events=input.events??[],animations=input.animations??[];
  if(!Array.isArray(events)||events.length>100||!Array.isArray(animations)||animations.length>100)throw new InputError('通知資料不正確。');
  const statements=[];
  for(const [list,field] of [[events,'seen'],[animations,'animated']] as const)for(const e of list){
   if(!e||typeof e.shooterId!=='string'||typeof e.id!=='string'||(e.type!==undefined&&!['shot','nuke','axe-gift','pet-battle','pet-auction','profession-beg','pvp','robbery','suggestion'].includes(e.type)))throw new InputError('通知資料不正確。');
   statements.push(e.type==='profession-beg'?database.prepare(`UPDATE profession_beg_hits SET ${field}=1 WHERE recipient=? AND actor_id=? AND event_id=?`).bind(player.id,e.shooterId,e.id):['pet-battle','pet-auction','pvp','robbery','suggestion'].includes(e.type)?database.prepare(`UPDATE pet_battle_notices SET ${field}=1 WHERE recipient=? AND actor=? AND event=?`).bind(player.id,e.shooterId,e.id):e.type==='axe-gift'?database.prepare(`UPDATE axe_rewards SET ${field}=1 WHERE target_id=? AND actor_id=? AND event_id=?`).bind(player.id,e.shooterId,e.id):e.type==='nuke'?database.prepare(`UPDATE nuke_hits SET ${field}=1 WHERE target_id=? AND actor_id=? AND event_id=?`).bind(player.id,e.shooterId,e.id):database.prepare(`UPDATE shots SET ${field}=1 WHERE target_id=? AND shooter_id=? AND event_id=? AND applied=1`).bind(player.id,e.shooterId,e.id));
  }
  if(statements.length)await database.batch(statements);
 }
 const list=await database.prepare(`SELECT 'shot' AS type,s.shooter_id AS shooterId,s.event_id AS id,s.shooter_name AS name,s.created_at AS createdAt,s.animated,CASE WHEN p.is_gm=1 THEN '{}' ELSE p.equipment END AS shooterEquipment,5000 AS damage FROM shots s LEFT JOIN players p ON p.id=s.shooter_id WHERE s.target_id=? AND s.seen=0 AND s.applied=1
 UNION ALL SELECT 'nuke' AS type,h.actor_id AS shooterId,h.event_id AS id,n.actor_name AS name,n.created_at AS createdAt,h.animated,n.equipment AS shooterEquipment,50000 AS damage FROM nuke_hits h JOIN nuke_events n ON n.actor_id=h.actor_id AND n.event_id=h.event_id WHERE h.target_id=? AND h.seen=0 AND n.applied=1
 UNION ALL SELECT 'axe-gift' AS type,r.actor_id AS shooterId,r.event_id AS id,e.actor_name AS name,e.resolved_at AS createdAt,r.animated,e.equipment AS shooterEquipment,-r.amount AS damage FROM axe_rewards r JOIN axe_events e ON e.actor_id=r.actor_id AND e.event_id=r.event_id WHERE r.target_id=? AND r.seen=0 AND e.applied=1
 UNION ALL SELECT CASE actor WHEN 'auction' THEN 'pet-auction' WHEN 'pvp' THEN 'pvp' WHEN 'robbery' THEN 'robbery' WHEN 'suggestion' THEN 'suggestion' ELSE 'pet-battle' END,actor,event,message,created,animated,'{}',0 FROM pet_battle_notices WHERE recipient=? AND seen=0
 UNION ALL SELECT 'profession-beg',actor_id,event_id,actor_name,created_at,animated,'{}',amount FROM profession_beg_hits WHERE recipient=? AND seen=0
 ORDER BY createdAt ASC,id ASC LIMIT 100`).bind(player.id,player.id,player.id,player.id,player.id).all();
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 return json({player:publicPlayer(updated!),notices:list.results.map((n:any)=>({...n,shooterEquipment:JSON.parse(n.shooterEquipment||'{}')}))});
}
async function catchDragon(player:PlayerRow,input:{id:string;index:number}){
  if(input.index<0||input.index>6)throw new InputError('龍珠星數不正確。');
  const database=db(),bit=1<<input.index,now=Date.now();
  const gate='EXISTS(SELECT 1 FROM catch_events WHERE player_id = ? AND event_id = ? AND applied = 0)';
  const reward='(SELECT points FROM catch_events WHERE player_id = ? AND event_id = ?)';
  await database.batch([
    database.prepare(`INSERT INTO catch_events(player_id,event_id,points,created_at) SELECT ?,?,CASE WHEN (dragon_mask | ?) = 127 THEN 100000 ELSE 0 END,? FROM players WHERE id = ? ON CONFLICT(player_id,event_id) DO NOTHING`).bind(player.id,input.id,bit,now,player.id),
    database.prepare(`UPDATE players SET score = score + ${reward}, earned = earned + ${reward}, summons = summons + CASE WHEN (dragon_mask | ?) = 127 THEN 1 ELSE 0 END,
      dragon_mask = CASE WHEN (dragon_mask | ?) = 127 THEN 0 ELSE (dragon_mask | ?) END,
      caught = json_set(caught,?,json('true')), updated_at = ? WHERE id = ? AND ${gate}`)
      .bind(player.id,input.id,player.id,input.id,bit,bit,bit,`$."dragonball:${input.index}"`,now,player.id,player.id,input.id),
    database.prepare('UPDATE catch_events SET applied = 1 WHERE player_id = ? AND event_id = ?').bind(player.id,input.id)
  ]);
  const updated=await database.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(updated!)});
}
async function shop(request:Request){
  const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
  const input=await body(request),item=shopItem(input.itemId),database=db();
  if(item?.profession)return json(await professionShop({database,player,input,item,publicPlayer,InputError}));
  if(item?.consumable){if(input.action!=='buy')throw new InputError('這是一次性道具。');return buySupply(player,input,item);}
  if(input.action==='equip'&&input.itemId==='starter'&&['hook','rod','boat','outfit','hair','face','eyewear'].includes(input.category)){
    await database.prepare('UPDATE players SET equipment = json_remove(equipment, ?) WHERE id = ?').bind('$.'+input.category,player.id).run();
  }else{
    if(!item||!['buy','equip'].includes(input.action))throw new InputError('商品不存在。');
    if(input.action==='buy')await database.prepare(`UPDATE players SET score = score - ?, inventory = json_insert(inventory,'$[#]',?), equipment = json_set(equipment,?,?), updated_at = ?
      WHERE id = ? AND score >= ? AND NOT EXISTS(SELECT 1 FROM json_each(inventory) WHERE value = ?)`)
      .bind(item.price,item.id,'$.'+item.category,item.id,Date.now(),player.id,item.price,item.id).run();
    const row=await database.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first<PlayerRow>();
    if(!JSON.parse(row!.inventory||'[]').includes(item.id))throw new InputError(input.action==='buy'?'Token不足，先多釣幾尾魚吧！':'請先購買這個造型。',409);
    if(input.action==='equip')await database.prepare('UPDATE players SET equipment = json_set(equipment,?,?) WHERE id = ?').bind('$.'+item.category,item.id,player.id).run();
  }
  const row=await database.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(row!)});
}
async function buySupply(player:PlayerRow,input:any,item:any){return json(await purchaseSupply({database:db(),player,input,item,publicPlayer,InputError}));}
async function rename(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request),name=typeof input.name==='string'?input.name.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim().replace(/\s+/g,' '):'';
 if(!name||Array.from(name).length>12||typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id))throw new InputError('請輸入 1～12 個字的新暱稱。');
 const database=db(),now=Date.now(),gate='EXISTS(SELECT 1 FROM rename_events WHERE player_id=? AND event_id=? AND applied=0)';
 await database.batch([
  database.prepare('INSERT INTO rename_events(player_id,event_id,name,created_at) SELECT id,?,?,? FROM players WHERE id=? AND rename_cards>0 AND name<>? ON CONFLICT(player_id,event_id) DO NOTHING').bind(input.id,name,now,player.id,name),
  database.prepare(`UPDATE players SET name=(SELECT name FROM rename_events WHERE player_id=? AND event_id=?),rename_cards=rename_cards-1,updated_at=? WHERE id=? AND ${gate}`).bind(player.id,input.id,now,player.id,player.id,input.id),
  database.prepare('UPDATE rename_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 const event=await database.prepare('SELECT name FROM rename_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first();
 if(!event)throw new InputError(name===player.name?'新名稱與目前相同，不消耗改名卡。':'沒有改名卡，請先到商城購買。',409);
 const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(row!)});
}
async function broadcasts(){
 await returnNovember17Auctions(db());
 const rows=await db().prepare(`SELECT 'shot' AS type,s.shooter_id AS shooterId,s.event_id AS id,s.shooter_name AS shooter,COALESCE(NULLIF(s.target_name,''),p.name) AS target,NULL AS star,s.created_at AS createdAt FROM shots s JOIN players p ON p.id=s.target_id WHERE s.applied=1 AND p.is_gm=0 AND EXISTS(SELECT 1 FROM players a WHERE a.id=s.shooter_id AND a.is_gm=0)
 UNION ALL SELECT 'steal' AS type,thief_id AS shooterId,event_id AS id,thief_name AS shooter,target_name AS target,star,created_at AS createdAt FROM thefts WHERE applied=1 AND EXISTS(SELECT 1 FROM players a WHERE a.id=thief_id AND a.is_gm=0) AND EXISTS(SELECT 1 FROM players b WHERE b.id=target_id AND b.is_gm=0)
 UNION ALL SELECT 'nuke' AS type,CASE WHEN p.is_gm=1 THEN NULL ELSE n.actor_id END AS shooterId,n.event_id AS id,n.actor_name AS shooter,'全體玩家' AS target,NULL AS star,n.created_at AS createdAt FROM nuke_events n JOIN players p ON p.id=n.actor_id WHERE n.applied=1
 UNION ALL SELECT 'stock-event' AS type,NULL AS shooterId,json_extract(e.value,'$.id') AS id,json_extract(e.value,'$.text') AS shooter,'' AS target,NULL AS star,json_extract(e.value,'$.createdAt') AS createdAt FROM stock_market m,json_each(m.data,'$.events') e WHERE m.id='bay'
 UNION ALL SELECT 'auction' AS type,NULL AS shooterId,a.id,'匿名者' AS shooter,a.owner_name AS target,a.snapshot AS star,a.created_at AS createdAt FROM pet_auctions a WHERE a.status='active' AND a.ends_at>?
 ORDER BY createdAt DESC,id DESC LIMIT 20`).bind(Date.now()).all<any>();return json({events:rows.results.map((r:any)=>r.type==='auction'?{...r,petName:auctionPetName(r.star),star:undefined}:r)});
}
// Unlock only NPCs recorded in a successful, unapplied thunder event. Reading
// the event ledger keeps retries and changed request payloads from adding cards.
function stormNpcCollection(database:D1Database,playerId:string,eventId:string){
  return database.prepare(`UPDATE players SET caught=json_patch(caught,(
    SELECT json_group_object(
      CASE json_extract(j.value,'$.kind')
        WHEN 'swimmer' THEN 'swimmer:' || json_extract(j.value,'$.index') || ':' || json_extract(j.value,'$.form')
        ELSE 'visitor:' || json_extract(j.value,'$.index') END,json('true'))
    FROM storm_events s,json_each(s.results) j
    WHERE s.player_id=? AND s.event_id=? AND s.applied=0 AND s.failed=0
      AND json_extract(j.value,'$.kind') IN ('swimmer','visitor')
  )) WHERE id=? AND EXISTS(SELECT 1 FROM storm_events WHERE player_id=? AND event_id=? AND applied=0 AND failed=0)`)
    .bind(playerId,eventId,playerId,playerId,eventId);
}
async function storm(request:Request){
  const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
  const input=await body(request),database=db();
  const dungeon=await database.prepare("SELECT id,step FROM dungeon_runs WHERE player_id=? AND status='active' AND expires>?").bind(player.id,Date.now()).first<any>();
  if(dungeon)return dungeonApi(new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify({id:input.id,action:'storm',runId:dungeon.id,step:dungeon.step})}));
  if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||!Array.isArray(input.targets)||input.targets.length>19)throw new InputError('雷雲資料不正確。');
  const counts:Record<string,number>={},seen=new Set(),results:any[]=[];
  for(const t of input.targets){
    if(!t||!Number.isInteger(t.index))throw new InputError('雷擊目標不正確。');
    counts[t.kind]=(counts[t.kind]||0)+1;
    if(t.kind==='fish'||t.kind==='monster'){
      const species=SPECIES[t.index];
      if(!species||(t.kind==='monster')!==(t.index===MONSTER_INDEX)||!Number.isFinite(t.weight)||t.weight<species.weight[0]||t.weight>species.weight[1])throw new InputError('雷擊生物不正確。');
    }else if(t.kind==='swimmer'){
      if(!SWIMMERS[t.index]||!['normal','gold','blue','ultra'].includes(t.form))throw new InputError('雷擊泳客不正確。');
    }else if(t.kind==='visitor'){
      if(![0,1].includes(t.index))throw new InputError('雷擊來客不正確。');
    }else throw new InputError('這個物件不能被雷擊。');
    if(t.kind==='swimmer'||t.kind==='visitor'){const key=t.kind+t.index;if(seen.has(key))throw new InputError('重複目標。');seen.add(key);}
    results.push({kind:t.kind,uid:t.uid,index:t.index,weight:t.weight,form:t.form,x:Number.isFinite(t.x)?Math.max(0,Math.min(1,t.x)):.5,y:Number.isFinite(t.y)?Math.max(0,Math.min(1,t.y)):.7,points:catchPoints(t),lightning:true});
  }
  if((counts.fish||0)>14||(counts.swimmer||0)>2||(counts.visitor||0)>2||(counts.monster||0)>1||((counts.monster||0)&&results.length>1))throw new InputError('雷擊目標數量不正確。');
  if(input.shared)return sharedStorm(player,input,results);
  const failed=Math.random()<.30,points=failed?-5000:results.reduce((sum,t)=>sum+t.points,0),fish=failed?[]:results.filter(t=>t.kind==='fish'||t.kind==='monster'),now=Date.now();
  const gate='EXISTS(SELECT 1 FROM storm_events WHERE player_id = ? AND event_id = ? AND applied = 0)';
  const statements=[
    database.prepare(`INSERT INTO storm_events(player_id,event_id,points,results,failed,created_at) SELECT ?,?,?,?,?,? FROM players WHERE id = ? AND earned >= (storm_uses + 1) * 1000 ON CONFLICT(player_id,event_id) DO NOTHING`).bind(player.id,input.id,points,JSON.stringify(failed?[]:results),failed?1:0,now,player.id),
    database.prepare(`UPDATE players SET score = score + ?, total = total + ?, storm_uses = storm_uses + 1, updated_at = ? WHERE id = ? AND ${gate}`).bind(points,fish.length,now,player.id,player.id,input.id)
  ];
  for(const t of fish){const id=SPECIES[t.index].id,a='$.'+id+'.count',b='$.'+id+'.best';statements.push(database.prepare(`UPDATE players SET fish = json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id = ? AND ${gate}`).bind(a,a,b,b,t.weight,player.id,player.id,input.id));}
  statements.push(stormNpcCollection(database,player.id,input.id));
  statements.push(database.prepare('UPDATE storm_events SET applied = 1 WHERE player_id = ? AND event_id = ?').bind(player.id,input.id));
  await database.batch(statements);
  const event=await database.prepare('SELECT points,results,failed FROM storm_events WHERE player_id = ? AND event_id = ?').bind(player.id,input.id).first<{points:number;results:string;failed:number}>();
  if(!event)throw new InputError('雷雲尚未充能完成。',409);
  const row=await database.prepare('SELECT * FROM players WHERE id = ?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(row!),points:event.points,failed:!!event.failed,results:JSON.parse(event.results)});
}
export async function gameApi(request:Request,route:'suggestions'|'companies'|'trading'|'income'|'wealth'|'robbery'|'stocks'|'backpack'|'professions'|'auctions'|'branch'|'auto'|'sticky'|'pets'|'capture'|'aquarium'|'axe'|'player'|'leaderboard'|'catches'|'shop'|'storm'|'shoot'|'notices'|'rename'|'broadcasts'|'room'|'quests'|'dragon-collections'|'steal'|'bomb'|'dungeon'|'arcade'|'gm'|'skills'|'nuke'){
  try{
    if (route === 'suggestions' && ['GET', 'POST'].includes(request.method)) {
      const player = await currentPlayer(request);
      if (!player) throw new InputError('請先登入。', 401);
      return json(await suggestionsApi({
        database: db(), player, query: new URL(request.url).searchParams,
        input: request.method === 'POST' ? await body(request) : null
      }));
    }
    if(route==='robbery'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await robberyApi({database:db(),player,input:request.method==='POST'?await body(request):null,query:new URL(request.url).searchParams,publicPlayer,InputError}));}
    if(route==='companies'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await companiesApi({database:db(),player,input:request.method==='POST'?await body(request):null,query:new URL(request.url).searchParams,publicPlayer}));}
    if(route==='stocks'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await stocksApi({database:db(),player,input:request.method==='POST'?await body(request):null,query:new URL(request.url).searchParams,publicPlayer,InputError}));}
    if(route==='backpack'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await backpackApi({database:db(),player,input:request.method==='POST'?await body(request):null,publicPlayer,InputError}));}
    if(route==='professions'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await professionsApi({database:db(),player,input:request.method==='POST'?await body(request):null,publicPlayer,InputError}));}
    if(route==='auctions'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await auctionsApi({database:db(),player,input:request.method==='POST'?await body(request):null,query:new URL(request.url).searchParams,publicPlayer,InputError}));}
    if(route==='branch'&&request.method==='POST'){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await deadBranchApi({database:db(),player,input:await body(request),publicPlayer,InputError}));}
    if(route==='sticky'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);const url=new URL(request.url);return json(await stickyApi({database:db(),player,publicPlayer,InputError,input:request.method==='POST'?await body(request):null,search:url.searchParams.get('search')||'',offset:Number(url.searchParams.get('offset')||0)}));}
    if(route==='auto'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await backgroundFishingApi({database:db(),player,publicPlayer,InputError,input:request.method==='POST'?await body(request):null}));}
    if(route==='pet-loot'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await petLootApi({database:db(),player,input:request.method==='POST'?await body(request):null,publicPlayer,InputError}));}
    if(route==='pets'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await petsApi({database:db(),player,publicPlayer,InputError,input:request.method==='POST'?await body(request):null}));}
    if(route==='aquarium'&&request.method==='GET'){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await aquariumApi({database:db(),player}));}
    if(route==='capture'&&request.method==='POST'){const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);return json(await captureApi({database:db(),player,input:await body(request),publicPlayer,InputError}));}
    if(route==='skills'&&request.method==='POST'){const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);const input=await body(request);return json(await ((input.skill==='pvp-strike'||String(input.skill||'').startsWith('job-'))?professionCombat({database:db(),player,publicPlayer,InputError,input}):skillsApi({database:db(),player,publicPlayer,InputError,input,position:roomPosition})));}
    if(route==='arcade'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);return json(await arcadeApi({database:db(),player,publicPlayer,InputError,input:request.method==='POST'?await body(request):null}));}
    if(route==='axe'&&['GET','POST'].includes(request.method)){const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);return json(await axeApi({database:db(),player,input:request.method==='POST'?await body(request):null,publicPlayer,InputError}));}
    if(['trading','income','wealth'].includes(route)){
     const player=await currentPlayer(request);if(!player)throw new InputError('請先登入。',401);
     if(route==='trading')return json(await playerTrading({database:db(),player,input:request.method==='POST'?await body(request):null,publicPlayer,InputError}));
     if(route==='wealth')return json(await weeklyAssetSnapshot(db(),await marketSnapshot(db())));
     if(request.method!=='POST')throw new InputError('請使用遊戲心跳。',405);
     const income=await petIncomeTick(db(),player.id);return json({income,player:publicPlayer((await db().prepare('SELECT * FROM players WHERE id=?').bind(player.id).first())!)});
    }
    if(route==='nuke'&&request.method==='POST'){const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);return json(await launchNuke({database:db(),player,input:await body(request),publicPlayer,InputError}));}
    if(route==='gm'&&request.method==='POST')return await gmApi(request);
    if(route==='dungeon'&&['GET','POST'].includes(request.method))return await dungeonApi(request);
    if(route==='dragon-collections'&&request.method==='GET')return await dragonCollections(request);
    if(route==='bomb'&&request.method==='POST')return await bombApi(request);
    if(route==='steal'&&request.method==='POST')return await stealDragon(request);
    if(route==='quests'&&request.method==='POST')return await questApi(request);
    if(route==='room'&&request.method==='POST')return await room(request);
    if(route==='broadcasts'&&request.method==='GET')return await broadcasts();
    if(route==='rename'&&request.method==='POST')return await rename(request);
    if(route==='shoot'&&request.method==='POST')return await shoot(request);
    if(route==='notices'&&['GET','POST'].includes(request.method))return await notices(request);
    if(route==='player'&&['GET','POST'].includes(request.method))return await profile(request);
    if(route==='leaderboard'&&request.method==='GET')return await leaderboard(request);
    if(route==='shop'&&request.method==='POST')return await shop(request);
    if(route==='storm'&&request.method==='POST')return await storm(request);
    if(route==='catches'&&request.method==='POST')return await catchResult(request);
    return json({error:'不支援這個操作。'},405);
  }catch(error){if(error instanceof CompanyError || error instanceof SuggestionError)return json({error:error.message},error.status);if(String(error).includes('COMPANY_PET_ASSIGNED'))return json({error:'寵物正在公司任職，請先解除派任。'},409);if(error instanceof InputError)return json({error:error.message,...(error.code?{code:error.code}:{})},error.status,error.code==='GM_SESSION_EXPIRED'?{'Set-Cookie':gmCookie(request,'')}:{});console.error('Fishing storage request failed',error);return json({error:'暫時無法連線，請稍後重試。'},503);}
}

// Shared ordinary fish: leases and awards are changed in D1 transactions.
const roomPosition=fishPosition;
async function room(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request),database=db(),now=Date.now(),realm=player.realm;
 if(typeof input.client!=='string'||!/^[a-f0-9-]{36}$/.test(input.client))throw new InputError('連線識別不正確。');
 if(input.action==='leave'){
 await database.batch([database.prepare('UPDATE skill_bindings SET until=? WHERE (caster_id=? OR target_id=?) AND until>? AND EXISTS(SELECT 1 FROM room_presence WHERE player_id=? AND client=?)').bind(now,player.id,player.id,now,player.id,input.client),database.prepare('DELETE FROM room_presence WHERE player_id=? AND client=?').bind(player.id,input.client),database.prepare('UPDATE room_fish SET owner=NULL,claim=NULL,lease=0 WHERE owner=? AND client=?').bind(player.id,input.client)]);return json({ok:true});}
 const num=(v:any,min:number,max:number)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));
 if(input.autoFishing===true)await settleBackgroundFishing(database,player.id,now);
 const control=await database.prepare("SELECT data FROM profession_buffs WHERE player_id=? AND kind='slow' AND expires>?").bind(player.id,now).first<any>();
 if(control){const x=JSON.parse(control.data).x;input.x=Math.max(x-.03,Math.min(x+.03,num(input.x,.06,.94)));}
 const state=['idle','casting','sinking','bite','fight','landing','result','escape'].includes(input.state)?input.state:'idle';
 await database.batch([
 offlineSettlement(now,player.id),
 touchAutoFishing(database,player.id,input.client,input.autoFishing===true,now),
 database.prepare('UPDATE players SET offline_since=?,offline_paid=0 WHERE id=?').bind(now,player.id),
 database.prepare(`INSERT INTO room_presence SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM players WHERE id=? AND realm=?) ON CONFLICT(player_id) DO UPDATE SET client=excluded.client,realm=excluded.realm,x=excluded.x,hook_x=excluded.hook_x,hook_y=excluded.hook_y,state=excluded.state,updated_at=excluded.updated_at`).bind(player.id,input.client,realm,String(num(input.x,.06,.94)),String(num(input.hookX,0,1)),String(num(input.hookY,.3,.96)),state,now,player.id,realm),
 database.prepare('UPDATE room_fish SET owner=NULL,claim=NULL,lease=0 WHERE owner=? AND (client<>? OR realm<>?)').bind(player.id,input.client,realm),
 database.prepare('UPDATE room_fish SET lease=? WHERE owner=? AND client=? AND realm=? AND claim=? AND lease>? AND gone=0').bind(now+15000,player.id,input.client,realm,input.claim||'',now)
 ]);
 if(input.action==='release')await database.prepare('UPDATE room_fish SET owner=NULL,claim=NULL,lease=0 WHERE owner=? AND client=? AND claim=?').bind(player.id,input.client,input.release||'').run();
 await expireSkillBindings(database,realm,player.id,now).run();
 // Repair transient legacy room populations without touching player collections or balances.
 const allowed=SPECIES.flatMap((_,i)=>fishAllowedInRealm(i,realm)?[i]:[]),population=habitatPopulation(realm);
 await database.prepare(`DELETE FROM room_fish WHERE realm=? AND slot<15 AND (json_extract(data,'$.index') NOT IN (${allowed.map(()=>'?').join(',')}) OR (slot>=? AND slot<>14))`).bind(realm,...allowed,population).run();
 await database.prepare("UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE realm=? AND slot=14 AND gone=0 AND json_extract(data,'$.expires')<=? AND lease<=?").bind(now,realm,now,now).run();
 await database.prepare("UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE realm=? AND gone=0 AND lease<=? AND json_extract(data,'$.hostile')=1 AND COALESCE(json_extract(data,'$.summoned'),0)=0 AND json_extract(data,'$.expires')<=?").bind(now,realm,now,now).run();
 const old=await database.prepare('SELECT * FROM room_fish WHERE realm=?').bind(realm).all<any>();
 const makeFish=(index:number,king=false)=>{
  const species=SPECIES[index],range=species.speed||[.019,.045];
  return {kind:'fish',uid:crypto.randomUUID(),index,weight:Math.round((species.weight[0]+Math.random()*(species.weight[1]-species.weight[0]))*100)/100,born:now,start:Math.random()*2,depth:species.depth[0]+Math.random()*(species.depth[1]-species.depth[0]),speed:range[0]+Math.random()*(range[1]-range[0]),phase:Math.random()*6.28,...(king?{expires:now+KING_STAY*1000}:{})};
 };

 const seed=[];
 for(let slot=0;slot<population;slot++){
  const row=old.results.find((r:any)=>r.slot===slot);if(row&&(!row.gone||row.gone>now))continue;
  const pool=habitatFish(realm),hostile=hostileSpawn(realm,Math.random(),Math.random()),index=hostile>=0?hostile:!row&&slot<Math.min(3,pool.length)?pool[slot]:pickHabitatFish(realm),f={...makeFish(index),...(hostile>=0?{...hostileState({hostile:true,index}),expires:now+90000}:{})};
  if(!f.hostile&&Math.random()<.01){Object.assign(f,{kind:'bottle',speed:.005,weight:1});}
  seed.push(database.prepare(`INSERT INTO room_fish(realm,slot,uid,data) VALUES(?,?,?,?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,owner=NULL,client=NULL,claim=NULL,lease=0,gone=0 WHERE room_fish.gone>0 AND room_fish.gone<=?`).bind(realm,slot,f.uid,JSON.stringify(f),now));
 }
 if(seed.length)await database.batch(seed);
 if(habitatKing(realm)>=0){
  await database.prepare('INSERT INTO habitat_cycles(realm,next_king_at) VALUES(?,?) ON CONFLICT(realm) DO NOTHING').bind(realm,now+KING_INTERVAL*1000).run();
  const cycle=await database.prepare('SELECT next_king_at FROM habitat_cycles WHERE realm=?').bind(realm).first<any>();
  if(cycle.next_king_at<=now){
   const statements=[];
   if(Math.random()<KING_CHANCE){
    const f=makeFish(habitatKing(realm),true);
    // The shared clock is consumed in this transaction: multiple viewers get one roll.
    statements.push(database.prepare(`INSERT INTO room_fish(realm,slot,uid,data) SELECT ?,14,?,? WHERE EXISTS(SELECT 1 FROM habitat_cycles WHERE realm=? AND next_king_at=?) ON CONFLICT(realm,slot) DO UPDATE SET uid=excluded.uid,data=excluded.data,owner=NULL,client=NULL,claim=NULL,lease=0,gone=0 WHERE room_fish.gone>0`).bind(realm,f.uid,JSON.stringify(f),realm,cycle.next_king_at));
   }
   statements.push(database.prepare('UPDATE habitat_cycles SET next_king_at=? WHERE realm=? AND next_king_at=?').bind(now+KING_INTERVAL*1000,realm,cycle.next_king_at));
   await database.batch(statements);
  }
 }
 await updateRoomWorld(database,realm,now);
 await updatePlayerCombat(database,realm,now,player.id);
 const combatPlayer=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 if(combatPlayer&&combatPlayer.realm!==realm){if(input.action)throw new InputError('已離開原本釣場，請重新拋竿。',409);const health=await readPlayerHealth(database,player.id,combatPlayer.fishing_xp);return json({now,realm:combatPlayer.realm,relocated:true,relocationReason:now-health.defeatedAt<15000?'defeated':'sticky',player:publicPlayer(combatPlayer),health,fish:[],world:[],players:[],bots:[],effects:[],impacts:[],pets:[]});}
 if(input.action==='ram')return ramBoat(player,input,realm,now);
 if(input.action==='claim'){
 const row=await database.prepare('SELECT * FROM room_fish WHERE realm=? AND uid=? AND gone=0').bind(realm,input.uid||'').first<any>();
 if(!row)throw new InputError('這尾魚已經被帶走了。',409);
 const entity=JSON.parse(row.data);if(entity.hostile)throw new InputError('狂暴生物不能直接釣走，請點選後使用人物技能。',409);if(!['fish','swimmer','axe','bottle'].includes(entity.kind)||entity.form==='ultra')throw new InputError('這個角色無法被魚鉤抓住。',409);
 const position=roomPosition(entity,now);
 if(state!=='sinking'||Math.hypot(position.x-num(input.hookX,0,1),position.y-num(input.hookY,0,1))>.12)throw new InputError('魚已經游遠了。',409);
 const claim=crypto.randomUUID();
 await database.prepare('UPDATE room_fish SET owner=?,client=?,claim=?,lease=? WHERE uid=? AND gone=0 AND (owner IS NULL OR lease<=?) AND NOT EXISTS(SELECT 1 FROM room_fish WHERE owner=? AND lease>? AND gone=0) AND EXISTS(SELECT 1 FROM players WHERE id=? AND realm=?)').bind(player.id,input.client,claim,now+15000,row.uid,now,player.id,now,player.id,realm).run();
 const won=await database.prepare('SELECT claim FROM room_fish WHERE uid=?').bind(row.uid).first<any>();if(won?.claim!==claim)throw new InputError('慢了一步！這尾魚被別人先勾住了。',409);
 return json({claim,uid:row.uid,realm});
 }
 if(input.action==='clear'&&Array.isArray(input.uids)&&input.uids.length<=14){const ids=input.uids.filter((v:any)=>typeof v==='string');if(ids.length)await database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,claim=NULL,lease=0 WHERE realm=? AND gone=0 AND COALESCE(json_extract(data,'$.hostile'),0)=0 AND json_extract(data,'$.kind')<>'released-pet' AND uid IN (${ids.map(()=>'?').join(',')})`).bind(now+7000,realm,...ids).run();}
 const fish=await database.prepare(`SELECT f.data,CASE WHEN p.is_gm=1 AND f.owner<>? THEN 'occupied' ELSE f.owner END AS owner,f.client,f.claim,f.lease FROM room_fish f LEFT JOIN players p ON p.id=f.owner WHERE f.realm=? AND f.gone=0`).bind(player.id,realm).all<any>();
 const online=await database.prepare('SELECT p.id,p.name,p.profession,p.job_xp,p.equipment,p.fishing_xp,h.wounds,r.realm,r.x,r.hook_x,r.hook_y,r.state FROM room_presence r JOIN players p ON p.id=r.player_id LEFT JOIN player_health h ON h.player_id=p.id WHERE p.is_gm=0 AND p.realm=r.realm AND r.updated_at>? ORDER BY p.name LIMIT 100').bind(now-15000).all<any>();
 const offline=await database.prepare('SELECT p.id,p.name,p.profession,p.job_xp,p.equipment FROM players p WHERE p.is_gm=0 AND NOT EXISTS(SELECT 1 FROM room_presence r WHERE r.player_id=p.id AND r.updated_at>?) ORDER BY p.created_at,p.id').bind(now-15000).all<any>();
 const residents=offline.results.filter((p:any)=>botRealm(p.id)===realm),start=residents.length?Math.floor(now/60000)%residents.length:0;
 const bots=Array.from({length:Math.min(1,residents.length)},(_,i)=>{const p=residents[(start+i)%residents.length],seed=botSeed(p.id);return {id:'bot:'+p.id,playerId:p.id,name:professionLabel(p),equipment:JSON.parse(p.equipment||'{}'),realm,isBot:true,seed,...botPose(seed,now)};});
 const worldEffects=await database.prepare('SELECT id,realm,actor_id AS actorId,actor_name AS actorName,kind,data,created_at AS time FROM room_effects WHERE realm=? AND applied=1 AND created_at>? ORDER BY created_at LIMIT 64').bind(realm,now-12000).all<any>();
 const skillEffects=await database.prepare("SELECT e.id,e.player_id AS actorId,p.name AS actorName,e.skill,e.context,e.results,e.points,e.created_at AS time FROM skill_events e JOIN players p ON p.id=e.player_id WHERE p.is_gm=0 AND e.applied=1 AND e.action='cast' AND e.skill<>'helper' AND COALESCE(json_extract(e.context,'$.hostile'),0)=0 AND e.created_at>? AND json_extract(e.context,'$.realm')=? ORDER BY e.created_at LIMIT 40").bind(now-8000,realm).all<any>();
 const effects=[...worldEffects.results.map((e:any)=>({...e,data:JSON.parse(e.data)})),...skillEffects.results.map((e:any)=>({id:e.actorId+':'+e.id,actorId:e.actorId,actorName:e.actorName,kind:'skill',time:e.time,data:{...JSON.parse(e.context),skill:e.skill,points:e.points,targets:JSON.parse(e.results)}}))];
 const skillBindings=await readSkillBindings(database,realm,player.id,now);
 // Keep a selected bot visible while minute-based background residents rotate.
 const boundBot=skillBindings.find((b:any)=>b.isBot&&residents.some((p:any)=>'bot:'+p.id===b.targetId));
 if(boundBot){const p=residents.find((p:any)=>'bot:'+p.id===boundBot.targetId),seed=botSeed(p.id);bots.splice(0,bots.length,{id:'bot:'+p.id,playerId:p.id,name:professionLabel(p),equipment:JSON.parse(p.equipment||'{}'),realm,isBot:true,seed,...botPose(seed,now)});}
 const impacts=await database.prepare('SELECT id,attacker,target,direction,target_x AS x,name,created_at AS time FROM rams WHERE realm=? AND created_at>? ORDER BY created_at').bind(realm,now-15000).all<any>();
 for(const bot of bots){const hit=impacts.results.filter((h:any)=>h.target===bot.id).at(-1);if(hit)Object.assign(bot,{hit});}
 const latest=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 if(latest&&latest.realm!==realm)return json({now,realm:latest.realm,relocated:true,player:publicPlayer(latest),health:await readPlayerHealth(database,player.id,latest.fishing_xp),fish:[],world:[],players:[],bots:[],effects:[],impacts:[],pets:[]});
 return json({now,realm,health:await readPlayerHealth(database,player.id,latest?.fishing_xp),playerRealm:latest?.realm,pets:await roomPets(database,realm,player.id,now),bots,skillBindings,effects,impacts:impacts.results,fish:fish.results.filter((r:any)=>JSON.parse(r.data).kind==='fish').map((r:any)=>({...hostileState(JSON.parse(r.data)),owner:r.lease>now?r.owner:null,claim:r.owner===player.id&&r.client===input.client&&r.lease>now?r.claim:null})),world:fish.results.filter((r:any)=>JSON.parse(r.data).kind!=='fish').map((r:any)=>({...hostileState(JSON.parse(r.data)),owner:r.lease>now?r.owner:null,claim:r.owner===player.id&&r.client===input.client&&r.lease>now?r.claim:null})),players:online.results.map((p:any)=>({id:p.id,name:professionLabel(p),hp:Math.max(0,playerMaxHp(p.fishing_xp)-(p.wounds||0)),maxHp:playerMaxHp(p.fishing_xp),equipment:JSON.parse(p.equipment||'{}'),realm:p.realm,x:Number(p.x),hookX:Number(p.hook_x),hookY:Number(p.hook_y),state:p.state}))});
}
async function sharedCatch(player:PlayerRow,input:any){
 const database=db(),now=Date.now(),shared=input.shared;
 if(typeof shared.uid!=='string'||typeof shared.claim!=='string'||typeof shared.client!=='string')throw new InputError('漁獲連線資料不正確。');
 const prior=await database.prepare('SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=1').bind(player.id,input.id).first();
 if(prior){const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(row!)});}
 const row=await database.prepare('SELECT * FROM room_fish WHERE uid=? AND realm=?').bind(shared.uid,player.realm).first<any>();
 if(!row)throw new InputError('這尾魚已經離開了。',409);
 const fish=JSON.parse(row.data);if(fish.kind==='bottle')return json(await sharedBottleCatch(database,player,input,now,publicPlayer,InputError));if(fish.hostile)throw new InputError('狂暴生物只能透過戰鬥擊敗。',409);if(fish.kind==='swimmer')return sharedSwimmerCatch(database,player,input,row,now);if(!fishAllowedInRealm(fish.index,player.realm))throw new InputError('這尾魚不屬於目前釣場。',409);
 const points=catchPoints(fish),species=SPECIES[fish.index],count='$."'+species.id+'".count',best='$."'+species.id+'".best';
 const xp=manualCatchXp(species,publicPlayer(player));
 const automatic=!!await database.prepare('SELECT 1 FROM auto_fishing_sessions WHERE player_id=? AND enabled=1 AND last_seen>?').bind(player.id,now-15000).first();
 const gate='EXISTS(SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=0)';
 await database.batch([
 database.prepare('INSERT INTO catch_events(player_id,event_id,points,created_at) SELECT ?,?,?,? FROM room_fish WHERE uid=? AND owner=? AND client=? AND claim=? AND lease>? AND gone=0 ON CONFLICT(player_id,event_id) DO NOTHING').bind(player.id,input.id,points,now,shared.uid,player.id,shared.client,shared.claim,now),
 database.prepare(`UPDATE players SET fishing_xp=CASE WHEN profession='' THEN MIN(${XP_MAX},fishing_xp+?) ELSE fishing_xp END,job_xp=CASE WHEN profession<>'' THEN MIN(${JOB_XP_MAX},job_xp+${jobCatchXp(species,automatic)}) ELSE job_xp END,score=score+?,earned=earned+?,total=total+1,fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)),caught=json_set(caught,?,json('true')),updated_at=? WHERE id=? AND ${gate}`).bind(xp,points,Math.max(0,points),count,count,best,best,fish.weight,'$."fish:'+species.id+'"',now,player.id,player.id,input.id),
 database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,claim=NULL,lease=0 WHERE uid=? AND ${gate}`).bind(now+6000,shared.uid,player.id,input.id),
 database.prepare(`UPDATE quests SET progress=MIN(goal,progress+1) WHERE player_id=? AND state='active' AND target=? AND ${gate}`).bind(player.id,fish.index,player.id,input.id),
 database.prepare('UPDATE catch_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 const event=await database.prepare('SELECT 1 FROM catch_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first();if(!event)throw new InputError('魚已脫鉤或被別人帶走，這次不計 Token。',409);
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(updated!)});
}

async function sharedSwimmerCatch(database:any,player:PlayerRow,input:any,row:any,now:number){
 const f=JSON.parse(row.data),shared=input.shared;
 if(f.form==='ultra')throw new InputError('自在極意功閃開了魚鉤。',409);
 const points=catchPoints(f),gate='EXISTS(SELECT 1 FROM catch_events WHERE player_id=? AND event_id=? AND applied=0)';
 await database.batch([
  database.prepare('INSERT INTO catch_events(player_id,event_id,points,created_at) SELECT ?,?,?,? FROM room_fish WHERE uid=? AND owner=? AND client=? AND claim=? AND lease>? AND gone=0 ON CONFLICT DO NOTHING').bind(player.id,input.id,points,now,shared.uid,player.id,shared.client,shared.claim,now),
  database.prepare(`UPDATE players SET score=score+?,earned=earned+?,caught=json_set(caught,?,json('true')),updated_at=? WHERE id=? AND ${gate}`).bind(points,Math.max(0,points),'$."'+collectionKey(f)+'"',now,player.id,player.id,input.id),
  database.prepare(`UPDATE room_fish SET gone=?,owner=NULL,client=NULL,claim=NULL,lease=0 WHERE uid=? AND ${gate}`).bind(now+10000,shared.uid,player.id,input.id),
  database.prepare('UPDATE catch_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 if(!await database.prepare('SELECT 1 FROM catch_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first())throw new InputError('人物已脫鉤或被其他玩家帶走。',409);
 return json({player:publicPlayer(await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first())});
}
async function sharedStorm(player:PlayerRow,input:any,validated:any[]){
 const database=db(),now=Date.now(),failed=Math.random()<.30,others=failed?[]:validated.filter(t=>t.kind!=='fish'&&!(typeof t.uid==='string'&&['swimmer','visitor'].includes(t.kind)));
 const points=failed?-5000:others.reduce((n,t)=>n+t.points,0),gate='EXISTS(SELECT 1 FROM storm_events WHERE player_id=? AND event_id=? AND applied=0 AND failed=0)';
 const statements=[database.prepare(`INSERT INTO storm_events(player_id,event_id,points,results,failed,created_at) SELECT ?,?,?,?,?,? FROM players WHERE id=? AND earned >= (storm_uses+1)*1000 ON CONFLICT(player_id,event_id) DO NOTHING`).bind(player.id,input.id,points,JSON.stringify(others),failed?1:0,now,player.id)];
 const uids=[...new Set(input.targets.filter((t:any)=>['fish','swimmer','visitor'].includes(t.kind)&&typeof t.uid==='string').map((t:any)=>t.uid))];
 // Fetch all candidates in one round trip; the conditional batch below still
 // arbitrates contested fish and makes retries apply exactly once.
 const candidates=uids.length?(await database.prepare(`SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND uid IN (${uids.map(()=>'?').join(',')})`).bind(player.realm,...uids).all<any>()).results:[];
 for(const row of candidates){
  const uid=row.uid,f=JSON.parse(row.data);if(f.hostile)continue;if(!['fish','swimmer','visitor'].includes(f.kind))continue;const reward=catchPoints(f),result={...f,...roomPosition(f,now),points:reward,lightning:true};
  statements.push(database.prepare(`UPDATE room_fish SET gone=?,owner=?,client='storm',claim=?,lease=0 WHERE uid=? AND realm=? AND gone=0 AND ${gate}`).bind(now+10000,player.id,input.id,uid,player.realm,player.id,input.id));
  const owned="EXISTS(SELECT 1 FROM room_fish WHERE uid=? AND owner=? AND client='storm' AND claim=?)";
  statements.push(database.prepare(`UPDATE storm_events SET points=points+?,results=json_insert(results,'$[#]',json(?)) WHERE player_id=? AND event_id=? AND applied=0 AND failed=0 AND ${owned}`).bind(reward,JSON.stringify(result),player.id,input.id,uid,player.id,input.id));
  if(f.kind==='fish'){const fid=SPECIES[f.index].id,a='$.\"'+fid+'\".count',b='$.\"'+fid+'\".best';
  statements.push(database.prepare(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id=? AND ${gate} AND ${owned}`).bind(a,a,b,b,f.weight,player.id,player.id,input.id,uid,player.id,input.id));
  }
 }
 // Individual encounters (monster, swimmers, visitors) keep their existing rules.
 for(const f of others.filter(t=>t.kind==='monster')){const fid=SPECIES[f.index].id,a='$."'+fid+'".count',b='$."'+fid+'".best';statements.push(database.prepare(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id=? AND ${gate}`).bind(a,a,b,b,f.weight,player.id,player.id,input.id));}
 statements.push(database.prepare(`UPDATE players SET score=score+(SELECT points FROM storm_events WHERE player_id=? AND event_id=?),total=total+(SELECT COUNT(*) FROM storm_events s,json_each(s.results) j WHERE s.player_id=? AND s.event_id=? AND json_extract(j.value,'$.kind') IN ('fish','monster')),storm_uses=storm_uses+1,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM storm_events WHERE player_id=? AND event_id=? AND applied=0)`).bind(player.id,input.id,player.id,input.id,now,player.id,player.id,input.id));
 statements.push(stormNpcCollection(database,player.id,input.id));
 statements.push(database.prepare(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,?,json_object('targets',json(results),'points',points,'failed',failed,'x',COALESCE((SELECT CAST(x AS REAL) FROM room_presence WHERE player_id=?),.5)),?,1 FROM storm_events WHERE player_id=? AND event_id=? AND applied=0 AND NOT EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=1) ON CONFLICT DO NOTHING`).bind(player.id+':'+input.id,player.realm,player.id,player.name,'storm',player.id,now,player.id,input.id,player.id));
 statements.push(database.prepare('UPDATE storm_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id));
 await database.batch(statements);
 const event=await database.prepare('SELECT points,results,failed FROM storm_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first<any>();if(!event)throw new InputError('雷雲尚未充能完成。',409);
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(updated!),points:event.points,failed:!!event.failed,results:JSON.parse(event.results)});
}

async function questApi(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request),database=db();
 if(input.action!=='status'&&(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)))throw new InputError('任務資料不正確。');
 if(input.action==='accept'){
  const choices=habitatFish(player.realm),target=choices[Math.floor(Math.random()*choices.length)],goal=3,reward=player.realm==='sunny'?(target>=13?1200:600):Math.round(SPECIES[target].points*1.5/100)*100,roll=Math.random(),bonus=roll<.02?'pistol':roll<.07?'map':roll<.17?'bomb':'none';
  await database.prepare(`INSERT INTO quests(player_id,id,target,goal,reward,bonus) VALUES(?,?,?,?,?,?) ON CONFLICT(player_id) DO UPDATE SET id=excluded.id,target=excluded.target,goal=excluded.goal,reward=excluded.reward,bonus=excluded.bonus,progress=0,state='active' WHERE quests.state='claimed' AND quests.id<>excluded.id`).bind(player.id,input.id,target,goal,reward,bonus).run();
 }else if(input.action==='claim'){
  const gate="EXISTS(SELECT 1 FROM quests WHERE player_id=? AND id=? AND state='active' AND progress>=goal)";
  await database.batch([
   database.prepare(`UPDATE players SET score=score+(SELECT reward FROM quests WHERE player_id=?),bombs=bombs+CASE WHEN (SELECT bonus FROM quests WHERE player_id=?)='bomb' THEN 1 ELSE 0 END,pistols=pistols+CASE WHEN (SELECT bonus FROM quests WHERE player_id=?)='pistol' THEN 1 ELSE 0 END,maps=maps+CASE WHEN (SELECT bonus FROM quests WHERE player_id=?)='map' THEN 1 ELSE 0 END WHERE id=? AND ${gate}`).bind(player.id,player.id,player.id,player.id,player.id,player.id,input.id),
   database.prepare("UPDATE quests SET state='claimed' WHERE player_id=? AND id=? AND state='active' AND progress>=goal").bind(player.id,input.id)
  ]);
  const q=await database.prepare('SELECT state FROM quests WHERE player_id=? AND id=?').bind(player.id,input.id).first<any>();if(q?.state!=='claimed')throw new InputError('指定魚種還沒釣齊喔！',409);
 }else if(input.action==='use-map'){
  await useTravelMap({database,player,input,InputError});
 }else if(input.action!=='status')throw new InputError('找不到這個任務操作。');
 const q=await database.prepare('SELECT * FROM quests WHERE player_id=?').bind(player.id).first<any>();
 const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 return json({player:publicPlayer(row!),quest:q?{id:q.id,target:q.target,goal:q.goal,progress:q.progress,reward:q.reward,state:q.state,bonus:q.state==='claimed'?q.bonus:undefined}:null});
}

async function dragonCollections(request:Request){
 const me=await currentPlayer(request);if(!me)throw new InputError('請先加入海灣。',401);
 const params=new URL(request.url).searchParams,search=(params.get('search')||'').slice(0,40),offset=Math.max(0,Math.min(100000,Number(params.get('offset'))||0));
 const rows=await db().prepare("SELECT id,name,dragon_mask AS dragonMask FROM players WHERE is_gm=0 AND instr(name,?)>0 ORDER BY name,id LIMIT 31 OFFSET ?").bind(search,Math.floor(offset)).all();
 return json({entries:rows.results.slice(0,30),hasMore:rows.results.length>30,me:{id:me.id,dragonMask:me.dragon_mask||0,hands:me.hands||0,isGm:me.is_gm===1}});
}
async function stealDragon(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request);if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||typeof input.targetId!=='string'||input.targetId===player.id)throw new InputError('請選擇其他玩家。');
 const database=db(),now=Date.now(),gate='EXISTS(SELECT 1 FROM thefts WHERE thief_id=? AND event_id=? AND applied=0)';
 // The database picks from currently available missing stars inside the same transaction.
 await database.batch([
 database.prepare(`INSERT INTO thefts(thief_id,event_id,target_id,thief_name,target_name,star,summoned,created_at)
 SELECT a.id,?,b.id,CASE WHEN a.is_gm=1 THEN '神祕訪客' ELSE a.name END,b.name,CAST(j.value AS INTEGER),CASE WHEN (a.dragon_mask | (1 << CAST(j.value AS INTEGER)))=127 THEN 1 ELSE 0 END,?
 FROM players a,players b,json_each('[0,1,2,3,4,5,6]') j
 WHERE a.id=? AND b.id=? AND b.is_gm=0 AND a.hands>0 AND (b.dragon_mask & (1 << CAST(j.value AS INTEGER)))<>0 AND (a.dragon_mask & (1 << CAST(j.value AS INTEGER)))=0
 ORDER BY random() LIMIT 1
 ON CONFLICT(thief_id,event_id) DO NOTHING`).bind(input.id,now,player.id,input.targetId),
 database.prepare(`UPDATE players SET dragon_mask=dragon_mask & ~(1 << (SELECT star FROM thefts WHERE thief_id=? AND event_id=?)),updated_at=? WHERE id=(SELECT target_id FROM thefts WHERE thief_id=? AND event_id=?) AND ${gate}`).bind(player.id,input.id,now,player.id,input.id,player.id,input.id),
 database.prepare(`UPDATE players SET hands=hands-1,dragon_mask=CASE WHEN (SELECT summoned FROM thefts WHERE thief_id=? AND event_id=?)=1 THEN 0 ELSE dragon_mask | (1 << (SELECT star FROM thefts WHERE thief_id=? AND event_id=?)) END,
 score=score+100000*(SELECT summoned FROM thefts WHERE thief_id=? AND event_id=?),earned=earned+100000*(SELECT summoned FROM thefts WHERE thief_id=? AND event_id=?),summons=summons+(SELECT summoned FROM thefts WHERE thief_id=? AND event_id=?),updated_at=? WHERE id=? AND ${gate}`).bind(player.id,input.id,player.id,input.id,player.id,input.id,player.id,input.id,player.id,input.id,now,player.id,player.id,input.id),
 database.prepare('UPDATE thefts SET applied=1 WHERE thief_id=? AND event_id=?').bind(player.id,input.id)
 ]);
 const theft=await database.prepare('SELECT target_id AS targetId,target_name AS targetName,star,summoned FROM thefts WHERE thief_id=? AND event_id=?').bind(player.id,input.id).first<any>();
 if(!theft)throw new InputError('沒有第三隻手，或對方沒有你尚未持有的龍珠；道具未消耗。',409);
 if(theft.targetId!==input.targetId)throw new InputError('請重試原本的摸取對象。',409);
 const row=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(row!),theft});
}

async function bombApi(request:Request){
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const input=await body(request);if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||!Array.isArray(input.targets)||input.targets.length>32)throw new InputError('炸彈目標資料不正確。');
 const limits:Record<string,number>={fish:14,monster:1,swimmer:2,visitor:2,junk:6,treasure:1,map:1,dragonball:1},counts:Record<string,number>={},seen=new Set(),results=[];
 for(const t of input.targets){
  if(!t||!Number.isInteger(t.index)||!limits[t.kind])throw new InputError('炸彈目標不正確。');
  counts[t.kind]=(counts[t.kind]||0)+1;if(counts[t.kind]>limits[t.kind])throw new InputError('炸彈目標太多。');
  const key=t.kind+':'+(t.kind==='fish'?t.uid:t.index);if(seen.has(key))throw new InputError('重複的爆炸目標。');seen.add(key);
  let points=0,outcome;
  if(t.kind==='fish'||t.kind==='monster'){const species=SPECIES[t.index];if(!species||(t.kind==='monster')!==(t.index===MONSTER_INDEX)||!Number.isFinite(t.weight)||t.weight<species.weight[0]||t.weight>species.weight[1])throw new InputError('生物資料不正確。');points=catchPoints(t);}
  else if(t.kind==='swimmer'){if(!SWIMMERS[t.index]||!['normal','gold','blue','ultra'].includes(t.form))throw new InputError('人物資料不正確。');points=catchPoints(t);}
  else if(t.kind==='visitor'){if(![0,1].includes(t.index))throw new InputError('人物資料不正確。');points=300;}
  else if(t.kind==='junk'){if(!JUNK_TYPES[t.index])throw new InputError('物品資料不正確。');points=-JUNK_PENALTY;}
  else if(t.kind==='map'){if(t.index!==0)throw new InputError('地圖資料不正確。');}
  else if(t.kind==='dragonball'){if(t.index<0||t.index>6)throw new InputError('龍珠資料不正確。');}
  else if(t.kind==='treasure'){if(t.index!==0)throw new InputError('寶箱資料不正確。');outcome=chestOutcome(Math.random());points=outcome==='coins'?5000:outcome==='rick'?-500:0;}
  results.push({kind:t.kind,uid:t.uid,index:t.index,weight:t.weight,form:t.form,x:Number.isFinite(t.x)?Math.max(0,Math.min(1,t.x)):.5,y:Number.isFinite(t.y)?Math.max(0,Math.min(1,t.y)):.7,points,...(outcome?{outcome}:{})});
 }
 return settleBomb(player,input,results);
}
async function settleBomb(player:PlayerRow,input:any,validated:any[]){
 const database=db(),now=Date.now(),failed=false,others=failed?[]:validated.filter(t=>t.kind!=='fish'&&!(typeof t.uid==='string'&&['swimmer','visitor'].includes(t.kind)));
 const points=failed?-5000:others.reduce((n,t)=>n+t.points,0),gate='EXISTS(SELECT 1 FROM bomb_events WHERE player_id=? AND event_id=? AND applied=0 AND failed=0)';
 const statements=[database.prepare(`INSERT INTO bomb_events(player_id,event_id,points,results,failed,created_at) SELECT ?,?,?,?,?,? FROM players WHERE id=? AND bombs>0 ON CONFLICT(player_id,event_id) DO NOTHING`).bind(player.id,input.id,points,JSON.stringify(others),failed?1:0,now,player.id)];
 const uids=[...new Set(input.targets.filter((t:any)=>['fish','swimmer','visitor'].includes(t.kind)&&typeof t.uid==='string').map((t:any)=>t.uid))];
 const candidates=uids.length?(await database.prepare(`SELECT uid,data FROM room_fish WHERE realm=? AND gone=0 AND uid IN (${uids.map(()=>'?').join(',')})`).bind(player.realm,...uids).all<any>()).results:[];
 for(const row of candidates){
  const uid=row.uid,f=JSON.parse(row.data);if(f.hostile)continue;if(!['fish','swimmer','visitor'].includes(f.kind))continue;const reward=catchPoints(f),result={...f,...roomPosition(f,now),points:reward,lightning:true};
  statements.push(database.prepare(`UPDATE room_fish SET gone=?,owner=?,client='bomb',claim=?,lease=0 WHERE uid=? AND realm=? AND gone=0 AND ${gate}`).bind(now+10000,player.id,input.id,uid,player.realm,player.id,input.id));
  const owned="EXISTS(SELECT 1 FROM room_fish WHERE uid=? AND owner=? AND client='bomb' AND claim=?)";
  statements.push(database.prepare(`UPDATE bomb_events SET points=points+?,results=json_insert(results,'$[#]',json(?)) WHERE player_id=? AND event_id=? AND applied=0 AND failed=0 AND ${owned}`).bind(reward,JSON.stringify(result),player.id,input.id,uid,player.id,input.id));
  if(f.kind==='fish'){const fid=SPECIES[f.index].id,a='$.\"'+fid+'\".count',b='$.\"'+fid+'\".best';
  statements.push(database.prepare(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id=? AND ${gate} AND ${owned}`).bind(a,a,b,b,f.weight,player.id,player.id,input.id,uid,player.id,input.id));
  }
 }
 // Individual encounters (monster, swimmers, visitors) keep their existing rules.
 for(const f of others.filter(t=>t.kind==='monster')){const fid=SPECIES[f.index].id,a='$."'+fid+'".count',b='$."'+fid+'".best';statements.push(database.prepare(`UPDATE players SET fish=json_set(fish,?,COALESCE(json_extract(fish,?),0)+1,?,MAX(COALESCE(json_extract(fish,?),0),?)) WHERE id=? AND ${gate}`).bind(a,a,b,b,f.weight,player.id,player.id,input.id));}
 // Store item rewards in the same event transaction; retries never re-open chests.
 for(const item of others){
  if(item.kind==='dragonball'){
   const bit=1<<item.index;
   statements.push(database.prepare(`UPDATE bomb_events SET points=points+CASE WHEN ((SELECT dragon_mask FROM players WHERE id=?) | ?)=127 THEN 100000 ELSE 0 END WHERE player_id=? AND event_id=? AND applied=0`).bind(player.id,bit,player.id,input.id));
   statements.push(database.prepare(`UPDATE players SET summons=summons+CASE WHEN (dragon_mask | ?)=127 THEN 1 ELSE 0 END,dragon_mask=CASE WHEN (dragon_mask | ?)=127 THEN 0 ELSE dragon_mask | ? END WHERE id=? AND ${gate}`).bind(bit,bit,bit,player.id,player.id,input.id));
  }
  if(item.kind==='map'||item.kind==='treasure'){
   const map=item.kind==='map'||item.outcome==='map'?1:0,pistol=item.outcome==='pistol'?1:0,hand=item.outcome==='hand'?1:0;
   statements.push(database.prepare(`UPDATE players SET maps=maps+?,pistols=pistols+?,hands=hands+?,treasures=treasures+?,realm=CASE WHEN ?='rick' THEN 'sunny' ELSE realm END WHERE id=? AND ${gate}`).bind(map,pistol,hand,item.kind==='treasure'?1:0,item.outcome||'',player.id,player.id,input.id));
  }
 }
 statements.push(database.prepare(`UPDATE players SET score=score+(SELECT points FROM bomb_events WHERE player_id=? AND event_id=?),total=total+(SELECT COUNT(*) FROM bomb_events s,json_each(s.results) j WHERE s.player_id=? AND s.event_id=? AND json_extract(j.value,'$.kind') IN ('fish','monster')),bombs=bombs-1,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM bomb_events WHERE player_id=? AND event_id=? AND applied=0)`).bind(player.id,input.id,player.id,input.id,now,player.id,player.id,input.id));
 statements.push(database.prepare(`INSERT INTO room_effects(id,realm,actor_id,actor_name,kind,data,created_at,applied) SELECT ?,?,?,?,?,json_object('targets',json(results),'points',points,'failed',failed,'x',COALESCE((SELECT CAST(x AS REAL) FROM room_presence WHERE player_id=?),.5)),?,1 FROM bomb_events WHERE player_id=? AND event_id=? AND applied=0 AND NOT EXISTS(SELECT 1 FROM players WHERE id=? AND is_gm=1) ON CONFLICT DO NOTHING`).bind(player.id+':'+input.id,player.realm,player.id,player.name,'bomb',player.id,now,player.id,input.id,player.id));
 statements.push(database.prepare('UPDATE bomb_events SET applied=1 WHERE player_id=? AND event_id=?').bind(player.id,input.id));
 await database.batch(statements);
 const event=await database.prepare('SELECT points,results,failed FROM bomb_events WHERE player_id=? AND event_id=?').bind(player.id,input.id).first<any>();if(!event)throw new InputError('沒有可用的深水炸彈。',409);
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();return json({player:publicPlayer(updated!),points:event.points,failed:!!event.failed,results:JSON.parse(event.results)});
}

async function ramBoat(player:PlayerRow,input:any,realm:string,now:number){
 if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id)||typeof input.targetId!=='string'||input.targetId===player.id||!Number.isFinite(input.velocity)||Math.abs(input.velocity)<.025||Math.abs(input.velocity)>.3)throw new InputError('請開船靠近對方再撞。',409);
 const database=db(),bot=input.targetId.startsWith('bot:'),targetId=bot?input.targetId.slice(4):input.targetId;
 const target=await database.prepare('SELECT id,name FROM players WHERE id=? AND is_gm=0').bind(targetId).first<any>();if(!target)throw new InputError('對方已經離開。',409);
 const presence=await database.prepare('SELECT * FROM room_presence WHERE player_id=? AND updated_at>?').bind(targetId,now-15000).first<any>();
 let x:number;if(bot){if(presence||botRealm(targetId)!==realm)throw new InputError('分身已經離開。',409);x=botPose(botSeed(targetId),now).x;}
 else {if(!presence||presence.realm!==realm)throw new InputError('對方不在這張地圖。',409);x=Number(presence.x);}
 const own=await database.prepare('SELECT x FROM room_presence WHERE player_id=? AND client=?').bind(player.id,input.client).first<any>();
 if(!own||Math.abs(Number(own.x)-x)>.11)throw new InputError('距離太遠，開近一點！',409);
 const direction=input.velocity>0?1:-1,pushed=Math.max(.09,Math.min(.91,x+direction*.18));
 await database.batch([
 database.prepare(`INSERT INTO rams(id,attacker,target,realm,direction,target_x,name,created_at) SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM rams WHERE attacker=? AND created_at>?) AND NOT EXISTS(SELECT 1 FROM rams WHERE target=? AND created_at>?) ON CONFLICT(id) DO NOTHING`).bind(input.id,player.id,input.targetId,realm,direction,String(pushed),player.is_gm?'神祕浪潮':player.name,now,player.id,now-6000,input.targetId,now-2000),
 database.prepare('UPDATE room_fish SET owner=NULL,claim=NULL,lease=0 WHERE owner IN (?,?) AND EXISTS(SELECT 1 FROM rams WHERE id=? AND created_at=?)').bind(player.id,bot?'':targetId,input.id,now)
 ]);
 const hit=await database.prepare('SELECT id,attacker,target,direction,target_x AS x,name,created_at AS time FROM rams WHERE id=? AND attacker=?').bind(input.id,player.id).first<any>();if(!hit)throw new InputError('撞船冷卻中，稍後再撞。',409);
 return json({hit});
}

// Dungeon money and combat progress are server-owned; request IDs make retries safe.
async function dungeonApi(request:Request){
 const receivedAt=Date.now();
 const player=await currentPlayer(request);if(!player)throw new InputError('請先加入海灣。',401);
 const database=db(),now=Date.now();
 await database.prepare("UPDATE dungeon_runs SET status='lost' WHERE player_id=? AND status='active' AND expires<=?").bind(player.id,now).run();
 let run:any=null,outcome='';
 if(request.method==='GET'){
  run=await database.prepare('SELECT * FROM dungeon_runs WHERE player_id=? ORDER BY started DESC LIMIT 1').bind(player.id).first();
 }else{
  const input=await body(request);
  if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/.test(input.id))throw new InputError('挑戰資料不正確。');
  if(input.action==='enter'){
   if(!Number.isInteger(input.boss)||input.boss<0||input.boss>4)throw new InputError('請選擇海怪。');
   await database.batch([
    database.prepare(`INSERT INTO dungeon_runs(player_id,id,boss,started,beat,expires) SELECT id,?,?,?,?,? FROM players WHERE id=? AND score>=100000 AND NOT EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id=? AND (status='active' OR (status='won' AND choice=-1))) ON CONFLICT(player_id,id) DO NOTHING`).bind(input.id,input.boss,now,now+5000,now+95000,player.id,player.id),
    database.prepare('UPDATE players SET score=score-100000 WHERE id=? AND EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id=? AND id=? AND paid=0)').bind(player.id,player.id,input.id),
    database.prepare('UPDATE dungeon_runs SET paid=1 WHERE player_id=? AND id=?').bind(player.id,input.id)
   ]);
   run=await database.prepare('SELECT * FROM dungeon_runs WHERE player_id=? AND id=?').bind(player.id,input.id).first();
   if(!run){run=await database.prepare("SELECT * FROM dungeon_runs WHERE player_id=? AND (status='active' OR (status='won' AND choice=-1)) ORDER BY started DESC LIMIT 1").bind(player.id).first();if(!run)throw new InputError('需要 100,000 Token 才能進入副本。',409);}
  }else if(input.action==='claim'){
   if(typeof input.runId!=='string'||!Number.isInteger(input.star)||input.star<0||input.star>6)throw new InputError('請選擇一至七星龍珠。');
   const bit=1<<input.star,gate="EXISTS(SELECT 1 FROM dungeon_runs WHERE player_id=? AND id=? AND status='won' AND choice=-1)";
   await database.batch([
    database.prepare(`UPDATE players SET score=score+CASE WHEN (dragon_mask | ?)=127 THEN 100000 ELSE 0 END,summons=summons+CASE WHEN (dragon_mask | ?)=127 THEN 1 ELSE 0 END,dragon_mask=CASE WHEN (dragon_mask | ?)=127 THEN 0 ELSE dragon_mask | ? END WHERE id=? AND ${gate}`).bind(bit,bit,bit,bit,player.id,player.id,input.runId),
    database.prepare("UPDATE dungeon_runs SET choice=? WHERE player_id=? AND id=? AND status='won' AND choice=-1").bind(input.star,player.id,input.runId)
   ]);
   run=await database.prepare('SELECT * FROM dungeon_runs WHERE player_id=? AND id=?').bind(player.id,input.runId).first<any>();
   if(!run||run.status!=='won')throw new InputError('捕獲成功後才能領取龍珠。',409);outcome='claimed';
  }else{
   if(!['strike','storm','leave'].includes(input.action)||typeof input.runId!=='string'||!Number.isInteger(input.step))throw new InputError('挑戰操作不正確。');
   run=await database.prepare('SELECT * FROM dungeon_runs WHERE player_id=? AND id=?').bind(player.id,input.runId).first<any>();
   if(!run)throw new InputError('找不到這次挑戰。',404);
   const prior=await database.prepare('SELECT outcome,run_id FROM dungeon_actions WHERE player_id=? AND id=?').bind(player.id,input.id).first<any>();
   if(prior){if(prior.run_id!==run.id)throw new InputError('操作不符。',409);outcome=prior.outcome;}
   else if(run.status==='active'){
    if(input.step!==run.step)throw new InputError('戰況已更新，請同步後重試。',409);
    if(input.action!=='leave'&&now<run.beat)throw new InputError('請等待海怪露出破綻。',409);
    if(input.action==='storm'&&(player.earned||0)<((player.storm_uses||0)+1)*1000)throw new InputError('雷雲尚未充能完成。',409);
    const timing=input.action==='strike'?dungeonStrikeTime(run,input,now):null;
    if(input.action==='strike'&&!timing)throw new InputError('操作時間已過期或尚未就緒，請同步戰況後再試一次。',409);
    const hit=timing?.hit===true;
    outcome=input.action==='leave'?'leave':input.action==='storm'?'shock':hit?(run.progress===7?(Math.random()<.20?'win':'escaped'):'hit'):'miss';
    const gate="EXISTS(SELECT 1 FROM dungeon_actions WHERE player_id=? AND id=? AND applied=0)";
    await database.batch([
     database.prepare(`INSERT INTO dungeon_actions(player_id,id,run_id,outcome) SELECT player_id,?,?,? FROM dungeon_runs WHERE player_id=? AND id=? AND status='active' AND step=? AND expires>? AND (?!='shock' OR EXISTS(SELECT 1 FROM players WHERE id=? AND earned>=(storm_uses+1)*1000)) ON CONFLICT(player_id,id) DO NOTHING`).bind(input.id,run.id,outcome,player.id,run.id,input.step,now,outcome,player.id),
     database.prepare(`UPDATE dungeon_runs SET progress=progress+?,hull=hull-?,step=step+1,beat=?,status=CASE WHEN ?='win' THEN 'won' WHEN ? IN ('leave','escaped') OR hull-?<=0 THEN 'lost' ELSE 'active' END WHERE player_id=? AND id=? AND ${gate}`).bind(hit?1:0,['miss','shock'].includes(outcome)?1:0,now+1100,outcome,outcome,['miss','shock'].includes(outcome)?1:0,player.id,run.id,player.id,input.id),
     database.prepare(`UPDATE players SET score=score+?,storm_uses=storm_uses+?,caught=CASE WHEN ?='win' THEN json_set(caught,?,json('true')) ELSE caught END WHERE id=? AND ${gate}`).bind(outcome==='win'?200000:outcome==='shock'?-5000:0,outcome==='shock'?1:0,outcome,'$."boss:'+run.boss+'"',player.id,player.id,input.id),
     database.prepare('UPDATE dungeon_actions SET applied=1 WHERE player_id=? AND id=?').bind(player.id,input.id)
    ]);
    const action=await database.prepare('SELECT outcome FROM dungeon_actions WHERE player_id=? AND id=?').bind(player.id,input.id).first<any>();if(!action)throw new InputError('戰況已更新，請同步後重試。',409);outcome=action.outcome;
   }
   run=await database.prepare('SELECT * FROM dungeon_runs WHERE player_id=? AND id=?').bind(player.id,run.id).first();
  }
 }
 const updated=await database.prepare('SELECT * FROM players WHERE id=?').bind(player.id).first<PlayerRow>();
 return json({player:publicPlayer(updated!),run,outcome,now:Date.now(),receivedAt});
}

import { sqliteTable, text, integer, index, primaryKey, uniqueIndex } from 'drizzle-orm/sqlite-core';
import {sql} from 'drizzle-orm';

export const players = sqliteTable('players', {
  robberyCards:integer('robbery_cards').notNull().default(0),
  id: text('id').primaryKey(),
  profession: text('profession').notNull().default(''),
  pvpEnabled:integer('pvp_enabled').notNull().default(0),
  challengeLetters:integer('challenge_letters').notNull().default(0),
  professionChangeCards:integer('profession_change_cards').notNull().default(0),
  jobXp:integer('job_xp').notNull().default(0),
  redPotions:integer('red_potions').notNull().default(0),
  petRedPotions:integer('pet_red_potions').notNull().default(0),
  jobCooldowns:text('job_cooldowns').notNull().default('{}'),
  sessionHash: text('session_hash').notNull(),
  name: text('name').notNull(),
  isGm: integer('is_gm').notNull().default(0),
  offlineSince: integer('offline_since').notNull().default(0),
  offlinePaid: integer('offline_paid').notNull().default(0),
  offlineTotal: integer('offline_total').notNull().default(0),
  arcadeUnlocked: integer('arcade_unlocked').notNull().default(0),
  fishingXp: integer('fishing_xp').notNull().default(0),
  skillRanks: text('skill_ranks').notNull().default('{}'),
  skillCooldowns: text('skill_cooldowns').notNull().default('{}'),
  skillHelper: text('skill_helper').notNull().default('{}'),
  score: integer('score').notNull().default(0),
  total: integer('total').notNull().default(0),
  fish: text('fish').notNull().default('{}'),
  treasures: integer('treasures').notNull().default(0),
  realm: text('realm').notNull().default('sunny'),
  earned: integer('earned').notNull().default(-1),
  stormUses: integer('storm_uses').notNull().default(0),
  inventory: text('inventory').notNull().default('[]'),
  equipment: text('equipment').notNull().default('{}'),
  fakeNews: integer('fake_news').notNull().default(0),
  caught: text('caught').notNull().default(''),
  dragonMask: integer('dragon_mask').notNull().default(0),
  summons: integer('summons').notNull().default(0),
  pistols: integer('pistols').notNull().default(0),
  bombs: integer('bombs').notNull().default(0),
  nukes: integer('nukes').notNull().default(0),
  ballBasic: integer('ball_basic').notNull().default(0),
  ballGreat: integer('ball_great').notNull().default(0),
  ballUltra: integer('ball_ultra').notNull().default(0),
  petSaleCards: integer('pet_sale_cards').notNull().default(0),
  deadBranches: integer('dead_branches').notNull().default(0),
  ballMaster: integer('ball_master').notNull().default(0),
  petCandy: integer('pet_candy').notNull().default(0),
  rebirthCards: integer('rebirth_cards').notNull().default(0),
  goldAxes: integer('gold_axes').notNull().default(0),
  silverAxes: integer('silver_axes').notNull().default(0),
  hands: integer('hands').notNull().default(0),
  stickyHands: integer('sticky_hands').notNull().default(0),
  journeySplitVersion:integer('journey_split_version').notNull().default(0),
  maps: integer('maps').notNull().default(0),
  renameCards: integer('rename_cards').notNull().default(0),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
}, table => [
  uniqueIndex('idx_players_session_hash').on(table.sessionHash),
  uniqueIndex('idx_one_gm').on(table.isGm).where(sql`${table.isGm} = 1`),
  index('idx_players_score_created').on(table.score, table.createdAt, table.id),
  index('idx_players_xp_created').on(table.fishingXp, table.createdAt, table.id),
  index('idx_players_lifetime_xp').on(sql`(fishing_xp+job_xp) DESC`,table.createdAt,table.id),
]);

export const accounts=sqliteTable('accounts',{
 id:text('id').primaryKey(),username:text('username').notNull(),passwordHash:text('password_hash').notNull(),
 recoveryQuestion:text('recovery_question'),recoveryAnswerHash:text('recovery_answer_hash'),authVersion:integer('auth_version').notNull().default(0),
 playerId:text('player_id').notNull().references(()=>players.id),createdAt:integer('created_at').notNull()
},t=>[uniqueIndex('idx_account_username').on(t.username),uniqueIndex('idx_account_player').on(t.playerId)]);
export const accountSessions=sqliteTable('account_sessions',{
 tokenHash:text('token_hash').primaryKey(),accountId:text('account_id').notNull().references(()=>accounts.id),
 createdAt:integer('created_at').notNull(),expires:integer('expires').notNull(),authVersion:integer('auth_version').notNull().default(0)
},t=>[index('idx_account_session_expiry').on(t.expires),index('idx_account_session_owner').on(t.accountId)]);
export const accountAttempts=sqliteTable('account_attempts',{
 key:text('key').primaryKey(),attempts:integer('attempts').notNull(),expires:integer('expires').notNull()
},t=>[index('idx_account_attempt_expiry').on(t.expires)]);

export const catchEvents = sqliteTable('catch_events', {
  playerId: text('player_id').notNull().references(() => players.id),
  eventId: text('event_id').notNull(),
  points: integer('points').notNull(),
  applied: integer('applied').notNull().default(0),
  createdAt: integer('created_at').notNull(),
}, table => [primaryKey({columns:[table.playerId, table.eventId]})]);

export const stormEvents=sqliteTable('storm_events',{
  playerId:text('player_id').notNull().references(()=>players.id),
  eventId:text('event_id').notNull(),
  points:integer('points').notNull(),
  results:text('results').notNull(),
  failed:integer('failed').notNull().default(0),
  applied:integer('applied').notNull().default(0),
  createdAt:integer('created_at').notNull(),
},table=>[primaryKey({columns:[table.playerId,table.eventId]})]);

export const chestEvents=sqliteTable('chest_events',{
 playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 outcome:text('outcome').notNull(),destination:text('destination'),points:integer('points').notNull(),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId]})]);
export const shots=sqliteTable('shots',{
 shooterId:text('shooter_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 targetId:text('target_id').notNull().references(()=>players.id),targetName:text('target_name').notNull().default(''),shooterName:text('shooter_name').notNull(),
 applied:integer('applied').notNull().default(0),animated:integer('animated').notNull().default(0),seen:integer('seen').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.shooterId,t.eventId]}),index('idx_shots_target_seen').on(t.targetId,t.seen)]);

export const supplyEvents=sqliteTable('supply_events',{
 playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 quantity:integer('quantity').notNull().default(1),totalPrice:integer('total_price').notNull().default(0),
 itemId:text('item_id').notNull(),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId]})]);
export const renameEvents=sqliteTable('rename_events',{
 playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 name:text('name').notNull(),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId]})]);

export const roomPresence=sqliteTable('room_presence',{
 playerId:text('player_id').primaryKey().references(()=>players.id), client:text('client').notNull(),realm:text('realm').notNull(),
 x: text('x').notNull(),hookX:text('hook_x').notNull(),hookY:text('hook_y').notNull(),state:text('state').notNull(),updatedAt:integer('updated_at').notNull()
});
export const roomFish=sqliteTable('room_fish',{
 realm:text('realm').notNull(),slot:integer('slot').notNull(),uid:text('uid').notNull(),data:text('data').notNull(),
 owner:text('owner'),client:text('client'),claim:text('claim'),lease:integer('lease').notNull().default(0),gone:integer('gone').notNull().default(0)
},t=>[primaryKey({columns:[t.realm,t.slot]}),uniqueIndex('idx_room_fish_uid').on(t.uid)]);

export const quests=sqliteTable('quests',{
 playerId:text('player_id').primaryKey().references(()=>players.id),id:text('id').notNull(),target:integer('target').notNull(),goal:integer('goal').notNull(),progress:integer('progress').notNull().default(0),reward:integer('reward').notNull(),bonus:text('bonus').notNull(),state:text('state').notNull().default('active')
});
export const mapUses=sqliteTable('map_uses',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),destination:text('destination').notNull(),applied:integer('applied').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]})]);

export const thefts=sqliteTable('thefts',{
 thiefId:text('thief_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),targetId:text('target_id').notNull().references(()=>players.id),
 thiefName:text('thief_name').notNull(),targetName:text('target_name').notNull(),star:integer('star').notNull(),summoned:integer('summoned').notNull().default(0),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.thiefId,t.eventId]})]);

export const bombEvents=sqliteTable('bomb_events',{
 playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),points:integer('points').notNull(),results:text('results').notNull(),failed:integer('failed').notNull().default(0),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId]})]);
export const rams=sqliteTable('rams',{
 id:text('id').primaryKey(),attacker:text('attacker').notNull(),target:text('target').notNull(),realm:text('realm').notNull(),direction:integer('direction').notNull(),targetX:text('target_x').notNull(),name:text('name').notNull(),createdAt:integer('created_at').notNull()
},t=>[index('idx_rams_target_time').on(t.target,t.createdAt),index('idx_rams_attacker_time').on(t.attacker,t.createdAt)]);

export const dungeonRuns=sqliteTable('dungeon_runs',{
 playerId:text('player_id').notNull(),id:text('id').notNull(),boss:integer('boss').notNull(),status:text('status').notNull().default('active'),
 choice:integer('choice').notNull().default(-1),progress:integer('progress').notNull().default(0),hull:integer('hull').notNull().default(3),step:integer('step').notNull().default(0),
 started:integer('started').notNull(),beat:integer('beat').notNull(),expires:integer('expires').notNull(),paid:integer('paid').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]})]);
export const dungeonActions=sqliteTable('dungeon_actions',{
 playerId:text('player_id').notNull(),id:text('id').notNull(),runId:text('run_id').notNull(),outcome:text('outcome').notNull(),applied:integer('applied').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]})]);

export const habitatCycles=sqliteTable('habitat_cycles',{realm:text('realm').primaryKey(),nextKingAt:integer('next_king_at').notNull()});

export const gmSessions=sqliteTable('gm_sessions',{
  sessionHash:text('session_hash').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),expires:integer('expires').notNull()
},t=>[index('idx_gm_session_expiry').on(t.expires)]);
export const gmLoginAttempts=sqliteTable('gm_login_attempts',{
  key:text('key').primaryKey(),attempts:integer('attempts').notNull(),expires:integer('expires').notNull()
});
export const gmGifts=sqliteTable('gm_gifts',{
  gmId:text('gm_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
  targetId:text('target_id').notNull().references(()=>players.id),targetName:text('target_name').notNull(),
  amount:integer('amount').notNull(),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.gmId,t.eventId]})]);

export const gmItemGifts=sqliteTable('gm_item_gifts',{
 gmId:text('gm_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 targetId:text('target_id').notNull().references(()=>players.id),targetName:text('target_name').notNull(),
 itemId:text('item_id').notNull(),quantity:integer('quantity').notNull(),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.gmId,t.eventId]})]);

export const nukeEvents=sqliteTable('nuke_events',{
 actorId:text('actor_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 actorName:text('actor_name').notNull(),equipment:text('equipment').notNull(),
 victimCount:integer('victim_count').notNull().default(0),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.actorId,t.eventId]}),index('idx_nuke_events_time').on(t.createdAt)]);

export const nukeHits=sqliteTable('nuke_hits',{
 actorId:text('actor_id').notNull(),eventId:text('event_id').notNull(),
 targetId:text('target_id').notNull().references(()=>players.id),
 animated:integer('animated').notNull().default(0),seen:integer('seen').notNull().default(0)
},t=>[primaryKey({columns:[t.actorId,t.eventId,t.targetId]}),index('idx_nuke_hits_target_seen').on(t.targetId,t.seen)]);

export const arcadeRounds=sqliteTable('arcade_rounds',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),game:text('game').notNull(),
 bet:integer('bet').notNull(),options:text('options').notNull(),outcome:text('outcome').notNull(),
 status:text('status').notNull(),step:integer('step').notNull().default(0),paid:integer('paid').notNull().default(0),
 payout:integer('payout').notNull().default(0),dragon:integer('dragon').notNull().default(0),choice:integer('choice').notNull().default(-1),
 createdAt:integer('created_at').notNull(),finishedAt:integer('finished_at').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]}),index('idx_arcade_history').on(t.playerId,t.createdAt),
 uniqueIndex('idx_arcade_active').on(t.playerId).where(sql`${t.status} = 'active'`)]);
export const arcadeActions=sqliteTable('arcade_actions',{
 playerId:text('player_id').notNull(),id:text('id').notNull(),roundId:text('round_id').notNull(),
 action:text('action').notNull(),response:text('response').notNull(),applied:integer('applied').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]})]);

export const skillEvents=sqliteTable('skill_events',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),
 skill:text('skill').notNull(),action:text('action').notNull(),rank:integer('rank').notNull(),
 context:text('context').notNull().default('{}'),
 points:integer('points').notNull().default(0),results:text('results').notNull().default('[]'),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.id]}),index('idx_skill_events_created').on(t.createdAt)]);

// One active contract per target; cooldowns also limit each caster to one target.
export const skillBindings=sqliteTable('skill_bindings',{
 targetId:text('target_id').primaryKey().references(()=>players.id),
 casterId:text('caster_id').notNull().references(()=>players.id),castId:text('cast_id').notNull(),
 realm:text('realm').notNull(),targetKind:text('target_kind').notNull(),
 started:integer('started').notNull(),until:integer('until').notNull(),
 lastEvent:text('last_event').notNull().default(''),lastAt:integer('last_at').notNull().default(0),
 lastResults:text('last_results').notNull().default('[]'),lastPoints:integer('last_points').notNull().default(0),
 totalPoints:integer('total_points').notNull().default(0),
},t=>[index('idx_skill_bindings_realm_until').on(t.realm,t.until),index('idx_skill_bindings_caster').on(t.casterId)]);

export const roomClocks=sqliteTable('room_clocks',{
 realm:text('realm').primaryKey(),nextAt:integer('next_at').notNull()
});
export const roomEffects=sqliteTable('room_effects',{
 id:text('id').primaryKey(),realm:text('realm').notNull(),actorId:text('actor_id').notNull(),actorName:text('actor_name').notNull(),
 kind:text('kind').notNull(),data:text('data').notNull(),createdAt:integer('created_at').notNull(),applied:integer('applied').notNull().default(0)
},t=>[index('idx_room_effects_realm_time').on(t.realm,t.createdAt)]);

export const axeEvents=sqliteTable('axe_events',{
 actorId:text('actor_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),objectUid:text('object_uid').notNull(),
 axeIndex:integer('axe_index').notNull(),actorName:text('actor_name').notNull(),equipment:text('equipment').notNull(),
 choice:integer('choice').notNull().default(-1),total:integer('total').notNull().default(0),recipientCount:integer('recipient_count').notNull().default(0),
 applied:integer('applied').notNull().default(0),presented:integer('presented').notNull().default(0),
 createdAt:integer('created_at').notNull(),resolvedAt:integer('resolved_at').notNull().default(0)
},t=>[primaryKey({columns:[t.actorId,t.eventId]}),uniqueIndex('idx_axe_object').on(t.objectUid),
 uniqueIndex('idx_axe_pending').on(t.actorId).where(sql`${t.presented}=0`)]);
export const axeRewards=sqliteTable('axe_rewards',{
 actorId:text('actor_id').notNull(),eventId:text('event_id').notNull(),targetId:text('target_id').notNull().references(()=>players.id),
 amount:integer('amount').notNull(),animated:integer('animated').notNull().default(0),seen:integer('seen').notNull().default(0)
},t=>[primaryKey({columns:[t.actorId,t.eventId,t.targetId]}),index('idx_axe_rewards_target').on(t.targetId,t.seen)]);

export const captureEvents=sqliteTable('capture_events',{
 playerId:text('player_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),
 ballId:text('ball_id').notNull(),targetUid:text('target_uid').notNull(),result:text('result').notNull(),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId]}),index('idx_capture_player_time').on(t.playerId,t.createdAt)]);
export const aquariumCaptures=sqliteTable('aquarium_captures',{
 playerId:text('player_id').notNull().references(()=>players.id),targetKey:text('target_key').notNull(),
 target:text('target').notNull(),count:integer('count').notNull().default(1),realm:text('realm').notNull(),
 firstAt:integer('first_at').notNull(),lastAt:integer('last_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.targetKey]})]);

export const petBattleNotices=sqliteTable('pet_battle_notices',{
 recipient:text('recipient').notNull(),actor:text('actor').notNull(),event:text('event').notNull(),message:text('message').notNull(),
 created:integer('created').notNull(),seen:integer('seen').notNull().default(0),animated:integer('animated').notNull().default(0)
},t=>[primaryKey({columns:[t.recipient,t.actor,t.event]})]);
export const petCompanions=sqliteTable('pet_companions',{
 companyJob:text('company_job').notNull().default(''),businessCareer:text('business_career').notNull().default('{}'),
 loyalty:integer('loyalty'),
 wounds:integer('wounds').notNull().default(0),dead:integer('dead').notNull().default(0),zombie:integer('zombie').notNull().default(0),dueling:integer('dueling').notNull().default(0),
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),
 targetKey:text('target_key').notNull(),target:text('target').notNull(),ordinal:integer('ordinal').notNull(),
 xp:integer('xp').notNull().default(0),stage:integer('stage').notNull().default(0),consumedAt:integer('consumed_at').notNull().default(0),consumedBy:text('consumed_by').notNull().default(''),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.id]}),uniqueIndex('idx_pet_specimen').on(t.playerId,t.targetKey,t.ordinal)]);
export const petSlots=sqliteTable('pet_slots',{
 playerId:text('player_id').primaryKey().references(()=>players.id),petId:text('pet_id'),lastAttack:integer('last_attack').notNull().default(0)
});
export const petEvents=sqliteTable('pet_events',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),petId:text('pet_id').notNull(),
 action:text('action').notNull(),result:text('result').notNull().default('{}'),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.id]}),index('idx_pet_event_time').on(t.playerId,t.createdAt)]);
export const petHits=sqliteTable('pet_hits',{
 playerId:text('player_id').notNull(),eventId:text('event_id').notNull(),uid:text('uid').notNull(),target:text('target').notNull(),points:integer('points').notNull()
},t=>[primaryKey({columns:[t.playerId,t.eventId,t.uid]})]);

export const stickyEvents=sqliteTable('sticky_events',{
 actorId:text('actor_id').notNull().references(()=>players.id),eventId:text('event_id').notNull(),targetId:text('target_id').notNull().references(()=>players.id),
 actorName:text('actor_name').notNull(),targetName:text('target_name').notNull(),fromRealm:text('from_realm').notNull(),toRealm:text('to_realm').notNull(),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.actorId,t.eventId]}),index('idx_sticky_target').on(t.targetId,t.createdAt)]);

export const playerHealth=sqliteTable('player_health',{
 playerId:text('player_id').primaryKey().references(()=>players.id),
 wounds:integer('wounds').notNull().default(0),revision:integer('revision').notNull().default(0),
 defeatedAt:integer('defeated_at').notNull().default(0)
});

export const safeRecovery=sqliteTable('safe_recovery',{
 playerId:text('player_id').primaryKey().references(()=>players.id),realm:text('realm').notNull(),lastAt:integer('last_at').notNull()
});
export const autoFishingSessions=sqliteTable('auto_fishing_sessions',{
 playerId:text('player_id').primaryKey().references(()=>players.id),client:text('client').notNull(),realm:text('realm').notNull(),
 enabled:integer('enabled').notNull().default(0),background:integer('background').notNull().default(0),mode:text('mode').notNull().default('near'),
 startedAt:integer('started_at').notNull(),settledAt:integer('settled_at').notNull(),lastSeen:integer('last_seen').notNull(),
 catches:integer('catches').notNull().default(0),points:integer('points').notNull().default(0),lastControl:text('last_control').notNull().default('')
});

export const branchEvents=sqliteTable('branch_events',{playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),result:text('result').notNull(),createdAt:integer('created_at').notNull(),applied:integer('applied').notNull().default(0)},table=>[primaryKey({columns:[table.playerId,table.id]})]);

export const petAuctions=sqliteTable('pet_auctions',{
 scheduleVersion:integer('schedule_version').notNull().default(0),
 id:text('id').primaryKey(),seller:text('seller').notNull().references(()=>players.id),sellerName:text('seller_name').notNull(),owner:text('owner').notNull().references(()=>players.id),ownerName:text('owner_name').notNull(),petId:text('pet_id').notNull(),snapshot:text('snapshot').notNull(),createdAt:integer('created_at').notNull(),endsAt:integer('ends_at').notNull(),price:integer('price').notNull().default(0),bidder:text('bidder'),bidderName:text('bidder_name').notNull().default(''),status:text('status').notNull().default('active'),settledAt:integer('settled_at').notNull().default(0)
},t=>[index('idx_auction_due').on(t.status,t.endsAt)]);
export const auctionActions=sqliteTable('auction_actions',{result:text('result').notNull().default('{}'),playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),payload:text('payload').notNull(),applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.playerId,t.id]})]);

export const pvpDuels=sqliteTable('pvp_duels',{
 id:text('id').primaryKey(),challenger:text('challenger').notNull().references(()=>players.id),
 target:text('target').notNull().references(()=>players.id),realm:text('realm').notNull(),
 status:text('status').notNull(),expires:integer('expires').notNull()
},t=>[index('idx_pvp_challenger').on(t.challenger,t.status,t.expires),index('idx_pvp_target').on(t.target,t.status,t.expires)]);

export const professionQuests=sqliteTable('profession_quests',{
 playerId:text('player_id').primaryKey().references(()=>players.id),startedAt:integer('started_at').notNull(),baseTotal:integer('base_total').notNull(),baseCasts:integer('base_casts').notNull(),data:text('data').notNull().default('{}'),completedAt:integer('completed_at').notNull().default(0)
});

export const professionActions=sqliteTable('profession_actions',{playerId:text('player_id').notNull(),id:text('id').notNull(),action:text('action').notNull(),payload:text('payload').notNull(),result:text('result').notNull(),createdAt:integer('created_at').notNull(),applied:integer('applied').notNull().default(0)},t=>[primaryKey({columns:[t.playerId,t.id]}),index('profession_actions_created').on(t.createdAt)]);
export const professionBegHits=sqliteTable('profession_beg_hits',{
 recipient:text('recipient').notNull(),actorId:text('actor_id').notNull(),eventId:text('event_id').notNull(),actorName:text('actor_name').notNull(),
 amount:integer('amount').notNull(),createdAt:integer('created_at').notNull(),seen:integer('seen').notNull().default(0),animated:integer('animated').notNull().default(0)
},t=>[primaryKey({columns:[t.recipient,t.actorId,t.eventId]}),index('profession_beg_event').on(t.actorId,t.eventId)]);
export const professionBuffs=sqliteTable('profession_buffs',{playerId:text('player_id').notNull(),kind:text('kind').notNull(),source:text('source').notNull(),value:integer('value').notNull().default(0),expires:integer('expires').notNull(),data:text('data').notNull().default('{}')},t=>[primaryKey({columns:[t.playerId,t.kind]})]);
export const professionLinks=sqliteTable('profession_links',{inviter:text('inviter').notNull(),target:text('target').notNull(),accepted:integer('accepted').notNull().default(0),expires:integer('expires').notNull()},t=>[primaryKey({columns:[t.inviter,t.target]})]);

export const stockMarket=sqliteTable('stock_market',{
 id:text('id').primaryKey(),revision:integer('revision').notNull(),tick:integer('tick').notNull(),data:text('data').notNull()
});

export const robberyCases=sqliteTable('robbery_cases',{
 id:text('id').primaryKey(),attackerId:text('attacker_id').notNull().references(()=>players.id),attackerName:text('attacker_name').notNull(),
 victimId:text('victim_id').notNull().references(()=>players.id),victimName:text('victim_name').notNull(),amount:integer('amount').notNull(),
 status:text('status').notNull().default('pending'),guessedId:text('guessed_id'),guessedName:text('guessed_name').notNull().default(''),
 createdAt:integer('created_at').notNull(),settledAt:integer('settled_at').notNull().default(0)
},t=>[index('idx_robbery_attacker').on(t.attackerId,t.status,t.createdAt),index('idx_robbery_victim').on(t.victimId,t.status,t.createdAt)]);
export const robberyActions=sqliteTable('robbery_actions',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),payload:text('payload').notNull(),caseId:text('case_id').notNull(),
 applied:integer('applied').notNull().default(0),createdAt:integer('created_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.id]})]);
export const stockPositions=sqliteTable('stock_positions',{
 playerId:text('player_id').notNull().references(()=>players.id),symbol:text('symbol').notNull(),quantity:integer('quantity').notNull().default(0),
 costBasis:integer('cost_basis').notNull().default(0),realized:integer('realized').notNull().default(0),updatedAt:integer('updated_at').notNull()
},t=>[primaryKey({columns:[t.playerId,t.symbol]})]);
export const stockTrades=sqliteTable('stock_trades',{
 playerId:text('player_id').notNull().references(()=>players.id),id:text('id').notNull(),payload:text('payload').notNull(),symbol:text('symbol').notNull(),side:text('side').notNull(),
 quantity:integer('quantity').notNull(),price:integer('price').notNull(),fee:integer('fee').notNull(),net:integer('net').notNull(),costDelta:integer('cost_delta').notNull(),
 createdAt:integer('created_at').notNull(),applied:integer('applied').notNull().default(0)
},t=>[primaryKey({columns:[t.playerId,t.id]}),index('idx_stock_trades_player_time').on(t.playerId,t.createdAt)]);

export const petLootSessions=sqliteTable('pet_loot_sessions',{
 playerId:text('player_id').primaryKey().references(()=>players.id),choices:integer('choices').notNull().default(3),
 nextDragon:integer('next_dragon').notNull(),nextChest:integer('next_chest').notNull(),revision:integer('revision').notNull().default(0)
});

export const stockMargin=sqliteTable('stock_margin',{
 id:text('id').primaryKey(),playerId:text('player_id').notNull().references(()=>players.id),symbol:text('symbol').notNull(),side:text('side').notNull(),
 quantity:integer('quantity').notNull(),entryPrice:integer('entry_price').notNull(),notional:integer('notional').notNull(),collateral:integer('collateral').notNull(),debt:integer('debt').notNull(),entryFee:integer('entry_fee').notNull(),
 createdAt:integer('created_at').notNull(),status:text('status').notNull().default('open'),closedAt:integer('closed_at'),closePrice:integer('close_price'),closeFee:integer('close_fee'),interest:integer('interest'),payout:integer('payout'),realized:integer('realized'),
},t=>[index('idx_stock_margin_status').on(t.status),index('idx_stock_margin_owner').on(t.playerId,t.createdAt)]);

export const playerTradeOffers=sqliteTable('player_trade_offers',{
 id:text('id').primaryKey(),seller:text('seller').notNull().references(()=>players.id),kind:text('kind').notNull(),item:text('item').notNull(),quantity:integer('quantity').notNull(),price:integer('price').notNull(),snapshot:text('snapshot').notNull().default('{}'),status:text('status').notNull().default('open'),buyer:text('buyer'),createdAt:integer('created_at').notNull(),closedAt:integer('closed_at')
},t=>[index('idx_trade_status').on(t.status,t.createdAt)]);
export const weeklyAssets=sqliteTable('weekly_assets',{week:integer('week').primaryKey(),createdAt:integer('created_at').notNull(),data:text('data').notNull()});
export const petIncome=sqliteTable('pet_income',{playerId:text('player_id').primaryKey().references(()=>players.id),petId:text('pet_id'),cursor:integer('cursor').notNull(),total:integer('total').notNull().default(0)});

export const companies=sqliteTable('companies',{
 id:text('id').primaryKey(),owner:text('owner').notNull().references(()=>players.id),name:text('name').notNull(),industry:text('industry').notNull(),logo:text('logo').notNull(),status:text('status').notNull().default('private'),revision:integer('revision').notNull().default(1),createdAt:integer('created_at').notNull(),data:text('data').notNull()
},t=>[uniqueIndex('company_owner').on(t.owner),uniqueIndex('company_name').on(t.name)]);
export const companyOrderSupply = sqliteTable('company_order_supply', {
  industry: text('industry').primaryKey(),
  credits: integer('credits').notNull(),
  refillHour: integer('refill_hour').notNull(),
});
export const companyDemand=sqliteTable('company_demand',{day:integer('day').notNull(),industry:text('industry').notNull(),quantity:integer('quantity').notNull().default(0)},t=>[primaryKey({columns:[t.day,t.industry]})]);
export const companyHoldings=sqliteTable('company_holdings',{companyId:text('company_id').notNull().references(()=>companies.id),playerId:text('player_id').notNull().references(()=>players.id),quantity:integer('quantity').notNull(),reserved:integer('reserved').notNull().default(0),cost:integer('cost').notNull().default(0),realized:integer('realized').notNull().default(0)},t=>[primaryKey({columns:[t.companyId,t.playerId]})]);
export const companyOffers=sqliteTable('company_offers',{id:text('id').primaryKey(),companyId:text('company_id').notNull().references(()=>companies.id),seller:text('seller').notNull().references(()=>players.id),kind:text('kind').notNull(),quantity:integer('quantity').notNull(),price:integer('price').notNull(),status:text('status').notNull().default('open'),createdAt:integer('created_at').notNull()},t=>[index('company_offers_status').on(t.status)]);
export const companyLedger=sqliteTable('company_ledger',{companyId:text('company_id').notNull(),event:text('event').notNull(),kind:text('kind').notNull(),amount:integer('amount').notNull(),message:text('message').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.companyId,t.event]})]);
export const companyShareTrades=sqliteTable('company_share_trades',{id:text('id').primaryKey(),companyId:text('company_id').notNull(),buyer:text('buyer').notNull(),seller:text('seller').notNull(),quantity:integer('quantity').notNull(),price:integer('price').notNull(),createdAt:integer('created_at').notNull()});

export const gameSuggestions = sqliteTable('game_suggestions', {
  id: text('id').primaryKey(),
  authorId: text('author_id').notNull().references(() => players.id),
  title: text('title').notNull(),
  details: text('details').notNull(),
  status: text('status').notNull().default('pending'),
  reply: text('reply').notNull().default(''),
  revision: integer('revision').notNull().default(1),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
}, t => [
  index('suggestions_by_author').on(t.authorId, t.updatedAt),
  index('suggestions_by_status').on(t.status, t.updatedAt),
  index('suggestions_by_update').on(t.updatedAt)
]);

export const suggestionReviews = sqliteTable('suggestion_reviews', {
  id: text('id').primaryKey(),
  suggestionId: text('suggestion_id').notNull().references(() => gameSuggestions.id),
  reviewerId: text('reviewer_id').notNull().references(() => players.id),
  expectedRevision: integer('expected_revision').notNull(),
  status: text('status').notNull(),
  reply: text('reply').notNull(),
  createdAt: integer('created_at').notNull()
}, t => [uniqueIndex('suggestion_review_revision').on(t.suggestionId, t.expectedRevision)]);

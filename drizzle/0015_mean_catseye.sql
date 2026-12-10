CREATE TABLE `gm_login_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`attempts` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `gm_sessions` (
	`session_hash` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_gm_session_expiry` ON `gm_sessions` (`expires`);--> statement-breakpoint
ALTER TABLE `players` ADD `is_gm` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_one_gm` ON `players` (`is_gm`) WHERE "players"."is_gm" = 1;
--> statement-breakpoint
-- GM resources are invariant; normal accounts never enter this branch.
CREATE TRIGGER gm_resources_insert AFTER INSERT ON players
WHEN NEW.is_gm=1 AND (NEW.score<>1000000000 OR NEW.earned<>1000000000 OR NEW.pistols<>1000000000 OR NEW.rename_cards<>1000000000 OR NEW.maps<>1000000000 OR NEW.hands<>1000000000 OR NEW.bombs<>1000000000 OR NEW.storm_uses<>0 OR NEW.offline_since<>0 OR NEW.offline_paid<>0 OR NEW.offline_total<>0)
BEGIN
 UPDATE players SET score=1000000000,earned=1000000000,pistols=1000000000,rename_cards=1000000000,maps=1000000000,hands=1000000000,bombs=1000000000,storm_uses=0,offline_since=0,offline_paid=0,offline_total=0 WHERE id=NEW.id;
END;
--> statement-breakpoint
-- GM resources are invariant; normal accounts never enter this branch.
CREATE TRIGGER gm_resources_update AFTER UPDATE OF score,earned,pistols,rename_cards,maps,hands,bombs,storm_uses,offline_since,offline_paid,offline_total,is_gm ON players
WHEN NEW.is_gm=1 AND (NEW.score<>1000000000 OR NEW.earned<>1000000000 OR NEW.pistols<>1000000000 OR NEW.rename_cards<>1000000000 OR NEW.maps<>1000000000 OR NEW.hands<>1000000000 OR NEW.bombs<>1000000000 OR NEW.storm_uses<>0 OR NEW.offline_since<>0 OR NEW.offline_paid<>0 OR NEW.offline_total<>0)
BEGIN
 UPDATE players SET score=1000000000,earned=1000000000,pistols=1000000000,rename_cards=1000000000,maps=1000000000,hands=1000000000,bombs=1000000000,storm_uses=0,offline_since=0,offline_paid=0,offline_total=0 WHERE id=NEW.id;
END;

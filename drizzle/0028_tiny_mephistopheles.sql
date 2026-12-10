CREATE TABLE `pet_companions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`target_key` text NOT NULL,
	`target` text NOT NULL,
	`ordinal` integer NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_pet_specimen` ON `pet_companions` (`player_id`,`target_key`,`ordinal`);--> statement-breakpoint
CREATE TABLE `pet_events` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`pet_id` text NOT NULL,
	`action` text NOT NULL,
	`result` text DEFAULT '{}' NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_pet_event_time` ON `pet_events` (`player_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `pet_hits` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`uid` text NOT NULL,
	`target` text NOT NULL,
	`points` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`, `uid`)
);
--> statement-breakpoint
CREATE TABLE `pet_slots` (
	`player_id` text PRIMARY KEY NOT NULL,
	`pet_id` text,
	`last_attack` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TRIGGER players_token_floor_insert AFTER INSERT ON players WHEN NEW.score < 0
BEGIN UPDATE players SET score=0 WHERE id=NEW.id; END;
--> statement-breakpoint
CREATE TRIGGER players_token_floor_update AFTER UPDATE OF score ON players WHEN NEW.score < 0
BEGIN UPDATE players SET score=0 WHERE id=NEW.id; END;

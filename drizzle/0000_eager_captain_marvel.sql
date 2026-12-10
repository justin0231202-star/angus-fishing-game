CREATE TABLE `catch_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`points` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`session_hash` text NOT NULL,
	`name` text NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`fish` text DEFAULT '{}' NOT NULL,
	`treasures` integer DEFAULT 0 NOT NULL,
	`realm` text DEFAULT 'sunny' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_players_session_hash` ON `players` (`session_hash`);--> statement-breakpoint
CREATE INDEX `idx_players_score_created` ON `players` (`score`,`created_at`,`id`);
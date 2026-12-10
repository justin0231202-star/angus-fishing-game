CREATE TABLE `arcade_actions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`round_id` text NOT NULL,
	`action` text NOT NULL,
	`response` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `arcade_rounds` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`game` text NOT NULL,
	`bet` integer NOT NULL,
	`options` text NOT NULL,
	`outcome` text NOT NULL,
	`status` text NOT NULL,
	`step` integer DEFAULT 0 NOT NULL,
	`paid` integer DEFAULT 0 NOT NULL,
	`payout` integer DEFAULT 0 NOT NULL,
	`dragon` integer DEFAULT 0 NOT NULL,
	`choice` integer DEFAULT -1 NOT NULL,
	`created_at` integer NOT NULL,
	`finished_at` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_arcade_history` ON `arcade_rounds` (`player_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_arcade_active` ON `arcade_rounds` (`player_id`) WHERE "arcade_rounds"."status" = 'active';--> statement-breakpoint
ALTER TABLE `players` ADD `arcade_unlocked` integer DEFAULT 0 NOT NULL;
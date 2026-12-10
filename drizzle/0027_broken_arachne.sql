CREATE TABLE `aquarium_captures` (
	`player_id` text NOT NULL,
	`target_key` text NOT NULL,
	`target` text NOT NULL,
	`count` integer DEFAULT 1 NOT NULL,
	`realm` text NOT NULL,
	`first_at` integer NOT NULL,
	`last_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `target_key`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `capture_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`ball_id` text NOT NULL,
	`target_uid` text NOT NULL,
	`result` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_capture_player_time` ON `capture_events` (`player_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `players` ADD `ball_basic` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `ball_great` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `ball_ultra` integer DEFAULT 0 NOT NULL;
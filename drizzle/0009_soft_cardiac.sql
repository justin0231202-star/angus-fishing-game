CREATE TABLE `bomb_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`points` integer NOT NULL,
	`results` text NOT NULL,
	`failed` integer DEFAULT 0 NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `rams` (
	`id` text PRIMARY KEY NOT NULL,
	`attacker` text NOT NULL,
	`target` text NOT NULL,
	`realm` text NOT NULL,
	`direction` integer NOT NULL,
	`target_x` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_rams_target_time` ON `rams` (`target`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_rams_attacker_time` ON `rams` (`attacker`,`created_at`);--> statement-breakpoint
ALTER TABLE `players` ADD `bombs` integer DEFAULT 0 NOT NULL;
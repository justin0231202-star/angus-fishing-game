CREATE TABLE `skill_events` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`skill` text NOT NULL,
	`action` text NOT NULL,
	`rank` integer NOT NULL,
	`points` integer DEFAULT 0 NOT NULL,
	`results` text DEFAULT '[]' NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `skill_ranks` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `skill_cooldowns` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `skill_helper` text DEFAULT '{}' NOT NULL;
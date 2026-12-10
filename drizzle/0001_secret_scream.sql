CREATE TABLE `storm_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`points` integer NOT NULL,
	`results` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `earned` integer DEFAULT -1 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `storm_uses` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `inventory` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `equipment` text DEFAULT '{}' NOT NULL;
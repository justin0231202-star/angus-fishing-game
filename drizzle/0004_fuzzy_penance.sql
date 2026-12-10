CREATE TABLE `chest_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`outcome` text NOT NULL,
	`destination` text,
	`points` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `shots` (
	`shooter_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`shooter_name` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`shooter_id`, `event_id`),
	FOREIGN KEY (`shooter_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_shots_target_seen` ON `shots` (`target_id`,`seen`);--> statement-breakpoint
ALTER TABLE `players` ADD `pistols` integer DEFAULT 0 NOT NULL;
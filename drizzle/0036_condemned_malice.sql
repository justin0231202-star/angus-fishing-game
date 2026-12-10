CREATE TABLE `branch_events` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`result` text NOT NULL,
	`created_at` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `dead_branches` integer DEFAULT 0 NOT NULL;
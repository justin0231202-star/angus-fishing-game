CREATE TABLE `rename_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`name` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `supply_events` (
	`player_id` text NOT NULL,
	`event_id` text NOT NULL,
	`item_id` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `event_id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `rename_cards` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `shots` ADD `target_name` text DEFAULT '' NOT NULL;
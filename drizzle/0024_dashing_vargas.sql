CREATE TABLE `gm_item_gifts` (
	`gm_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`target_name` text NOT NULL,
	`item_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`gm_id`, `event_id`),
	FOREIGN KEY (`gm_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `nuke_events` (
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`equipment` text NOT NULL,
	`victim_count` integer DEFAULT 0 NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`actor_id`, `event_id`),
	FOREIGN KEY (`actor_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_nuke_events_time` ON `nuke_events` (`created_at`);--> statement-breakpoint
CREATE TABLE `nuke_hits` (
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`animated` integer DEFAULT 0 NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`actor_id`, `event_id`, `target_id`),
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_nuke_hits_target_seen` ON `nuke_hits` (`target_id`,`seen`);--> statement-breakpoint
ALTER TABLE `players` ADD `nukes` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `supply_events` ADD `quantity` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `supply_events` ADD `total_price` integer DEFAULT 0 NOT NULL;
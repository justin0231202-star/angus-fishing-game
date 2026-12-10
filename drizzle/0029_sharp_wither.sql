CREATE TABLE `sticky_events` (
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`target_name` text NOT NULL,
	`from_realm` text NOT NULL,
	`to_realm` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`actor_id`, `event_id`),
	FOREIGN KEY (`actor_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_sticky_target` ON `sticky_events` (`target_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `stage` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `consumed_at` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `consumed_by` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `sticky_hands` integer DEFAULT 0 NOT NULL;
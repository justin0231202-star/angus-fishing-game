CREATE TABLE `axe_events` (
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`object_uid` text NOT NULL,
	`axe_index` integer NOT NULL,
	`actor_name` text NOT NULL,
	`equipment` text NOT NULL,
	`choice` integer DEFAULT -1 NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`recipient_count` integer DEFAULT 0 NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`presented` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`resolved_at` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`actor_id`, `event_id`),
	FOREIGN KEY (`actor_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_axe_object` ON `axe_events` (`object_uid`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_axe_pending` ON `axe_events` (`actor_id`) WHERE "axe_events"."presented"=0;--> statement-breakpoint
CREATE TABLE `axe_rewards` (
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`amount` integer NOT NULL,
	`animated` integer DEFAULT 0 NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`actor_id`, `event_id`, `target_id`),
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_axe_rewards_target` ON `axe_rewards` (`target_id`,`seen`);--> statement-breakpoint
ALTER TABLE `players` ADD `gold_axes` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `silver_axes` integer DEFAULT 0 NOT NULL;
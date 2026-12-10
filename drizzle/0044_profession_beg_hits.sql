CREATE TABLE `profession_beg_hits` (
	`recipient` text NOT NULL,
	`actor_id` text NOT NULL,
	`event_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`amount` integer NOT NULL,
	`created_at` integer NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	`animated` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`recipient`, `actor_id`, `event_id`)
);
--> statement-breakpoint
CREATE INDEX `profession_beg_event` ON `profession_beg_hits` (`actor_id`,`event_id`);
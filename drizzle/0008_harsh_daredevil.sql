CREATE TABLE `thefts` (
	`thief_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`thief_name` text NOT NULL,
	`target_name` text NOT NULL,
	`star` integer NOT NULL,
	`summoned` integer DEFAULT 0 NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`thief_id`, `event_id`),
	FOREIGN KEY (`thief_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `hands` integer DEFAULT 0 NOT NULL;
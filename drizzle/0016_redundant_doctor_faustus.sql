CREATE TABLE `gm_gifts` (
	`gm_id` text NOT NULL,
	`event_id` text NOT NULL,
	`target_id` text NOT NULL,
	`target_name` text NOT NULL,
	`amount` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`gm_id`, `event_id`),
	FOREIGN KEY (`gm_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);

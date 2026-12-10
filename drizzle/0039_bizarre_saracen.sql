CREATE TABLE `profession_quests` (
	`player_id` text PRIMARY KEY NOT NULL,
	`started_at` integer NOT NULL,
	`base_total` integer NOT NULL,
	`base_casts` integer NOT NULL,
	`completed_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `profession` text DEFAULT '' NOT NULL;
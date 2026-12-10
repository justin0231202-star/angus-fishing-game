CREATE TABLE `robbery_actions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`payload` text NOT NULL,
	`case_id` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `robbery_cases` (
	`id` text PRIMARY KEY NOT NULL,
	`attacker_id` text NOT NULL,
	`attacker_name` text NOT NULL,
	`victim_id` text NOT NULL,
	`victim_name` text NOT NULL,
	`amount` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`guessed_id` text,
	`guessed_name` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`settled_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`attacker_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`victim_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_robbery_attacker` ON `robbery_cases` (`attacker_id`,`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_robbery_victim` ON `robbery_cases` (`victim_id`,`status`,`created_at`);--> statement-breakpoint
ALTER TABLE `players` ADD `robbery_cards` integer DEFAULT 0 NOT NULL;
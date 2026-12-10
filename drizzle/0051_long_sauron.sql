CREATE TABLE `pet_income` (
	`player_id` text PRIMARY KEY NOT NULL,
	`pet_id` text,
	`cursor` integer NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `player_trade_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`seller` text NOT NULL,
	`kind` text NOT NULL,
	`item` text NOT NULL,
	`quantity` integer NOT NULL,
	`price` integer NOT NULL,
	`snapshot` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`buyer` text,
	`created_at` integer NOT NULL,
	`closed_at` integer,
	FOREIGN KEY (`seller`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_trade_status` ON `player_trade_offers` (`status`,`created_at`);--> statement-breakpoint
CREATE TABLE `weekly_assets` (
	`week` integer PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `players` ADD `fake_news` integer DEFAULT 0 NOT NULL;
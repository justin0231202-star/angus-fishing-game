CREATE TABLE `stock_market` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`tick` integer NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `stock_positions` (
	`player_id` text NOT NULL,
	`symbol` text NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	`cost_basis` integer DEFAULT 0 NOT NULL,
	`realized` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `symbol`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `stock_trades` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`payload` text NOT NULL,
	`symbol` text NOT NULL,
	`side` text NOT NULL,
	`quantity` integer NOT NULL,
	`price` integer NOT NULL,
	`fee` integer NOT NULL,
	`net` integer NOT NULL,
	`cost_delta` integer NOT NULL,
	`created_at` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_stock_trades_player_time` ON `stock_trades` (`player_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `pet_auctions` ADD `schedule_version` integer DEFAULT 0 NOT NULL;
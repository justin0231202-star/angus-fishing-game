CREATE TABLE `stock_margin` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`symbol` text NOT NULL,
	`side` text NOT NULL,
	`quantity` integer NOT NULL,
	`entry_price` integer NOT NULL,
	`notional` integer NOT NULL,
	`collateral` integer NOT NULL,
	`debt` integer NOT NULL,
	`entry_fee` integer NOT NULL,
	`created_at` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`closed_at` integer,
	`close_price` integer,
	`close_fee` integer,
	`interest` integer,
	`payout` integer,
	`realized` integer,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_stock_margin_status` ON `stock_margin` (`status`);--> statement-breakpoint
CREATE INDEX `idx_stock_margin_owner` ON `stock_margin` (`player_id`,`created_at`);
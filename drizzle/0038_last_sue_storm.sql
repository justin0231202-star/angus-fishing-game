CREATE TABLE `auction_actions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`payload` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `pet_auctions` (
	`id` text PRIMARY KEY NOT NULL,
	`seller` text NOT NULL,
	`seller_name` text NOT NULL,
	`owner` text NOT NULL,
	`owner_name` text NOT NULL,
	`pet_id` text NOT NULL,
	`snapshot` text NOT NULL,
	`created_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`price` integer DEFAULT 0 NOT NULL,
	`bidder` text,
	`bidder_name` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`settled_at` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`seller`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`owner`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_auction_due` ON `pet_auctions` (`status`,`ends_at`);--> statement-breakpoint
ALTER TABLE `players` ADD `pet_sale_cards` integer DEFAULT 0 NOT NULL;
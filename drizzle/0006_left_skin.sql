CREATE TABLE `room_fish` (
	`realm` text NOT NULL,
	`slot` integer NOT NULL,
	`uid` text NOT NULL,
	`data` text NOT NULL,
	`owner` text,
	`client` text,
	`claim` text,
	`lease` integer DEFAULT 0 NOT NULL,
	`gone` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`realm`, `slot`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_room_fish_uid` ON `room_fish` (`uid`);--> statement-breakpoint
CREATE TABLE `room_presence` (
	`player_id` text PRIMARY KEY NOT NULL,
	`client` text NOT NULL,
	`realm` text NOT NULL,
	`x` text NOT NULL,
	`hook_x` text NOT NULL,
	`hook_y` text NOT NULL,
	`state` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `map_uses` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`destination` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`),
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `quests` (
	`player_id` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`target` integer NOT NULL,
	`goal` integer NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`reward` integer NOT NULL,
	`bonus` text NOT NULL,
	`state` text DEFAULT 'active' NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `players` ADD `maps` integer DEFAULT 0 NOT NULL;
CREATE TABLE `pet_loot_sessions` (
	`player_id` text PRIMARY KEY NOT NULL,
	`choices` integer DEFAULT 3 NOT NULL,
	`next_dragon` integer NOT NULL,
	`next_chest` integer NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);

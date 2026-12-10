CREATE TABLE `pet_battle_notices` (
	`recipient` text NOT NULL,
	`actor` text NOT NULL,
	`event` text NOT NULL,
	`message` text NOT NULL,
	`created` integer NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL,
	`animated` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`recipient`, `actor`, `event`)
);
--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `wounds` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `dead` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `zombie` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `dueling` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `rebirth_cards` integer DEFAULT 0 NOT NULL;
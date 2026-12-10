CREATE TABLE `dungeon_actions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`run_id` text NOT NULL,
	`outcome` text NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `dungeon_runs` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`boss` integer NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`hull` integer DEFAULT 3 NOT NULL,
	`step` integer DEFAULT 0 NOT NULL,
	`started` integer NOT NULL,
	`beat` integer NOT NULL,
	`expires` integer NOT NULL,
	`paid` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`)
);

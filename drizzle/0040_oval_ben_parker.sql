CREATE TABLE `profession_actions` (
	`player_id` text NOT NULL,
	`id` text NOT NULL,
	`action` text NOT NULL,
	`payload` text NOT NULL,
	`result` text NOT NULL,
	`created_at` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`player_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `profession_actions_created` ON `profession_actions` (`created_at`);--> statement-breakpoint
CREATE TABLE `profession_buffs` (
	`player_id` text NOT NULL,
	`kind` text NOT NULL,
	`source` text NOT NULL,
	`value` integer DEFAULT 0 NOT NULL,
	`expires` integer NOT NULL,
	`data` text DEFAULT '{}' NOT NULL,
	PRIMARY KEY(`player_id`, `kind`)
);
--> statement-breakpoint
CREATE TABLE `profession_links` (
	`inviter` text NOT NULL,
	`target` text NOT NULL,
	`accepted` integer DEFAULT 0 NOT NULL,
	`expires` integer NOT NULL,
	PRIMARY KEY(`inviter`, `target`)
);
--> statement-breakpoint
ALTER TABLE `players` ADD `job_xp` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `job_cooldowns` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `profession_quests` ADD `data` text DEFAULT '{}' NOT NULL;
CREATE TABLE `room_clocks` (
	`realm` text PRIMARY KEY NOT NULL,
	`next_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `room_effects` (
	`id` text PRIMARY KEY NOT NULL,
	`realm` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	`created_at` integer NOT NULL,
	`applied` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_room_effects_realm_time` ON `room_effects` (`realm`,`created_at`);

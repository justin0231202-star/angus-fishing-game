CREATE TABLE `skill_bindings` (
	`target_id` text PRIMARY KEY NOT NULL,
	`caster_id` text NOT NULL,
	`cast_id` text NOT NULL,
	`realm` text NOT NULL,
	`target_kind` text NOT NULL,
	`started` integer NOT NULL,
	`until` integer NOT NULL,
	`last_event` text DEFAULT '' NOT NULL,
	`last_at` integer DEFAULT 0 NOT NULL,
	`last_results` text DEFAULT '[]' NOT NULL,
	`last_points` integer DEFAULT 0 NOT NULL,
	`total_points` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`target_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`caster_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_skill_bindings_realm_until` ON `skill_bindings` (`realm`,`until`);--> statement-breakpoint
CREATE INDEX `idx_skill_bindings_caster` ON `skill_bindings` (`caster_id`);--> statement-breakpoint
ALTER TABLE `skill_events` ADD `context` text DEFAULT '{}' NOT NULL;
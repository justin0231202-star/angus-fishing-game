CREATE TABLE `game_suggestions` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`title` text NOT NULL,
	`details` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`reply` text DEFAULT '' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`author_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `suggestions_by_author` ON `game_suggestions` (`author_id`,`updated_at`);--> statement-breakpoint
CREATE INDEX `suggestions_by_status` ON `game_suggestions` (`status`,`updated_at`);--> statement-breakpoint
CREATE INDEX `suggestions_by_update` ON `game_suggestions` (`updated_at`);--> statement-breakpoint
CREATE TABLE `suggestion_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`suggestion_id` text NOT NULL,
	`reviewer_id` text NOT NULL,
	`expected_revision` integer NOT NULL,
	`status` text NOT NULL,
	`reply` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`suggestion_id`) REFERENCES `game_suggestions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewer_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `suggestion_review_revision` ON `suggestion_reviews` (`suggestion_id`,`expected_revision`);
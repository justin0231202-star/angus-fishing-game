ALTER TABLE `players` ADD `offline_since` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `offline_paid` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `offline_total` integer DEFAULT 0 NOT NULL;
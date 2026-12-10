CREATE TABLE `auto_fishing_sessions` (
	`player_id` text PRIMARY KEY NOT NULL,
	`client` text NOT NULL,
	`realm` text NOT NULL,
	`enabled` integer DEFAULT 0 NOT NULL,
	`background` integer DEFAULT 0 NOT NULL,
	`mode` text DEFAULT 'near' NOT NULL,
	`started_at` integer NOT NULL,
	`settled_at` integer NOT NULL,
	`last_seen` integer NOT NULL,
	`catches` integer DEFAULT 0 NOT NULL,
	`points` integer DEFAULT 0 NOT NULL,
	`last_control` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `safe_recovery` (
	`player_id` text PRIMARY KEY NOT NULL,
	`realm` text NOT NULL,
	`last_at` integer NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TRIGGER players_recovery_on_travel AFTER UPDATE OF realm ON players WHEN OLD.realm <> NEW.realm
BEGIN
 UPDATE safe_recovery SET realm='',last_at=0 WHERE player_id=NEW.id;
 UPDATE auto_fishing_sessions SET enabled=0 WHERE player_id=NEW.id;
END;

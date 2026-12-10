CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`industry` text NOT NULL,
	`logo` text NOT NULL,
	`status` text DEFAULT 'private' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`data` text NOT NULL,
	FOREIGN KEY (`owner`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_owner` ON `companies` (`owner`);--> statement-breakpoint
CREATE UNIQUE INDEX `company_name` ON `companies` (`name`);--> statement-breakpoint
CREATE TABLE `company_demand` (
	`day` integer NOT NULL,
	`industry` text NOT NULL,
	`quantity` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`day`, `industry`)
);
--> statement-breakpoint
CREATE TABLE `company_holdings` (
	`company_id` text NOT NULL,
	`player_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`reserved` integer DEFAULT 0 NOT NULL,
	`cost` integer DEFAULT 0 NOT NULL,
	`realized` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`company_id`, `player_id`),
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `company_ledger` (
	`company_id` text NOT NULL,
	`event` text NOT NULL,
	`kind` text NOT NULL,
	`amount` integer NOT NULL,
	`message` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`company_id`, `event`)
);
--> statement-breakpoint
CREATE TABLE `company_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`seller` text NOT NULL,
	`kind` text NOT NULL,
	`quantity` integer NOT NULL,
	`price` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`seller`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `company_offers_status` ON `company_offers` (`status`);--> statement-breakpoint
CREATE TABLE `company_share_trades` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`buyer` text NOT NULL,
	`seller` text NOT NULL,
	`quantity` integer NOT NULL,
	`price` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `company_job` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `pet_companions` ADD `business_career` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
CREATE TRIGGER company_pet_protect BEFORE UPDATE OF consumed_at,xp,stage,dead ON pet_companions
WHEN OLD.company_job<>'' AND (NEW.consumed_at<>OLD.consumed_at OR NEW.xp<>OLD.xp OR NEW.stage<>OLD.stage OR NEW.dead<>OLD.dead)
BEGIN SELECT RAISE(ABORT,'COMPANY_PET_ASSIGNED'); END;
--> statement-breakpoint
CREATE TRIGGER company_pet_equip_insert BEFORE INSERT ON pet_slots
WHEN EXISTS(SELECT 1 FROM pet_companions WHERE player_id=NEW.player_id AND id=NEW.pet_id AND company_job<>'')
BEGIN SELECT RAISE(ABORT,'COMPANY_PET_ASSIGNED'); END;
--> statement-breakpoint
CREATE TRIGGER company_pet_equip_update BEFORE UPDATE OF pet_id ON pet_slots
WHEN EXISTS(SELECT 1 FROM pet_companions WHERE player_id=NEW.player_id AND id=NEW.pet_id AND company_job<>'')
BEGIN SELECT RAISE(ABORT,'COMPANY_PET_ASSIGNED'); END;

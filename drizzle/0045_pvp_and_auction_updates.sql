CREATE TABLE `pvp_duels` (
	`id` text PRIMARY KEY NOT NULL,
	`challenger` text NOT NULL,
	`target` text NOT NULL,
	`realm` text NOT NULL,
	`status` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`challenger`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_pvp_challenger` ON `pvp_duels` (`challenger`,`status`,`expires`);--> statement-breakpoint
CREATE INDEX `idx_pvp_target` ON `pvp_duels` (`target`,`status`,`expires`);--> statement-breakpoint
ALTER TABLE `players` ADD `pvp_enabled` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `players` ADD `challenge_letters` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE pet_battle_notices AS n
SET message='匿名者'||substr(n.message,1+length((SELECT seller_name FROM pet_auctions WHERE id=n.event)))
WHERE n.actor='auction' AND EXISTS(
 SELECT 1 FROM pet_auctions a WHERE a.id=n.event AND instr(n.message,a.seller_name||' 使用寵物販賣卡')=1
);
--> statement-breakpoint
UPDATE pet_auctions SET seller_name='匿名者';

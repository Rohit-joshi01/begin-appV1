CREATE TABLE `saved_item` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `saved_item_user_target_uq` ON `saved_item` (`user_id`,`kind`,`target_id`);--> statement-breakpoint
CREATE INDEX `saved_item_user_created_idx` ON `saved_item` (`user_id`,`created_at`);
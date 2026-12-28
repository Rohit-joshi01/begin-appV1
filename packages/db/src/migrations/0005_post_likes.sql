CREATE TABLE `post_like` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `post_like_user_target_uq` ON `post_like` (`user_id`,`kind`,`target_id`);--> statement-breakpoint
CREATE INDEX `post_like_user_created_idx` ON `post_like` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `post_like_target_idx` ON `post_like` (`kind`,`target_id`);
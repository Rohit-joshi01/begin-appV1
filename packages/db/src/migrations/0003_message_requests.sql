ALTER TABLE `conversation` ADD `request_status` text DEFAULT 'accepted' NOT NULL;--> statement-breakpoint
ALTER TABLE `conversation` ADD `requested_by_id` text REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null;

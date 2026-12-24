CREATE TABLE `short_links` (
	`code` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`entry_id` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `short_links_entry` ON `short_links` (`type`,`entry_id`);
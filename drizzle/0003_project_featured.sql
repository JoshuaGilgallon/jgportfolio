ALTER TABLE `projects` ADD `featured` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- existing projects stay on the home page
UPDATE `projects` SET `featured` = 1;

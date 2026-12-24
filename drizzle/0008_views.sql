CREATE TABLE `views` (
	`day` text NOT NULL,
	`path` text NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`day`, `path`, `source`)
);

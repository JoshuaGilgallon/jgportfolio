CREATE TABLE `pages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`languages` text DEFAULT '[]' NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`published` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pages_slug_unique` ON `pages` (`slug`);--> statement-breakpoint
INSERT INTO `pages` (`slug`, `title`, `summary`, `languages`, `body`, `published`, `created_at`, `updated_at`) VALUES (
	'about',
	'More about me',
	'',
	'[{"name":"C++","logoUrl":"https://cdn.jsdelivr.net/gh/devicons/devicon/icons/cplusplus/cplusplus-original.svg","main":true},{"name":"Go","logoUrl":"https://cdn.jsdelivr.net/gh/devicons/devicon/icons/go/go-original-wordmark.svg","main":true},{"name":"C","logoUrl":"https://cdn.jsdelivr.net/gh/devicons/devicon/icons/c/c-original.svg","main":false},{"name":"Python","logoUrl":"https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg","main":false},{"name":"TypeScript","logoUrl":"https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg","main":false}]',
	'Write about yourself here. This is markdown, edit it in admin under Pages.',
	1,
	unixepoch(),
	unixepoch()
);

CREATE TABLE `containers` (
	`room_id` text NOT NULL,
	`dimension` text NOT NULL,
	`position` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`room_id`, `dimension`, `position`)
);
--> statement-breakpoint
CREATE TABLE `player_saves` (
	`profile_id` text NOT NULL,
	`room_id` text NOT NULL,
	`data` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`profile_id`, `room_id`),
	FOREIGN KEY (`profile_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`skin` text DEFAULT 'classic' NOT NULL,
	`skin_key` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_user_unique` ON `profiles` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_name_unique` ON `profiles` (`name_key`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`commit_tag` text NOT NULL,
	`data` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `world_blocks` (
	`room_id` text NOT NULL,
	`dimension` text NOT NULL,
	`x` integer NOT NULL,
	`y` integer NOT NULL,
	`z` integer NOT NULL,
	`block` integer NOT NULL,
	`state` text,
	`revision` integer NOT NULL,
	PRIMARY KEY(`room_id`, `dimension`, `x`, `y`, `z`)
);
--> statement-breakpoint
CREATE INDEX `world_blocks_area` ON `world_blocks` (`room_id`,`dimension`,`x`,`z`);--> statement-breakpoint
CREATE INDEX `world_blocks_revision` ON `world_blocks` (`room_id`,`dimension`,`revision`);
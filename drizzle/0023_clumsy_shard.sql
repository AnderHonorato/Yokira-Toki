CREATE TABLE `chat_digitando` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`ate` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `chat_digitando_ate` ON `chat_digitando` (`ate`);
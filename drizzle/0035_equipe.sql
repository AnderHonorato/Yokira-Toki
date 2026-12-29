CREATE TABLE `edicoes_abertas` (
	`alvo` text NOT NULL,
	`usuario_id` text NOT NULL,
	`em` integer NOT NULL,
	PRIMARY KEY(`alvo`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `edicoes_em` ON `edicoes_abertas` (`em`);--> statement-breakpoint
CREATE TABLE `equipe_areas` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`areas` text NOT NULL,
	`atualizado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `versoes_conteudo` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`alvo_id` text NOT NULL,
	`dados` text NOT NULL,
	`autor_id` text,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `versoes_alvo` ON `versoes_conteudo` (`tipo`,`alvo_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `versoes_criado` ON `versoes_conteudo` (`criado_em`);
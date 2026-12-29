CREATE TABLE `links_senha` (
	`resumo` text PRIMARY KEY NOT NULL,
	`conta_id` text NOT NULL,
	`autor_id` text,
	`expira_em` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `links_senha_conta` ON `links_senha` (`conta_id`);--> statement-breakpoint
CREATE TABLE `primeira_vez` (
	`usuario_id` text NOT NULL,
	`tipo` text NOT NULL,
	`alvo_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `tipo`, `alvo_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `primeira_vez_data` ON `primeira_vez` (`usuario_id`,`tipo`,`criado_em`);--> statement-breakpoint
CREATE TABLE `problemas_video` (
	`episodio_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`tipo` text NOT NULL,
	`servidor` integer DEFAULT 0 NOT NULL,
	`criado_em` integer NOT NULL,
	`resolvido_em` integer,
	PRIMARY KEY(`episodio_id`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `problemas_video_fila` ON `problemas_video` (`resolvido_em`,`criado_em`);--> statement-breakpoint
ALTER TABLE `publicacoes` ADD `xp` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `respostas` ADD `xp` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `usuarios_xp` ON `usuarios` (`xp`);--> statement-breakpoint
INSERT OR IGNORE INTO `primeira_vez`(`usuario_id`,`tipo`,`alvo_id`,`criado_em`) SELECT `usuario_id`,'favorito',`titulo_id`,`criado_em` FROM `favoritos`;--> statement-breakpoint
INSERT OR IGNORE INTO `primeira_vez`(`usuario_id`,`tipo`,`alvo_id`,`criado_em`) SELECT `usuario_id`,'visto',`episodio_id`,`criado_em` FROM `episodio_vistos`;--> statement-breakpoint
INSERT OR IGNORE INTO `primeira_vez`(`usuario_id`,`tipo`,`alvo_id`,`criado_em`) SELECT `usuario_id`,'nota',`titulo_id`,`atualizado_em` FROM `lista` WHERE `nota` IS NOT NULL;

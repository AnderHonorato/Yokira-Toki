ALTER TABLE `marcas_episodio` ADD `filler` integer;--> statement-breakpoint
CREATE TABLE `equipe_codigos` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`resumo` text NOT NULL,
	`sessao` text NOT NULL,
	`expira_em` integer NOT NULL,
	`tentativas` integer DEFAULT 0 NOT NULL,
	`enviado_em` integer NOT NULL,
	`dia` text NOT NULL,
	`envios` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE TABLE `equipe_confirmadas` (
	`sessao` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`expira_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE INDEX `equipe_confirmadas_usuario` ON `equipe_confirmadas` (`usuario_id`);

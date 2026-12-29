CREATE TABLE `aparelhos_aviso` (
	`endereco` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `aparelhos_aviso_pessoa` ON `aparelhos_aviso` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `mensagens_privadas` (
	`id` text PRIMARY KEY NOT NULL,
	`autor_id` text NOT NULL,
	`para_id` text NOT NULL,
	`corpo` text NOT NULL,
	`criado_em` integer NOT NULL,
	`lida_em` integer,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`para_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `privadas_conversa` ON `mensagens_privadas` (`autor_id`,`para_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `privadas_recebidas` ON `mensagens_privadas` (`para_id`,`lida_em`,`criado_em`);--> statement-breakpoint
CREATE TABLE `presenca_viva` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reacoes` (
	`lugar` text NOT NULL,
	`alvo_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`tipo` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`lugar`, `alvo_id`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `reacoes_recentes` ON `reacoes` (`lugar`,`criado_em`);--> statement-breakpoint
ALTER TABLE `notificacoes` ADD `apagada` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `publicacoes` ADD `spoiler` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `publicacoes` ADD `editado_em` integer;--> statement-breakpoint
ALTER TABLE `respostas` ADD `spoiler` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `respostas` ADD `editado_em` integer;--> statement-breakpoint
ALTER TABLE `perfis_sociais` ADD `mostrar_online` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `sala_membros` ADD `visto_em` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `chat_mensagens` ADD `resposta_id` text;--> statement-breakpoint
ALTER TABLE `chat_mensagens` ADD `spoiler` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `notificacoes_sociais` ADD `apagada` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `avisos` ADD `apagada` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `avisos_autor` ON `avisos` (`autor_id`,`criado_em`);--> statement-breakpoint
ALTER TABLE `clube_mensagens` ADD `spoiler` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `comentarios_episodio` ADD `resposta_id` text;
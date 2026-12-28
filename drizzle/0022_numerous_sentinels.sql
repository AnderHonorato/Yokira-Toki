CREATE TABLE `avisos` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`evento` text NOT NULL,
	`titulo` text NOT NULL,
	`descricao` text NOT NULL,
	`destino` text NOT NULL,
	`autor_id` text,
	`criado_em` integer NOT NULL,
	`lida_em` integer,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `avisos_usuario` ON `avisos` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE UNIQUE INDEX `avisos_evento` ON `avisos` (`usuario_id`,`evento`);--> statement-breakpoint
CREATE TABLE `bolao_palpites` (
	`temporada` text NOT NULL,
	`usuario_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`temporada`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `bolao_premios` (
	`temporada` text NOT NULL,
	`usuario_id` text NOT NULL,
	`xp` integer NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`temporada`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `bolao_resultados` (
	`temporada` text NOT NULL,
	`posicao` integer NOT NULL,
	`titulo_id` text NOT NULL,
	`total` integer NOT NULL,
	PRIMARY KEY(`temporada`, `posicao`)
);
--> statement-breakpoint
CREATE TABLE `calor_episodio` (
	`episodio_id` text NOT NULL,
	`faixa` integer NOT NULL,
	`segundos` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`episodio_id`, `faixa`),
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "calor_faixa" CHECK("calor_episodio"."faixa" BETWEEN 0 AND 99)
);
--> statement-breakpoint
CREATE TABLE `clube_membros` (
	`titulo_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`titulo_id`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `clube_membros_usuario` ON `clube_membros` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `clube_mensagens` (
	`id` text PRIMARY KEY NOT NULL,
	`titulo_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`corpo` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `clube_mensagens_ordem` ON `clube_mensagens` (`titulo_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `clube_mensagens_autor` ON `clube_mensagens` (`autor_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `comentarios_episodio` (
	`id` text PRIMARY KEY NOT NULL,
	`episodio_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`corpo` text NOT NULL,
	`spoiler` integer DEFAULT 0 NOT NULL,
	`segundo` integer,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `comentarios_episodio_ordem` ON `comentarios_episodio` (`episodio_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `comentarios_episodio_autor` ON `comentarios_episodio` (`autor_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `episodio_vistos` (
	`usuario_id` text NOT NULL,
	`episodio_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `episodio_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `episodio_vistos_data` ON `episodio_vistos` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `favoritos` (
	`usuario_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `titulo_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `marcas_episodio` (
	`episodio_id` text PRIMARY KEY NOT NULL,
	`abertura_inicio` integer,
	`abertura_fim` integer,
	`creditos` integer,
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `missoes_concluidas` (
	`usuario_id` text NOT NULL,
	`semana` text NOT NULL,
	`missao` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `semana`, `missao`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `playlist_itens` (
	`playlist_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`playlist_id`, `titulo_id`),
	FOREIGN KEY (`playlist_id`) REFERENCES `playlists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `playlist_membros` (
	`playlist_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`playlist_id`, `usuario_id`),
	FOREIGN KEY (`playlist_id`) REFERENCES `playlists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `playlist_membros_usuario` ON `playlist_membros` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `playlists` (
	`id` text PRIMARY KEY NOT NULL,
	`dono_id` text NOT NULL,
	`nome` text NOT NULL,
	`grupo` integer DEFAULT 0 NOT NULL,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL,
	FOREIGN KEY (`dono_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `playlists_dono` ON `playlists` (`dono_id`,`atualizado_em`);--> statement-breakpoint
CREATE TABLE `reacoes_perfil` (
	`alvo_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`tipo` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`alvo_id`, `autor_id`),
	FOREIGN KEY (`alvo_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "reacao_tipo" CHECK("reacoes_perfil"."tipo" IN ('estilo','fera','gosto','lenda'))
);
--> statement-breakpoint
CREATE TABLE `recados` (
	`id` text PRIMARY KEY NOT NULL,
	`alvo_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`corpo` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`alvo_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`autor_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `recados_alvo` ON `recados` (`alvo_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `recados_autor` ON `recados` (`autor_id`,`criado_em`);
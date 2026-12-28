CREATE TABLE `advertencias` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`motivo` text NOT NULL,
	`criado_em` integer NOT NULL,
	`lida_em` integer,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `advertencias_usuario` ON `advertencias` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `comunicados` (
	`id` text PRIMARY KEY NOT NULL,
	`titulo` text NOT NULL,
	`corpo` text DEFAULT '' NOT NULL,
	`formato` text NOT NULL,
	`tom` text DEFAULT 'info' NOT NULL,
	`publico` text DEFAULT 'todos' NOT NULL,
	`destino` text DEFAULT '' NOT NULL,
	`rotulo` text DEFAULT '' NOT NULL,
	`imagem` text DEFAULT '' NOT NULL,
	`inicio_em` integer NOT NULL,
	`fim_em` integer,
	`ativo` integer DEFAULT 1 NOT NULL,
	`autor_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `comunicados_vigentes` ON `comunicados` (`ativo`,`inicio_em`);--> statement-breakpoint
CREATE TABLE `comunicados_vistos` (
	`comunicado_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`visto_em` integer NOT NULL,
	`fechado_em` integer,
	PRIMARY KEY(`comunicado_id`, `usuario_id`),
	FOREIGN KEY (`comunicado_id`) REFERENCES `comunicados`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `notas_equipe` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`autor_id` text NOT NULL,
	`corpo` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notas_equipe_usuario` ON `notas_equipe` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE TABLE `suspensoes` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`ate` integer NOT NULL,
	`motivo` text NOT NULL,
	`autor_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `mata_matas` (
	`mes` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`participantes` text NOT NULL,
	`criado_em` integer NOT NULL,
	`campeao_id` text
);
--> statement-breakpoint
CREATE TABLE `mata_votos` (
	`mes` text NOT NULL,
	`rodada` integer NOT NULL,
	`confronto` integer NOT NULL,
	`usuario_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`mes`, `rodada`, `confronto`, `usuario_id`),
	FOREIGN KEY (`mes`) REFERENCES `mata_matas`(`mes`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `mata_votos_contagem` ON `mata_votos` (`mes`,`rodada`,`confronto`,`titulo_id`);--> statement-breakpoint
CREATE TABLE `pedidos_anime` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`chave` text NOT NULL,
	`estado` text DEFAULT 'aberto' NOT NULL,
	`resposta` text DEFAULT '' NOT NULL,
	`titulo_id` text,
	`autor_id` text,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pedidos_anime_chave` ON `pedidos_anime` (`chave`);--> statement-breakpoint
CREATE INDEX `pedidos_anime_estado` ON `pedidos_anime` (`estado`,`criado_em`);--> statement-breakpoint
CREATE TABLE `pedidos_votos` (
	`pedido_id` text NOT NULL,
	`usuario_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`pedido_id`, `usuario_id`),
	FOREIGN KEY (`pedido_id`) REFERENCES `pedidos_anime`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `pedidos_votos_usuario` ON `pedidos_votos` (`usuario_id`);--> statement-breakpoint
CREATE TABLE `semana_votos` (
	`semana` text NOT NULL,
	`usuario_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`semana`, `usuario_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `semana_votos_titulo` ON `semana_votos` (`semana`,`titulo_id`);
--> statement-breakpoint
CREATE INDEX `publicacoes_autor` ON `publicacoes` (`autor_id`,`criado_em`);
--> statement-breakpoint
CREATE INDEX `respostas_criado` ON `respostas` (`criado_em`);
--> statement-breakpoint
CREATE INDEX `respostas_autor` ON `respostas` (`autor_id`,`criado_em`);
--> statement-breakpoint
CREATE INDEX `registros_alvo` ON `registros_moderacao` (`alvo_id`,`criado_em`);
--> statement-breakpoint
CREATE INDEX `sala_mensagens_criado` ON `sala_mensagens` (`criado_em`);
--> statement-breakpoint
CREATE INDEX `sala_mensagens_autor` ON `sala_mensagens` (`autor_id`,`criado_em`);
--> statement-breakpoint
CREATE INDEX `comentarios_episodio_criado` ON `comentarios_episodio` (`criado_em`);
--> statement-breakpoint
CREATE INDEX `recados_criado` ON `recados` (`criado_em`);
--> statement-breakpoint
CREATE INDEX `clube_mensagens_criado` ON `clube_mensagens` (`criado_em`);

--> statement-breakpoint
CREATE INDEX `lista_titulo` ON `lista` (`titulo_id`,`usuario_id`);
--> statement-breakpoint
CREATE INDEX `favoritos_titulo` ON `favoritos` (`titulo_id`,`usuario_id`);
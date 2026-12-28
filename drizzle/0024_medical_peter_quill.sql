CREATE TABLE `compartilhamentos` (
	`usuario_id` text NOT NULL,
	`titulo_id` text NOT NULL,
	`dia` text NOT NULL,
	PRIMARY KEY(`usuario_id`, `titulo_id`, `dia`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `marcos_usuario` (
	`usuario_id` text NOT NULL,
	`chave` text NOT NULL,
	`marco` integer NOT NULL,
	`atual` integer DEFAULT 0 NOT NULL,
	`criado_em` integer NOT NULL,
	`visto_em` integer,
	PRIMARY KEY(`usuario_id`, `chave`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `marcos_usuario_novos` ON `marcos_usuario` (`usuario_id`,`visto_em`);--> statement-breakpoint
CREATE TABLE `pontos_categoria` (
	`usuario_id` text NOT NULL,
	`categoria` text NOT NULL,
	`pontos` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`usuario_id`, `categoria`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tempo_episodio` (
	`usuario_id` text NOT NULL,
	`episodio_id` text NOT NULL,
	`segundos` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`usuario_id`, `episodio_id`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notificacoes_celebradas` ON `notificacoes` (`celebrada_em`);
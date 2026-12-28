CREATE TABLE `chat_contagem` (
	`usuario_id` text NOT NULL,
	`dia` text NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`usuario_id`, `dia`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `chat_silenciados` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`ate` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `configuracoes` (
	`chave` text PRIMARY KEY NOT NULL,
	`valor` text NOT NULL,
	`atualizado_em` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `falhas_site` (
	`codigo` text PRIMARY KEY NOT NULL,
	`detalhe` text DEFAULT '' NOT NULL,
	`quantidade` integer DEFAULT 1 NOT NULL,
	`ultima_em` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `imagem_partes` (
	`imagem_id` text NOT NULL,
	`parte` integer NOT NULL,
	`dados` text NOT NULL,
	PRIMARY KEY(`imagem_id`, `parte`),
	FOREIGN KEY (`imagem_id`) REFERENCES `chat_imagens`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tier_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`nome` text NOT NULL,
	`faixas` text NOT NULL,
	`publica` integer DEFAULT 1 NOT NULL,
	`destaque` integer DEFAULT 0 NOT NULL,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tier_lists_usuario` ON `tier_lists` (`usuario_id`,`atualizado_em`);--> statement-breakpoint
CREATE TABLE `verificacoes_idade` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`adulto` integer NOT NULL,
	`tentativas` integer DEFAULT 1 NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "verificacoes_idade_adulto" CHECK("verificacoes_idade"."adulto" IN (0,1))
);
--> statement-breakpoint
PRAGMA defer_foreign_keys=ON;--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_chat_imagens` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`chave` text NOT NULL,
	`mime` text NOT NULL,
	`tamanho` integer NOT NULL,
	`finalidade` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "chat_imagens_mime" CHECK("__new_chat_imagens"."mime" IN ('image/jpeg','image/png','image/webp','image/gif')),
	CONSTRAINT "chat_imagens_tamanho" CHECK("__new_chat_imagens"."tamanho" BETWEEN 1 AND 8388608),
	CONSTRAINT "chat_imagens_finalidade" CHECK("__new_chat_imagens"."finalidade" IN ('chat','avatar','banner'))
);
--> statement-breakpoint
INSERT INTO `__new_chat_imagens`("id", "usuario_id", "chave", "mime", "tamanho", "finalidade", "criado_em") SELECT "id", "usuario_id", "chave", "mime", "tamanho", "finalidade", "criado_em" FROM `chat_imagens`;--> statement-breakpoint
DROP TABLE `chat_imagens`;--> statement-breakpoint
ALTER TABLE `__new_chat_imagens` RENAME TO `chat_imagens`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `chat_imagens_chave_unique` ON `chat_imagens` (`chave`);--> statement-breakpoint
CREATE INDEX `chat_imagens_usuario_criado` ON `chat_imagens` (`usuario_id`,`criado_em`);--> statement-breakpoint
INSERT INTO `chat_contagem`(`usuario_id`,`dia`,`total`) SELECT `autor_id`,date(`criado_em`/1000-10800,'unixepoch'),count(*) FROM `chat_mensagens` WHERE `oculto`=0 GROUP BY 1,2;

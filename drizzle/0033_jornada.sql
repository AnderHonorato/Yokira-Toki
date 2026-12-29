CREATE TABLE `pagamentos` (
	`id` text PRIMARY KEY NOT NULL,
	`usuario_id` text NOT NULL,
	`plano` text NOT NULL,
	`estado` text NOT NULL,
	`dias` integer,
	`valor` integer,
	`autor_id` text,
	`criado_em` integer NOT NULL,
	`conferindo_em` integer,
	`resolvido_em` integer,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `pagamentos_pessoa` ON `pagamentos` (`usuario_id`,`criado_em`);--> statement-breakpoint
CREATE INDEX `pagamentos_estado` ON `pagamentos` (`estado`,`criado_em`);--> statement-breakpoint
ALTER TABLE `apoiadores` ADD `depois` integer DEFAULT 0 NOT NULL;
CREATE TABLE `apoiadores` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`desde` integer,
	`ate` integer,
	`avisou_em` integer,
	`autor_id` text,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `apoiadores_avisos` ON `apoiadores` (`avisou_em`);--> statement-breakpoint
CREATE TABLE `desafios_temporada` (
	`usuario_id` text NOT NULL,
	`temporada` text NOT NULL,
	`etapa` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `temporada`, `etapa`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `horarios` (
	`titulo_id` text PRIMARY KEY NOT NULL,
	`proximo_em` integer NOT NULL,
	`episodio` integer NOT NULL,
	`ultimo` integer,
	`atualizado_em` integer NOT NULL
);

CREATE TABLE `novidades_vistas` (
	`usuario_id` text NOT NULL,
	`versao` text NOT NULL,
	`visto_em` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `versao`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);

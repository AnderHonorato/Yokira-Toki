CREATE TABLE `presencas` (
	`usuario_id` text NOT NULL,
	`dia` text NOT NULL,
	`madrugada` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`usuario_id`, `dia`),
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `vitrine_perfil` (
	`usuario_id` text PRIMARY KEY NOT NULL,
	`modo` text DEFAULT 'manual' NOT NULL,
	`frase` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`usuario_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conquistas_destaques` (
	`usuario_id` text NOT NULL,
	`badge_id` text NOT NULL,
	`posicao` integer NOT NULL,
	PRIMARY KEY(`usuario_id`, `badge_id`),
	FOREIGN KEY (`usuario_id`,`badge_id`) REFERENCES `conquistas_usuario`(`usuario_id`,`badge_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "conquistas_destaques_posicao" CHECK("__new_conquistas_destaques"."posicao" BETWEEN 0 AND 4)
);
--> statement-breakpoint
INSERT INTO `__new_conquistas_destaques`("usuario_id", "badge_id", "posicao") SELECT "usuario_id", "badge_id", "posicao" FROM `conquistas_destaques`;--> statement-breakpoint
DROP TABLE `conquistas_destaques`;--> statement-breakpoint
ALTER TABLE `__new_conquistas_destaques` RENAME TO `conquistas_destaques`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `conquistas_destaques_usuario_id_posicao_unique` ON `conquistas_destaques` (`usuario_id`,`posicao`);
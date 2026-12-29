PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_midia` (
	`id` text PRIMARY KEY NOT NULL,
	`dono_id` text NOT NULL,
	`chave` text NOT NULL,
	`nome` text NOT NULL,
	`tipo` text NOT NULL,
	`mime` text NOT NULL,
	`tamanho` integer NOT NULL,
	`status` text NOT NULL,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL,
	FOREIGN KEY (`dono_id`) REFERENCES `usuarios`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "midia_tipo_valido" CHECK("__new_midia"."tipo" IN ('video','imagem')),
	CONSTRAINT "midia_mime_valido" CHECK("__new_midia"."mime" IN ('video/mp4','video/webm','image/png','image/jpeg','image/webp','image/avif')),
	CONSTRAINT "midia_tamanho_valido" CHECK("__new_midia"."tamanho" BETWEEN 1 AND 5368709120),
	CONSTRAINT "midia_status_valido" CHECK("__new_midia"."status" IN ('enviando','pronto','falhou'))
);
--> statement-breakpoint
INSERT INTO `__new_midia`("id", "dono_id", "chave", "nome", "tipo", "mime", "tamanho", "status", "criado_em", "atualizado_em") SELECT "id", "dono_id", "chave", "nome", "tipo", "mime", "tamanho", "status", "criado_em", "atualizado_em" FROM `midia`;--> statement-breakpoint
DROP TABLE `midia`;--> statement-breakpoint
ALTER TABLE `__new_midia` RENAME TO `midia`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `midia_chave_unique` ON `midia` (`chave`);--> statement-breakpoint
CREATE INDEX `midia_dono_status` ON `midia` (`dono_id`,`status`);
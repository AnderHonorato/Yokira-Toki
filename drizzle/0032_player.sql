CREATE TABLE `legendas_episodio` (
	`id` text PRIMARY KEY NOT NULL,
	`episodio_id` text NOT NULL,
	`nome` text NOT NULL,
	`corpo` text NOT NULL,
	`criado_em` integer NOT NULL,
	FOREIGN KEY (`episodio_id`) REFERENCES `episodios`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `legendas_episodio_lista` ON `legendas_episodio` (`episodio_id`,`criado_em`);--> statement-breakpoint
ALTER TABLE `episodio_fontes` ADD `audio` text DEFAULT '' NOT NULL;
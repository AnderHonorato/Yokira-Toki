CREATE TABLE `paginas_prontas` (
	`versao` text NOT NULL,
	`chave` text NOT NULL,
	`html` text NOT NULL,
	`cabecalhos` text NOT NULL,
	`criado_em` integer NOT NULL,
	PRIMARY KEY(`versao`, `chave`)
);

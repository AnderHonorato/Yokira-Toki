CREATE INDEX `presencas_dia` ON `presencas` (`dia`);--> statement-breakpoint
INSERT OR IGNORE INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0);
--> statement-breakpoint
CREATE TRIGGER `marca_sobreposicoes_conteudo_insert` AFTER INSERT ON `sobreposicoes_conteudo` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;
--> statement-breakpoint
CREATE TRIGGER `marca_sobreposicoes_conteudo_update` AFTER UPDATE ON `sobreposicoes_conteudo` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;
--> statement-breakpoint
CREATE TRIGGER `marca_sobreposicoes_conteudo_delete` AFTER DELETE ON `sobreposicoes_conteudo` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;
--> statement-breakpoint
CREATE TRIGGER `marca_catalogo_disponibilidade_insert` AFTER INSERT ON `catalogo_disponibilidade` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;
--> statement-breakpoint
CREATE TRIGGER `marca_catalogo_disponibilidade_update` AFTER UPDATE ON `catalogo_disponibilidade` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;
--> statement-breakpoint
CREATE TRIGGER `marca_catalogo_disponibilidade_delete` AFTER DELETE ON `catalogo_disponibilidade` BEGIN INSERT INTO `configuracoes`(`chave`,`valor`,`atualizado_em`) VALUES('acervo-marca',lower(hex(randomblob(8))),0) ON CONFLICT(`chave`) DO UPDATE SET `valor`=excluded.`valor`; END;

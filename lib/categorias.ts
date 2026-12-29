/** Categorias que têm emblema próprio. Cada uma é um objeto 3D em public/emblemas/cat-<id>-<etapa>. */
export type Categoria = { id: string; genero: string; cor: string; titulos: [string, string, string, string, string]; frase: string };
export const CATEGORIAS: readonly Categoria[] = [
 { id: 'acao', genero: 'Ação', cor: '#ff6a4a', titulos: ['Primeiro golpe', 'Sangue quente', 'Lâmina dupla', 'General de guerra', 'Deus da batalha'], frase: 'O aço canta para quem não recua' },
 { id: 'aventura', genero: 'Aventura', cor: '#38c9a0', titulos: ['Mochila pronta', 'Desbravador', 'Além do mapa', 'Capitão de rota', 'Rei dos horizontes'], frase: 'O norte é onde o coração aponta' },
 { id: 'sobrenatural', genero: 'Sobrenatural', cor: '#a78bff', titulos: ['Arrepio', 'Vidente', 'Médium', 'Senhor dos espíritos', 'Entre dois mundos'], frase: 'Há luzes que só alguns enxergam' },
 { id: 'comedia', genero: 'Comédia', cor: '#ffc93c', titulos: ['Riso frouxo', 'Piadista', 'Rei do timing', 'Dono do palco', 'Gargalhada eterna'], frase: 'Rir também é um superpoder' },
 { id: 'drama', genero: 'Drama', cor: '#5aa2ff', titulos: ['Olhos marejados', 'Coração aberto', 'Lenço na mão', 'Alma em cena', 'Oceano de lágrimas'], frase: 'Toda lágrima guarda uma história' },
 { id: 'fantasia', genero: 'Fantasia', cor: '#8b6dff', titulos: ['Aprendiz', 'Conjurador', 'Feiticeiro', 'Arquimago', 'Criador de mundos'], frase: 'A magia começa quando você acredita' },
 { id: 'psicologico', genero: 'Psicológico', cor: '#ff7ac0', titulos: ['Pulga atrás da orelha', 'Mente inquieta', 'Leitor de mentes', 'Labirinto', 'Além da razão'], frase: 'O maior labirinto mora em nós' },
 { id: 'scifi', genero: 'Sci-Fi', cor: '#38d6ff', titulos: ['Contagem regressiva', 'Em órbita', 'Piloto estelar', 'Comandante', 'Além do cosmos'], frase: 'O futuro é logo depois da lua' },
 { id: 'suspense', genero: 'Suspense', cor: '#ff9a3d', titulos: ['Tique-taque', 'Sem piscar', 'Nervos de aço', 'Contra o relógio', 'Senhor do tempo'], frase: 'Cada grão que cai muda tudo' },
 { id: 'romance', genero: 'Romance', cor: '#ff5f8f', titulos: ['Borboletas', 'Primeiro amor', 'Apaixonado', 'Alma gêmea', 'Amor eterno'], frase: 'Dois olhares e o mundo inteiro para' },
 { id: 'cotidiano', genero: 'Slice of Life', cor: '#8fd46a', titulos: ['Chá da tarde', 'Dia tranquilo', 'Boa companhia', 'Mestre da calma', 'Paz de espírito'], frase: 'A felicidade cabe numa xícara' },
 { id: 'misterio', genero: 'Mistério', cor: '#6f83ff', titulos: ['Primeira pista', 'Investigador', 'Detetive', 'Caso encerrado', 'Nada escapa'], frase: 'Toda porta trancada pede uma pergunta' },
 { id: 'esporte', genero: 'Esporte', cor: '#4fd36b', titulos: ['Aquecendo', 'Titular', 'Artilheiro', 'Campeão', 'Lenda do estádio'], frase: 'A vitória nasce no treino de ontem' },
 { id: 'terror', genero: 'Terror', cor: '#e2344e', titulos: ['Luz acesa', 'Coragem', 'Sem medo', 'Pesadelo vivo', 'Rei da meia-noite'], frase: 'O escuro também tem medo de você' },
];
/** Cada etapa custa cerca de três vezes a anterior: a primeira pede uns 13 episódios, a última é para poucos. */
export const METAS_CATEGORIA = [150, 600, 2000, 5500, 12000] as const;
/** Valor de cada ação. Um anime de três categorias divide os pontos entre as três. */
export const PONTOS_CATEGORIA = { minuto: 1, episodio: 10, externo: 4, reassistir: 8, favorito: 15, nota: 10, comentario: 8, compartilhar: 6 } as const;
/** Travas contra pontos fáceis: o que passar disso continua valendo para a pessoa, só não pontua. */
export const LIMITES_CATEGORIA = { reassistir: 3, externosPorDia: 6, compartilhar: 5 } as const;
export const MARCOS = [25, 50, 75] as const;
const chave = (g: string) => g.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const porGenero = new Map(CATEGORIAS.map(c => [chave(c.genero), c.id]));
for (const [nome, id] of [['ficcao cientifica', 'scifi'], ['cotidiano', 'cotidiano'], ['esportes', 'esporte'], ['horror', 'terror'], ['thriller', 'suspense']]) porGenero.set(nome, id);
export const categoriasDoTitulo = (generos: readonly string[]) => [...new Set(generos.flatMap(g => porGenero.get(chave(g)) ?? []))];
/** Um marco avisado para a pessoa: quanto do caminho até o próximo emblema (ou nível) já foi feito. */
export type Marco = { chave: string; marco: number; atual: number };

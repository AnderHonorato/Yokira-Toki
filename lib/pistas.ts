import { PISTAS_TRAILERS } from './pistas-trailers';
/** Outros nomes e trailers oficiais dos títulos que vêm com o site. O que a equipe preencher no editor vale mais. */
export const FICHAS: Record<string, { nomes: string; trailer?: string }> = {
 bleach: { nomes: 'Bleach: Sennen Kessen-hen, Bleach TYBW, Guerra Sangrenta dos Mil Anos', trailer: 'fzR82oXbjnY' },
 'one-piece': { nomes: 'OP, Wan Pisu' },
 frieren: { nomes: 'Sousou no Frieren, Frieren e a Jornada para o Além, Frieren at the Funeral', trailer: 'tR8YH0G67Rk' },
 naruto: { nomes: 'Naruto Clássico', trailer: '-G9BqkgZXRA' },
 'fullmetal-alchemist': { nomes: 'Hagane no Renkinjutsushi, Fullmetal Alchemist: Brotherhood, FMA, FMAB, Hagaren', trailer: '1ac3_YdSSy0' },
 'steins-gate': { nomes: 'Steins Gate, Shutainzu Geto', trailer: '27OZc-ku6is' },
 'hunter-x-hunter': { nomes: 'HxH, Hunter Hunter, Hunter × Hunter 2011', trailer: 'd6kBeJjTGnY' },
 'vinland-saga': { nomes: 'Vinrando Saga', trailer: '5xqEp7R9SYM' },
 'cowboy-bebop': { nomes: 'Kauboi Bibappu', trailer: 'OhNwckCLzis' },
 'your-name': { nomes: 'Kimi no Na wa, Seu Nome, Your Name', trailer: 'k4xGqY5IDBE' },
 'a-viagem-de-chihiro': { nomes: 'Sen to Chihiro no Kamikakushi, Spirited Away', trailer: 'ByXuk9QqQkk' },
 'violet-evergarden': { nomes: 'Vaioretto Evagaden', trailer: '_grmduuECm4' },
 'cyberpunk-edgerunners': { nomes: 'Cyberpunk Mercenários', trailer: 'ax5YUmkWf_Y' },
 'diarios-de-uma-apotecaria': { nomes: 'Kusuriya no Hitorigoto, The Apothecary Diaries, Drugstore Soliloquy', trailer: 'oyHqh8ue4zw' },
 'a-voz-do-silencio': { nomes: 'Koe no Katachi, A Silent Voice, The Shape of Voice', trailer: 'Sy4bPCuzfiQ' },
 'mob-psycho-100': { nomes: 'Mobu Saiko, Mob Psycho 100 II, Mob Psycho 100 III', trailer: 'mV39saBlBLI' },
 'jujutsu-kaisen': { nomes: 'JJK, Batalha de Feiticeiros, Jujutsu Kaisen 2nd Season', trailer: 'RIyb52EMx8c' },
 haikyu: { nomes: 'Haikyuu, Haikyuu 2nd Season, To the Top', trailer: '9kLRkH9zC5k' },
 'chainsaw-man-reze': { nomes: 'Chainsaw Man Reze-hen, Chainsaw Man The Movie Reze Arc, O Homem da Motosserra', trailer: 'pv8A7eubPQQ' },
 monster: { nomes: 'Naoki Urasawa Monster' },
};
/** Completa a ficha sem passar por cima do que já existe. */
export function completarFicha<T extends { slug: string; nomes?: string; trailer?: string }>(t: T): T {
 const f = FICHAS[t.slug]; if (!f) return t;
 return { ...t, nomes: t.nomes || f.nomes, ...(t.trailer || f.trailer ? { trailer: t.trailer || `https://www.youtube.com/watch?v=${f.trailer}` } : {}) };
}

/**
 * Pistas para achar um anime pela descrição. Cada pedaço entre vírgulas é uma pista inteira: quanto mais
 * palavras da pessoa caem na mesma, mais certo é o palpite. Os mais procurados vêm primeiro e ganham o empate.
 * Quem tem `slug` está no acervo; os outros viram sugestão de pedido.
 */
export const PISTAS: { nome: string; slug?: string; pistas: string }[] = [
 { nome: 'Naruto', slug: 'naruto', pistas: 'personagem menino de cabelo loiro espetado e roupa laranja, ninja que quer ser hokage, raposa de nove caudas dentro dele, bandana na testa, vila da folha, riscos no rosto como bigode, clone das sombras, rasengan, sasuke de cabelo preto e olho vermelho sharingan, sakura de cabelo rosa, professor de mascara e cabelo prata, orfao rejeitado, ramen' },
 { nome: 'One Piece', slug: 'one-piece', pistas: 'pirata que estica borracha, chapeu de palha, corpo de borracha, navio mar tesouro, fruta do diabo poderes, espadachim de cabelo verde tres espadas, cozinheiro loiro que chuta, rena que fala, muitos episodios longo, rei dos piratas' },
 { nome: 'Bleach', slug: 'bleach', pistas: 'personagem de cabelo laranja com espada gigante, ceifador de almas shinigami, espirito monstro hollow, kimono preto, bankai, mascara de osso, sociedade das almas' },
 { nome: 'Dragon Ball Z', pistas: 'cabelo loiro espetado quando se transforma, super saiyajin, esferas do dragao sete, goku roupa laranja, kamehameha poder pela mao, luta e grito, rabo de macaco, principe orgulhoso de armadura' },
 { nome: 'Demon Slayer', slug: 'demon-slayer', pistas: 'cacador de demonios com espada, irma que virou demonio com bambu na boca, brinco de carta cicatriz na testa, menino de cabelo loiro medroso que dorme e luta trovao, cabeca de javali, respiracao da agua, kimono xadrez verde, trem' },
 { nome: 'Attack on Titan', slug: 'attack-on-titan', pistas: 'gigantes que comem gente, muralha, titas, humanidade presa, soldado com equipamento que voa por cabos, menino que vira tita, garota de cachecol vermelho, baixinho limpador muito forte' },
 { nome: 'Death Note', slug: 'death-note', pistas: 'caderno que mata quem tem o nome escrito, deus da morte que come maca, detetive que senta estranho e come doce, estudante genio, policial investigacao' },
 { nome: 'Jujutsu Kaisen', slug: 'jujutsu-kaisen', pistas: 'homem de cabelo branco com venda nos olhos, professor de olho azul vendado muito forte, menino de cabelo rosa que comeu um dedo, maldicao feiticeiro, rei das maldicoes, escola de feitico' },
 { nome: 'Chainsaw Man: O Filme — Arco da Reze', slug: 'chainsaw-man-reze', pistas: 'motosserra na cabeca, homem com serra no braco, cachorro motosserra, demonio cacador, menina bomba explosao, menino loiro pobre de dente afiado, muito sangue' },
 { nome: 'My Hero Academia', slug: 'my-hero-academia', pistas: 'escola de herois, menino de cabelo verde que chora, super poder individualidade, loiro explosivo bravo, heroi loiro musculoso que sorri, metade cabelo branco metade vermelho fogo e gelo' },
 { nome: 'Fullmetal Alchemist: Brotherhood', slug: 'fullmetal-alchemist', pistas: 'irmaos alquimia, armadura vazia irmao, menino baixinho de cabelo loiro com tranca e braco de metal, pedra filosofal, perdeu o corpo tentando reviver a mae, militares' },
 { nome: 'Hunter x Hunter', slug: 'hunter-x-hunter', pistas: 'menino de cabelo espetado verde com vara de pesca procura o pai, amigo de cabelo branco assassino, exame de cacador, palhaco magico perigoso, loiro de correntes e olho vermelho, formigas quimera, nen' },
 { nome: 'Frieren', slug: 'frieren', pistas: 'elfa de cabelo branco, maga elfa que vive muito, viagem depois de derrotar o rei demonio, heroi que morreu velho, aprendiz de cabelo roxo, triste e calmo, flores, saudade' },
 { nome: 'Spy x Family', slug: 'spy-x-family', pistas: 'familia falsa, espiao pai loiro, menina de cabelo rosa que le mente, mae assassina de cabelo preto, cachorro que ve o futuro, escola' },
 { nome: 'Tokyo Ghoul', pistas: 'menino de cabelo branco com mascara e tapa olho, come carne humana, ghoul, cafe, um olho vermelho, tentaculos nas costas' },
 { nome: 'Sword Art Online', slug: 'sword-art-online', pistas: 'preso em jogo online realidade virtual, duas espadas roupa preta, morre no jogo morre de verdade, menina de cabelo laranja espada' },
 { nome: 'Pokémon', pistas: 'rato amarelo eletrico, menino de bone que captura monstrinhos, bolinha que guarda bicho, equipe rocket, ginasio insignia' },
 { nome: 'Sailor Moon', pistas: 'garota de cabelo loiro com dois coques, uniforme de marinheiro magica, lua, gata preta que fala, transformacao, mascara e rosa' },
 { nome: 'Cavaleiros do Zodíaco', pistas: 'armadura de signo, cavaleiro de bronze, constelacao, meteoro de pegaso, doze casas, deusa atena, corrente' },
 { nome: 'Yu-Gi-Oh!', pistas: 'jogo de cartas duelo monstros, cabelo espetado loiro roxo e preto, piramide no pescoco, farao, dragao branco' },
 { nome: 'Inuyasha', pistas: 'meio demonio cachorro de cabelo branco e kimono vermelho, menina cai no poco e volta no tempo, joia de quatro almas, orelha de cachorro' },
 { nome: 'Fairy Tail', pistas: 'guilda de magos, menino de cabelo rosa com cachecol e fogo, dragao, gato azul que voa, loira de chaves magicas, ruiva de armadura' },
 { nome: 'Black Clover', slug: 'black-clover', pistas: 'menino sem magia que grita, trevo de cinco folhas, livro grimorio, espada enorme, cabelo cinza orfao, rei mago' },
 { nome: 'One-Punch Man', slug: 'one-punch-man', pistas: 'careca que vence com um soco, heroi entediado, capa branca roupa amarela, ciborgue loiro discipulo' },
 { nome: 'Mob Psycho 100', slug: 'mob-psycho-100', pistas: 'menino de cabelo tigela preto com poder psiquico, vidente falso mestre, exorcista enganador, explode de emocao em porcentagem, espirito verde' },
 { nome: 'Haikyu!!', slug: 'haikyu', pistas: 'volei escola, baixinho de cabelo laranja que pula alto, levantador serio, time de esporte, corvos quadra' },
 { nome: 'Blue Lock', slug: 'blue-lock', pistas: 'futebol atacante egoista, prisao de treino, trezentos jogadores, chuteira gol' },
 { nome: 'Kuroko no Basket', slug: 'kuroko-no-basket', pistas: 'basquete, jogador invisivel de cabelo azul, geracao dos milagres' },
 { nome: 'Slam Dunk', pistas: 'basquete antigo, delinquente ruivo alto, joga para impressionar a garota' },
 { nome: 'Your Name', slug: 'your-name', pistas: 'troca de corpo menino e menina, cometa, filme romance que faz chorar, fita vermelha no cabelo, cidade e interior, esquecer o nome' },
 { nome: 'A Viagem de Chihiro', slug: 'a-viagem-de-chihiro', pistas: 'pais que viram porco, casa de banho de espiritos, fantasma de mascara branca sem rosto, bruxa velha cabeca grande, menino que vira dragao branco, menina perdida em outro mundo, filme ghibli, trem na agua' },
 { nome: 'Meu Amigo Totoro', pistas: 'bicho gigante cinza peludo da floresta, onibus gato, duas irmas no interior, filme ghibli, guarda chuva na chuva' },
 { nome: 'O Castelo Animado', pistas: 'castelo que anda, menina que vira velha, mago loiro bonito, espantalho, fogo que fala, filme ghibli' },
 { nome: 'Princesa Mononoke', pistas: 'menina criada por lobos, espirito da floresta, javali gigante, cervo, filme ghibli natureza' },
 { nome: 'A Voz do Silêncio', slug: 'a-voz-do-silencio', pistas: 'menina surda, bullying escola, arrependimento, lingua de sinais, filme que faz chorar, aparelho auditivo, x no rosto das pessoas' },
 { nome: 'Violet Evergarden', slug: 'violet-evergarden', pistas: 'garota de cabelo loiro que escreve cartas, bracos de metal, ex soldado, aprender o que e amor, faz chorar muito, maquina de escrever, broche verde' },
 { nome: 'Your Lie in April', slug: 'your-lie-in-april', pistas: 'pianista e violinista, garota loira que toca violino doente, musica classica, faz chorar, menino que nao ouve o piano' },
 { nome: 'Steins;Gate', slug: 'steins-gate', pistas: 'viagem no tempo, micro-ondas telefone que manda mensagem para o passado, cientista maluco de jaleco, garota ruiva genio, laboratorio, banana gelatina' },
 { nome: 'Re:Zero', slug: 're-zero', pistas: 'morre e volta no tempo, outro mundo isekai, menino de agasalho, empregada de cabelo azul gemea rosa, meio elfa de cabelo prata' },
 { nome: 'That Time I Got Reincarnated as a Slime', slug: 'tensura', pistas: 'reencarna como slime gosma azul, outro mundo isekai, constroi cidade de monstros, engole poderes' },
 { nome: 'Solo Leveling', slug: 'solo-leveling', pistas: 'cacador fraco que sobe de nivel sozinho, exercito de sombras, portal masmorra, adagas, homem de cabelo preto olho azul' },
 { nome: 'Vinland Saga', slug: 'vinland-saga', pistas: 'viking, vinganca pelo pai, garoto loiro com duas adagas, guerra inglaterra navio, fazenda escravo' },
 { nome: 'Cowboy Bebop', slug: 'cowboy-bebop', pistas: 'cacadores de recompensa no espaco, jazz, nave, homem de terno azul e cabelo volumoso, cachorro corgi, garota ruiva hacker, futuro' },
 { nome: 'Cyberpunk: Edgerunners', slug: 'cyberpunk-edgerunners', pistas: 'futuro com implantes no corpo, cidade neon, menino de jaqueta amarela, garota de cabelo branco colorido, enlouquece com maquinas, lua, hacker' },
 { nome: 'Evangelion', slug: 'neon-genesis-evangelion', pistas: 'menino piloto de robo gigante roxo, garota de cabelo azul curto e olho vermelho, anjos atacam, pai frio, ruiva brava, fim do mundo psicologico' },
 { nome: 'Code Geass', pistas: 'principe com poder de dar ordem pelo olho, mascara preta, robo rebelde, garota de cabelo verde pizza, xadrez estrategista' },
 { nome: 'Monster', slug: 'monster', pistas: 'medico que salva um menino que vira assassino, serial killer loiro, alemanha, suspense investigacao, cirurgiao foge da policia' },
 { nome: 'Diários de uma Apotecária', slug: 'diarios-de-uma-apotecaria', pistas: 'garota que testa veneno, palacio imperador china antiga, remedio boticaria, homem bonito que ela despreza, sardas no rosto, misterio na corte, cabelo verde' },
 { nome: 'Oshi no Ko', slug: 'oshi-no-ko', pistas: 'idol cantora de olho de estrela, renasce como filho da idol, bastidores da fama, cabelo roxo, vinganca' },
 { nome: 'Dandadan', slug: 'dandadan', pistas: 'alien e fantasma, avo turbo, menino nerd e garota que cre em espirito, perdeu as bolas' },
 { nome: 'JoJo’s Bizarre Adventure', pistas: 'poses estranhas, homens musculosos, vampiro loiro, espirito que luta stand, familia com marca de estrela' },
 { nome: 'Yu Yu Hakusho', pistas: 'garoto que morre salvando crianca e vira detetive espiritual, tiro de energia pelo dedo, torneio das trevas, cabelo vermelho rosa chicote' },
 { nome: 'Samurai X', pistas: 'samurai ruivo com cicatriz em cruz no rosto, espada de lamina invertida, nao mata mais, era meiji' },
 { nome: 'Toradora!', slug: 'toradora', pistas: 'baixinha brava com espada de madeira, garoto com cara de mau que limpa, romance escolar comedia' },
 { nome: 'Kaguya-sama: Love is War', slug: 'kaguya-sama', pistas: 'dois genios que nao querem se declarar, conselho estudantil, romance comedia, olho vermelho cabelo preto' },
 { nome: 'Dr. Stone', slug: 'dr-stone', pistas: 'mundo inteiro virou pedra, ciencia reconstruir a civilizacao, cabelo verde e branco para cima, cientista' },
 { nome: 'The Promised Neverland', slug: 'the-promised-neverland', pistas: 'orfanato onde criancas viram comida de demonio, fuga, menina de cabelo laranja, numero no pescoco' },
 { nome: 'Made in Abyss', slug: 'made-in-abyss', pistas: 'buraco gigante no chao, menina loira de oculos exploradora e menino robo, fofo mas pesado' },
 { nome: 'Digimon Adventure', pistas: 'criancas em mundo digital com monstros, menino de oculos na cabeca, dinossauro que evolui, acampamento' },
 { nome: 'Sakura Card Captors', pistas: 'menina que captura cartas magicas, bichinho amarelo com asas, baculo, roupas fofas' },
];
// Os que entraram com o próprio lote de pistas.
PISTAS.push(...PISTAS_TRAILERS.map(([nome, slug, pistas]) => ({ nome, slug, pistas })));

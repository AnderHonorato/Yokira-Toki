import { obterConquista, type RaridadeConquista } from './conquistas';

export type TipoRecompensaPerfil = 'capa' | 'borda' | 'moldura' | 'aura' | 'tema' | 'nome' | 'chat';
export type VisualPerfil = { capa: string; moldura: string; aura: string; tema?: string; borda?: string; nome?: string; chat?: string };
export const TIPOS_VISUAL = ['capa', 'moldura', 'aura', 'tema', 'borda', 'nome', 'chat'] as const;
export type RecompensaPerfil = {
 id: string; tipo: TipoRecompensaPerfil; nome: string; descricao: string;
 raridade: RaridadeConquista; conquista?: string; nivel?: number; temporada?: 'T1' | 'T2' | 'T3' | 'T4'; apoiador?: boolean; yokira?: boolean; imagem?: string; cores?: [string, string];
};
export type ItemInventarioPerfil = RecompensaPerfil & { liberada: boolean };
export const visualPerfilPadrao: VisualPerfil = { capa: 'origem', moldura: 'essencial', aura: 'brisa', tema: 'nivel', borda: 'nenhuma', nome: 'simples', chat: 'discreto' };
const arte = (nome: string) => `/arte/cenarios/${nome}.webp`;
const LISTA: readonly RecompensaPerfil[] = [
 {id:'origem',tipo:'capa',nome:'Obsidiana',descricao:'A identidade escura do Yokira.',raridade:'comum'},
 {id:'pessoal',tipo:'capa',nome:'Minha imagem',descricao:'Use a capa enviada por você.',raridade:'comum'},
 {id:'sakura',tipo:'capa',nome:'Sakura ao luar',descricao:'Desbloqueie Sua jornada começa.',raridade:'comum',conquista:'boas-vindas',imagem:arte('01-sakura-luar')},
 {id:'neon',tipo:'capa',nome:'Metrópole neon',descricao:'Desbloqueie Sua voz na comunidade.',raridade:'rara',conquista:'primeira-publicacao',imagem:arte('02-metropole-chuva')},
 {id:'astral',tipo:'capa',nome:'Observatório astral',descricao:'Alcance o nível 20.',raridade:'epica',nivel:20,imagem:arte('08-observatorio-astral')},
 {id:'amanhecer',tipo:'capa',nome:'Dragões do amanhecer',descricao:'Desbloqueie Presença lendária.',raridade:'lendaria',conquista:'presenca-lendaria',imagem:arte('10-dragoes-do-amanhecer')},
 {id:'nenhuma',tipo:'borda',nome:'Sem borda',descricao:'A capa livre.',raridade:'comum'},
 {id:'fio',tipo:'borda',nome:'Fio de prata',descricao:'Alcance o nível 2.',raridade:'comum',nivel:2},
 {id:'sakura',tipo:'borda',nome:'Jardim de sakura',descricao:'Desbloqueie Primeiro vínculo.',raridade:'rara',conquista:'primeiro-vinculo'},
 {id:'gelo',tipo:'borda',nome:'Gelo eterno',descricao:'Alcance o nível 12.',raridade:'rara',nivel:12},
 {id:'samurai',tipo:'borda',nome:'Lâmina rubra',descricao:'Desbloqueie Primeiro desafio.',raridade:'rara',conquista:'primeiro-jogo'},
 {id:'ametista',tipo:'borda',nome:'Gruta de ametista',descricao:'Alcance o nível 25.',raridade:'epica',nivel:25},
 {id:'dragao',tipo:'borda',nome:'Garras de jade',descricao:'Alcance o nível 40.',raridade:'epica',nivel:40},
 {id:'imperial',tipo:'borda',nome:'Coroa imperial',descricao:'Desbloqueie Presença lendária.',raridade:'lendaria',conquista:'presenca-lendaria'},
 {id:'cosmos',tipo:'borda',nome:'Estrela cadente',descricao:'Alcance o nível 80.',raridade:'lendaria',nivel:80},
 {id:'infinita',tipo:'borda',nome:'Asas do infinito',descricao:'Alcance o nível 150.',raridade:'mitica',nivel:150},
 {id:'inverno',tipo:'borda',nome:'Cristais de inverno',descricao:'Desafio da temporada de inverno.',raridade:'epica',temporada:'T1'},
 {id:'primavera',tipo:'borda',nome:'Jardim da primavera',descricao:'Desafio da temporada de primavera.',raridade:'epica',temporada:'T2'},
 {id:'verao',tipo:'borda',nome:'Sol de verão',descricao:'Desafio da temporada de verão.',raridade:'epica',temporada:'T3'},
 {id:'outono',tipo:'borda',nome:'Folhas de outono',descricao:'Desafio da temporada de outono.',raridade:'epica',temporada:'T4'},
 {id:'apoiador',tipo:'borda',nome:'Coração alado',descricao:'Para quem apoia o site.',raridade:'lendaria',apoiador:true},
 {id:'yokira',tipo:'borda',nome:'Veneno',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'essencial',tipo:'moldura',nome:'Essencial',descricao:'Acabamento original do perfil.',raridade:'comum'},
 {id:'cristal',tipo:'moldura',nome:'Cristal',descricao:'Alcance o nível 5.',raridade:'comum',nivel:5},
 {id:'ametista',tipo:'moldura',nome:'Ametista',descricao:'Alcance o nível 10.',raridade:'rara',nivel:10},
 {id:'prisma',tipo:'moldura',nome:'Prisma',descricao:'Desbloqueie Uma coleção só sua.',raridade:'rara',conquista:'primeira-colecao'},
 {id:'vinculo',tipo:'moldura',nome:'Laço estelar',descricao:'Desbloqueie Primeiro vínculo.',raridade:'rara',conquista:'primeiro-vinculo'},
 {id:'soberana',tipo:'moldura',nome:'Soberana',descricao:'Alcance o nível 20.',raridade:'epica',nivel:20},
 {id:'dragao',tipo:'moldura',nome:'Dragão',descricao:'Alcance o nível 35.',raridade:'epica',nivel:35},
 {id:'eterna',tipo:'moldura',nome:'Eterna',descricao:'Alcance o nível 50.',raridade:'lendaria',nivel:50},
 {id:'jade',tipo:'moldura',nome:'Jade celeste',descricao:'Alcance o nível 75.',raridade:'lendaria',nivel:75},
 {id:'infinita',tipo:'moldura',nome:'Infinita',descricao:'Alcance o nível 150.',raridade:'mitica',nivel:150},
 {id:'apoiador',tipo:'moldura',nome:'Coração alado',descricao:'Para quem apoia o site.',raridade:'lendaria',apoiador:true},
 {id:'yokira',tipo:'moldura',nome:'Veneno',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'nivel',tipo:'tema',nome:'Do seu nível',descricao:'As cores acompanham sua evolução.',raridade:'comum'},
 {id:'sakura',tipo:'tema',nome:'Sakura',descricao:'Alcance o nível 3.',raridade:'comum',nivel:3,cores:['#ff8fb8','#ffd0e2']},
 {id:'oceano',tipo:'tema',nome:'Oceano',descricao:'Alcance o nível 8.',raridade:'comum',nivel:8,cores:['#3fc4e8','#3b6cff']},
 {id:'floresta',tipo:'tema',nome:'Floresta',descricao:'Alcance o nível 15.',raridade:'rara',nivel:15,cores:['#5fd89a','#c7f06a']},
 {id:'crepusculo',tipo:'tema',nome:'Crepúsculo',descricao:'Alcance o nível 25.',raridade:'rara',nivel:25,cores:['#ff8a5c','#b266ff']},
 {id:'rubi',tipo:'tema',nome:'Rubi',descricao:'Alcance o nível 40.',raridade:'epica',nivel:40,cores:['#ff4d6a','#ffb35c']},
 {id:'ouro',tipo:'tema',nome:'Ouro real',descricao:'Alcance o nível 60.',raridade:'epica',nivel:60,cores:['#ffcf5c','#fff0b0']},
 {id:'cosmos',tipo:'tema',nome:'Cosmos',descricao:'Alcance o nível 100.',raridade:'lendaria',nivel:100,cores:['#a98bff','#5ce0ff']},
 {id:'apoiador',tipo:'tema',nome:'Coral',descricao:'Para quem apoia o site.',raridade:'lendaria',apoiador:true,cores:['#ff8fc0','#ff9a4d']},
 {id:'yokira',tipo:'tema',nome:'Veneno',descricao:'Plano Yokira.',raridade:'mitica',yokira:true,cores:['#b06bff','#4dff62']},
 {id:'simples',tipo:'nome',nome:'Simples',descricao:'Seu nome sem efeito.',raridade:'comum'},
 {id:'brisa',tipo:'nome',nome:'Reflexo',descricao:'Alcance o nível 30.',raridade:'rara',nivel:30},
 {id:'infinito',tipo:'nome',nome:'Aurora',descricao:'Alcance o nível 100.',raridade:'lendaria',nivel:100},
 {id:'veneno',tipo:'nome',nome:'Veneno',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'chama',tipo:'nome',nome:'Chama viva',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'neon',tipo:'nome',nome:'Neon',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'holograma',tipo:'nome',nome:'Holograma',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'discreto',tipo:'chat',nome:'Sem destaque',descricao:'Só o seu nome.',raridade:'comum'},
 {id:'nome',tipo:'chat',nome:'Nome animado',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'frase',tipo:'chat',nome:'Nome e frase',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'emblema',tipo:'chat',nome:'Nome e emblema',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'balao',tipo:'chat',nome:'Balão de veneno',descricao:'Plano Yokira.',raridade:'mitica',yokira:true},
 {id:'brisa',tipo:'aura',nome:'Brisa',descricao:'Movimento discreto de luz.',raridade:'comum'},
 {id:'orbitas',tipo:'aura',nome:'Órbitas',descricao:'Desbloqueie Primeiro desafio.',raridade:'rara',conquista:'primeiro-jogo'},
 {id:'constelacao',tipo:'aura',nome:'Constelação',descricao:'Desbloqueie A casa é sua.',raridade:'epica',conquista:'anfitriao'},
 {id:'aurora',tipo:'aura',nome:'Aurora lendária',descricao:'Desbloqueie Presença lendária.',raridade:'lendaria',conquista:'presenca-lendaria'},
];
/** O nome do emblema vem da própria conquista: renomear lá corrige aqui. */
export const recompensasPerfil: readonly RecompensaPerfil[] = LISTA.map(item => item.conquista ? { ...item, descricao: `Desbloqueie ${obterConquista(item.conquista)!.titulo}.` } : item);
export function recompensaPerfil(tipo: TipoRecompensaPerfil, id: string) {
 return recompensasPerfil.find(item => item.tipo === tipo && item.id === id);
}
/** Fallback de apresentação; a autorização para equipar pertence ao servidor. */
export function visualDoPerfil(perfil: { visual?: VisualPerfil; banner?: string }): VisualPerfil {
 const entrada=perfil.visual || {...visualPerfilPadrao,capa:perfil.banner?'pessoal':'origem'};
 return Object.fromEntries(TIPOS_VISUAL.map(tipo=>[tipo,entrada[tipo]&&recompensaPerfil(tipo,entrada[tipo])?entrada[tipo]:visualPerfilPadrao[tipo]])) as VisualPerfil;
}
/** Para listas com muita gente: tira do visual salvo o que depende de um plano que já acabou. */
export function visualComPlano(tipo: TipoRecompensaPerfil, id: string | null | undefined, plano: string | null | undefined) {
 const item = id ? recompensaPerfil(tipo, id) : undefined;
 return !item || (item.yokira && plano !== 'yokira') || (item.apoiador && !plano) ? visualPerfilPadrao[tipo]! : item.id;
}
/** Cores do tema escolhido; sem tema próprio, valem as do nível. */
export function coresTema(id?: string) {
 const cores = id ? recompensaPerfil('tema', id)?.cores : undefined;
 return cores ? { '--perfil-cor': cores[0], '--perfil-apoio': cores[1] } as Record<string, string> : undefined;
}

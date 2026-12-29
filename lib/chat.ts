import type {PessoaSocial} from './social';
import type {ReacaoMensagem} from './comunidade';
export type ConviteChat={id:string;titulo:string;participantes:number;capacidade:number;trancada:boolean;encerrada:boolean;participante:boolean};
export type MensagemChat={id:string;corpo:string;criadoEm:number;autor:PessoaSocial&{moldura?:string;progresso?:number;papel?:string;premium?:boolean;destaque?:{tipo:string;efeito:string;frase?:string;badgeId?:string}};imagem:string|null;sala:ConviteChat|null;spoiler?:boolean;resposta?:{id:string;nome:string;corpo:string;spoiler:boolean}|null;reacoes?:ReacaoMensagem[]};
/** Aviso do sistema: um resumo por pessoa do que ela ganhou em sequência. `badgeId` é o emblema mais raro e `mais`, quantos vieram junto. */
export type AnuncioChat={id:string;criadoEm:number;autor:MensagemChat['autor'];nivel:number|null;badgeId:string|null;mais:number};
/** Nada mudou desde a última consulta: só quem está digitando. */
export type ChatIgual={igual:true;servidorEm:number;digitando:{nomes:string[];total:number}};
export type PainelChat={mais?:boolean;marca?:string;anuncios?:AnuncioChat[];mensagens:MensagemChat[];servidorEm:number;digitando?:{nomes:string[];total:number};regras?:Omit<RegrasChat,'palavras'>;equipe?:boolean;hoje?:number};
export type RegrasChat={duracaoHoras:number;lento:number;fechado:boolean;aviso:string;palavras:string[]};
/** Um dia: cada mensagem some 24 horas depois do próprio envio. */
export const REGRAS_PADRAO:RegrasChat={duracaoHoras:24,lento:0,fechado:false,aviso:'',palavras:[]};
export const DURACOES_CHAT=[{horas:12,nome:'12 horas'},{horas:24,nome:'1 dia'},{horas:72,nome:'3 dias'},{horas:168,nome:'7 dias'},{horas:720,nome:'30 dias'},{horas:0,nome:'Não apagar'}] as const;

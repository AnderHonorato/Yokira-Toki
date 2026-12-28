import type {PessoaSocial} from './social';
export type ConviteChat={id:string;titulo:string;participantes:number;capacidade:number;trancada:boolean;encerrada:boolean;participante:boolean};
export type MensagemChat={id:string;corpo:string;criadoEm:number;autor:PessoaSocial&{moldura?:string;progresso?:number};imagem:string|null;sala:ConviteChat|null};
/** Aviso do sistema: aparece quando a pessoa abre o baú. `mais` conta os outros prêmios do mesmo momento. */
export type AnuncioChat={id:string;criadoEm:number;autor:MensagemChat['autor'];nivel:number|null;badgeId:string|null;mais:number};
export type PainelChat={anuncios?:AnuncioChat[];mensagens:MensagemChat[];servidorEm:number;digitando?:{nomes:string[];total:number}};

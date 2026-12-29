/**
 * Códigos que qualquer pessoa consegue ler e repetir: LUGAR-NÚMERO.
 * 1 = a tela tropeçou · 2 = sem internet · 3 = o servidor não respondeu · 4 = muita coisa de uma vez.
 */
export const AREAS = {
 acervo: 'O acervo', anime: 'A página deste anime', player: 'O player', inicio: 'Esta parte do início', perfil: 'O perfil', emblemas: 'A sua coleção de emblemas',
 mural: 'O mural', chat: 'O chat', comunidade: 'A comunidade', agenda: 'A agenda', jogos: 'A área de jogos', listas: 'A sua lista', colecoes: 'As coleções', clubes: 'Os clubes',
 amizades: 'As amizades', salas: 'As salas', descobrir: 'O Para você', tier: 'A tier list', avisos: 'Os avisos', admin: 'O painel', conta: 'O acesso à conta', imagem: 'O envio da imagem', site: 'O Yōkira',
} as const;
export type Area = keyof typeof AREAS;
export type Motivo = 1 | 2 | 3 | 4;
const plural = (nome: string) => /^(Os|As) /.test(nome);
const FRASES: Record<Motivo, (nome: string) => string> = {
 1: n => `${n} ${plural(n) ? 'tropeçaram' : 'tropeçou'} numa pedrinha. O resto do site continua de pé!`,
 2: () => 'A internet deu uma sumida. Confira a conexão e tente de novo.',
 3: n => `${n} ${plural(n) ? 'foram tomar um chá e já voltam' : 'foi tomar um chá e já volta'}. Tente de novo daqui a pouco.`,
 4: () => 'Calma, ninja! Foram muitos toques de uma vez. Espere um minutinho.',
};
export const codigoErro = (area: Area, motivo: Motivo) => `${area.toUpperCase()}-0${motivo}`;
export const ehArea = (valor: unknown): valor is Area => typeof valor === 'string' && Object.hasOwn(AREAS, valor);
export const PADRAO_CODIGO = new RegExp(`^(${Object.keys(AREAS).map(a => a.toUpperCase()).join('|')})-0[1-4]$`);
export const textoErro = (area: Area, motivo: Motivo) => FRASES[motivo](AREAS[area]);
export const erroCompleto = (area: Area, motivo: Motivo) => `${textoErro(area, motivo)} (${codigoErro(area, motivo)})`;
/** Descobre de onde veio pelo nome da ação pedida ao servidor. */
const POR_ACAO: [RegExp, Area][] = [
 [/pedido|pedir|semana|mata-/, 'descobrir'], [/parecidos/, 'anime'], [/chat|digitando/, 'chat'], [/tier/, 'tier'], [/imagem/, 'imagem'], [/sala/, 'salas'], [/clube/, 'clubes'], [/amiza|bloque/, 'amizades'], [/conquista|marco|emblema/, 'emblemas'],
 [/recado|mural|reac/, 'mural'], [/perfil|handle|cartao/, 'perfil'], [/playlist|colec|favorit/, 'colecoes'], [/miss|bolao|hoje|retro/, 'descobrir'], [/notifica|aviso/, 'avisos'],
 [/episodio|video|calor/, 'player'], [/lista/, 'listas'], [/acervo|estado|publico/, 'acervo'], [/admin|moder|banner|aparencia/, 'admin'], [/jogo|partida/, 'jogos'], [/publica|resposta|voto|denun/, 'comunidade'],
];
export const areaDaAcao = (acao: string): Area => POR_ACAO.find(([r]) => r.test(acao))?.[1] || 'site';

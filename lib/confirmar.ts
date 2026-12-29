'use client';
export type Pergunta = { titulo: string; texto?: string; acao?: string; perigo?: boolean; /** A pessoa precisa digitar exatamente isto. */ frase?: string };
type Ouvinte = (p: Pergunta, responder: (sim: boolean) => void) => void;
let ouvinte: Ouvinte | null = null;
export const ouvirPerguntas = (o: Ouvinte) => { ouvinte = o; return () => { if (ouvinte === o) ouvinte = null; }; };
/** "Tem certeza?" para ações de risco. Sem a janela montada, a resposta segura é não. */
export const confirmar = (p: Pergunta) => new Promise<boolean>(resolver => ouvinte ? ouvinte(p, resolver) : resolver(false));
export type TomAviso = 'bom' | 'ruim';
export const tomDoAviso = (t: string): TomAviso => /\b(não|sem conexão|erro|falhou|inválid|tropeç|limite|aguarde|calma|espere)\b|-0\d\)/i.test(t) ? 'ruim' : 'bom';

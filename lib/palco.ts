/** A tela cheia fica no palco, que não muda de um episódio para o outro. */
export const palcoDe = (caixa: HTMLElement | null) => caixa?.closest<HTMLElement>('[data-palco]') || caixa;
export const emTelaCheia = (caixa: HTMLElement | null) => { const palco = palcoDe(caixa); return !!palco && document.fullscreenElement === palco; };
let seguir = '';
/** O próximo episódio começa sozinho só quando a pessoa pediu ou a contagem terminou. */
export const seguirPara = (id: string) => { seguir = id; };
export const vezDe = (id?: string) => !!id && seguir === id;
/** Quem está fora do player (os comentários) lê o minuto atual e pula até uma cena. */
type Comando = { tempo: () => number; ir: (segundo: number) => void };
let comando: Comando | null = null;
export const ligarComando = (c: Comando) => { comando = c; return () => { if (comando === c) comando = null; }; };
export const comandoPlayer = () => comando;
/** A pausa programada vale para a maratona inteira, não só para o episódio aberto. */
let dormirEm = 0, dormirEscolha = 0;
export const faltaSono = () => Math.max(0, dormirEm - Date.now());
export const lerSono = () => faltaSono() ? dormirEscolha : 0;
export const marcarSono = (minutos: number) => { dormirEscolha = minutos; dormirEm = minutos ? Date.now() + minutos * 60_000 : 0; };

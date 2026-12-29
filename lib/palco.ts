/** A tela cheia fica no palco, que não muda de um episódio para o outro. */
export const palcoDe = (caixa: HTMLElement | null) => caixa?.closest<HTMLElement>('[data-palco]') || caixa;
export const emTelaCheia = (caixa: HTMLElement | null) => { const palco = palcoDe(caixa); return !!palco && document.fullscreenElement === palco; };
let seguir = '';
/** O próximo episódio começa sozinho só quando a pessoa pediu ou a contagem terminou. */
export const seguirPara = (id: string) => { seguir = id; };
export const vezDe = (id?: string) => !!id && seguir === id;

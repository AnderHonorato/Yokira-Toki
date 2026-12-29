/** Telas estreitas recebem a arte do site em 960 px; imagem enviada pela equipe segue como está. */
export const arteCelular = (url: string) => /^\/arte\/(?:cenarios\/[\w-]+|banners\/[\w-]+-(?:cenario|personagem))\.webp$/.test(url) ? url.replace(/\.webp$/, '-m.webp') : undefined;
export const CELULAR = '(max-width:760px)';
/** Busca antes da hora só o arquivo que a tela vai usar. */
export function adiantarArte(url: string) { const imagem = new Image(); imagem.src = matchMedia(CELULAR).matches && arteCelular(url) || url; return imagem; }

export type FinalidadeImagem = 'chat' | 'avatar' | 'banner';
export const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const MAXIMO_ORIGINAL = 60 * 1024 * 1024;
const LIMITE_PRONTA = 7.5 * 1024 * 1024;
export function conferirArquivo(arquivo: File) {
 if (!TIPOS_IMAGEM.includes(arquivo.type)) throw new Error('Escolha uma foto JPEG, PNG, WebP ou um GIF.');
 if (!arquivo.size || arquivo.size > MAXIMO_ORIGINAL) throw new Error('Escolha um arquivo de até 60 MB.');
}
export async function telaParaArquivo(tela: HTMLCanvasElement) {
 const gerar = (tipo: string, q: number) => new Promise<Blob | null>(r => tela.toBlob(r, tipo, q));
 let blob = await gerar('image/webp', .88);
 // Navegadores sem WebP devolvem PNG, que fica pesado: JPEG resolve.
 if (blob?.type !== 'image/webp') blob = await gerar('image/jpeg', .9);
 if (!blob) throw new Error('Não foi possível preparar a imagem neste navegador.');
 return new File([blob], blob.type === 'image/webp' ? 'imagem.webp' : 'imagem.jpg', { type: blob.type });
}
/** Recorte escolhido pela pessoa, em frações do quadro: vale para qualquer tamanho de saída. */
export type Recorte = { x: number; y: number; zoom: number; giro: number };
export const PROPORCAO = { avatar: 1, banner: 4 } as const;
const SAIDA = { avatar: { foto: 512, gif: 256 }, banner: { foto: 1600, gif: 720 } } as const;
export function pintarRecorte(ctx: CanvasRenderingContext2D, fonte: CanvasImageSource, largura: number, altura: number, r: Recorte) {
 const L = ctx.canvas.width, A = ctx.canvas.height, deitada = r.giro % 2 === 1, w = deitada ? altura : largura, h = deitada ? largura : altura;
 const escala = Math.max(L / w, A / h) * r.zoom;
 ctx.save(); ctx.imageSmoothingQuality = 'high'; ctx.translate(L / 2 + r.x * L, A / 2 + r.y * L); ctx.rotate(r.giro * Math.PI / 2); ctx.scale(escala, escala);
 ctx.drawImage(fonte, -largura / 2, -altura / 2, largura, altura); ctx.restore();
}
export async function gerarRecorte(arquivo: File, finalidade: 'avatar' | 'banner', r: Recorte, aoAvancar: (parte: number) => void) {
 const proporcao = PROPORCAO[finalidade], saida = SAIDA[finalidade];
 if (arquivo.type === 'image/gif') return (await import('./recorte-gif')).recortarGif(arquivo, e => [Math.round(saida.gif * e), Math.round(saida.gif * e / proporcao)], (c, f, l, a) => pintarRecorte(c, f, l, a, r), LIMITE_PRONTA, aoAvancar);
 const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }), tela = document.createElement('canvas');
 try { tela.width = saida.foto; tela.height = saida.foto / proporcao; pintarRecorte(tela.getContext('2d')!, imagem, imagem.width, imagem.height, r); return await telaParaArquivo(tela); }
 finally { imagem.close(); }
}
/** No chat a imagem vai inteira, só reduzida. */
export async function prepararParaChat(arquivo: File, aoAvancar: (parte: number) => void) {
 conferirArquivo(arquivo);
 if (arquivo.type === 'image/gif') {
  if (arquivo.size <= 4 * 1024 * 1024) return arquivo;
  const m = await createImageBitmap(arquivo), { width, height } = m; m.close();
  const base = Math.min(1, 420 / Math.max(width, height));
  return (await import('./recorte-gif')).recortarGif(arquivo, e => [Math.max(1, Math.round(width * base * e)), Math.max(1, Math.round(height * base * e))], (c, f) => c.drawImage(f, 0, 0, c.canvas.width, c.canvas.height), LIMITE_PRONTA, aoAvancar);
 }
 const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }), tela = document.createElement('canvas');
 try {
  const e = Math.min(1, 1600 / Math.max(imagem.width, imagem.height));
  tela.width = Math.max(1, Math.round(imagem.width * e)); tela.height = Math.max(1, Math.round(imagem.height * e));
  tela.getContext('2d')!.drawImage(imagem, 0, 0, tela.width, tela.height); return await telaParaArquivo(tela);
 } finally { imagem.close(); }
}

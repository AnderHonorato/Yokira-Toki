import { decompressFrames, parseGIF, type ParsedFrame } from 'gifuct-js';
import { applyPalette, GIFEncoder, quantize } from 'gifenc';

export type Pintar = (ctx: CanvasRenderingContext2D, fonte: CanvasImageSource, largura: number, altura: number) => void;
const respirar = () => new Promise(r => setTimeout(r));
/** Refaz o GIF quadro a quadro com o mesmo recorte. Se ficar pesado, tenta de novo menor e com menos quadros. */
export async function recortarGif(arquivo: File, medida: (escala: number) => [number, number], pintar: Pintar, limite: number, aoAvancar: (parte: number) => void): Promise<File> {
 const gif = parseGIF(await arquivo.arrayBuffer()), quadros = decompressFrames(gif, true) as ParsedFrame[];
 if (!quadros.length) throw new Error('Esse GIF não abriu. Tente outro arquivo.');
 const { width, height } = gif.lsd;
 for (const [escala, maximo, cores] of [[1, 140, 256], [.75, 90, 128], [.5, 60, 96]] as const) {
  const [largura, altura] = medida(escala), tela = document.createElement('canvas'), remendo = document.createElement('canvas'), saida = document.createElement('canvas');
  tela.width = width; tela.height = height; saida.width = largura; saida.height = altura;
  const t = tela.getContext('2d', { willReadFrequently: true })!, r = remendo.getContext('2d')!, s = saida.getContext('2d', { willReadFrequently: true })!;
  const gravador = GIFEncoder(), passo = Math.max(1, Math.ceil(quadros.length / maximo));
  let guardado: ImageData | null = null, espera = 0;
  for (let i = 0; i < quadros.length; i++) {
   const q = quadros[i], d = q.dims;
   if (q.disposalType === 3) guardado = t.getImageData(0, 0, width, height);
   remendo.width = d.width; remendo.height = d.height; r.putImageData(new ImageData(new Uint8ClampedArray(q.patch), d.width, d.height), 0, 0); t.drawImage(remendo, d.left, d.top);
   espera += Math.max(20, q.delay || 100);
   if ((i + 1) % passo === 0 || i === quadros.length - 1) {
    s.fillStyle = '#0b0d14'; s.fillRect(0, 0, largura, altura); pintar(s, tela, width, height);
    const { data } = s.getImageData(0, 0, largura, altura), paleta = quantize(data, cores);
    gravador.writeFrame(applyPalette(data, paleta), largura, altura, { palette: paleta, delay: espera }); espera = 0;
    aoAvancar(i / quadros.length); await respirar();
   }
   if (q.disposalType === 2) t.clearRect(d.left, d.top, d.width, d.height);
   else if (q.disposalType === 3 && guardado) t.putImageData(guardado, 0, 0);
  }
  gravador.finish();
  const bytes = gravador.bytes();
  if (bytes.length <= limite) return new File([bytes as Uint8Array<ArrayBuffer>], 'imagem.gif', { type: 'image/gif' });
 }
 throw new Error('Esse GIF é comprido demais. Tente um mais curto.');
}

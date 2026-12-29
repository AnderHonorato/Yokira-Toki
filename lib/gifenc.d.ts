declare module 'gifenc' {
 export type Paleta = number[][];
 export function quantize(dados: Uint8ClampedArray | Uint8Array, cores: number): Paleta;
 export function applyPalette(dados: Uint8ClampedArray | Uint8Array, paleta: Paleta): Uint8Array;
 export function GIFEncoder(): { writeFrame(indices: Uint8Array, largura: number, altura: number, opcoes: { palette: Paleta; delay: number }): void; finish(): void; bytes(): Uint8Array };
}

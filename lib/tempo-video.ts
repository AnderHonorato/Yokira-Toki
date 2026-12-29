export function tempo(segundos: number) {
 const s = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0, h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
 return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`;
}
/** SRT vira WebVTT: cabeçalho e ponto no lugar da vírgula dos milésimos. */
export const paraVtt = (texto: string) => /^\uFEFF?WEBVTT/.test(texto) ? texto : 'WEBVTT\n\n' + texto.replace(/^\uFEFF/, '').replace(/\r/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');

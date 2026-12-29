const CODIGO = /^[A-Za-z0-9_-]{11}$/, CASAS = /^(?:www\.|m\.|music\.)?youtube(?:-nocookie)?\.com$/;
const ler = (valor: string) => { try { return new URL(/^https?:\/\//i.test(valor.trim()) ? valor.trim() : 'https://' + valor.trim()); } catch { return null; } };
/** O endereço é do YouTube, mesmo que não aponte para um vídeo (canal, playlist). */
export function ehYoutube(valor: string) { const u = ler(valor); return !!u && (CASAS.test(u.hostname) || /^(?:www\.)?youtu\.be$/.test(u.hostname)); }
/** Código do vídeo em qualquer formato de link: assistir, curto, ao vivo, incorporado ou compartilhado. */
export function idYoutube(valor: string | undefined): string | null {
 if (!valor || !ehYoutube(valor)) return null;
 const u = ler(valor)!, partes = u.pathname.split('/').filter(Boolean);
 const id = /youtu\.be$/.test(u.hostname) ? partes[0] : partes[0] === 'watch' ? u.searchParams.get('v') : ['embed', 'shorts', 'live', 'v'].includes(partes[0]) ? partes[1] : null;
 return id && CODIGO.test(id) ? id : null;
}
export const enderecoYoutube = (id: string) => `https://www.youtube.com/embed/${id}`;
export const paginaYoutube = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const capaYoutube = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

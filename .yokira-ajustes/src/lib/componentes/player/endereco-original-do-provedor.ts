// Arquivo: src/lib/componentes/player/endereco-original-do-provedor.ts
// Link de contingência para abrir o mesmo vídeo no provedor oficial. Só monta URLs
// a partir de IDs estritamente validados; não transforma URL arbitrária em destino externo.

const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const ID_VIMEO = /^\d{6,12}$/;

export function enderecoOriginalDoProvedor(tipo: string, embedId?: string): string | null {
  if (!embedId) return null;
  if (tipo === 'YOUTUBE' && ID_YOUTUBE.test(embedId)) {
    return `https://www.youtube.com/watch?v=${embedId}`;
  }
  if (tipo === 'VIMEO' && ID_VIMEO.test(embedId)) {
    return `https://vimeo.com/${embedId}`;
  }
  return null;
}

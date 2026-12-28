/** Mude a versão quando quiser que todos vejam o aviso de novo. */
export const VERSAO_NOVIDADES = '2026-12-anuncios';

export type Novidade = { id: string; aba: string; titulo: string; texto: string; imagem: string; alt: string };

export function novidades(temAnuncios: boolean): Novidade[] {
  return [
    {
      id: 'sem-invasao', aba: 'Sem anúncio invasivo', titulo: 'Sua experiência vem primeiro',
      texto: 'Aqui não há propaganda invasiva, e no player não há propaganda nenhuma.'
        + (temAnuncios ? ' Os poucos anúncios das outras páginas mantêm o Yokira no ar. Se puder, desative o AdBlock só para este site e veja como eles são discretos.' : ''),
      imagem: '/arte/frieren.webp', alt: 'Frieren',
    },
    {
      id: 'salas', aba: 'Salas', titulo: 'Assista junto',
      texto: 'Crie uma sala, chame seus amigos e conversem enquanto assistem.',
      imagem: '/arte/haikyu.webp', alt: 'Haikyu!!',
    },
    {
      id: 'acervo', aba: 'Acervo', titulo: 'Encontre o próximo favorito',
      texto: 'Filtre o acervo por gênero, ano, formato e status e monte a sua lista.',
      imagem: '/arte/your-name.webp', alt: 'Your Name',
    },
  ];
}

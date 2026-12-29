'use client';
import type { PerfilSocial } from '@/lib/social';
import { desenharPerfil } from '@/lib/cartao-imagem';
import { obterConquista } from '@/lib/conquistas';
import { coresTema, recompensaPerfil, visualDoPerfil } from '@/lib/personalizacao-perfil';
import { temAsas } from './emblema-conquista';
import { perfilNivel, SEM_NUMERO } from './emblema-nivel';
import ImagemPronta from './imagem-pronta';
import { molduraTemAsas } from './moldura-perfil';

/** Cartão do próprio perfil, com a capa, a moldura e os emblemas que a pessoa escolheu. */
export default function CartaoPerfilImagem({ perfil: p, fechar }: { perfil: PerfilSocial; fechar: () => void }) {
 const v = visualDoPerfil(p), nivel = Math.max(1, Math.floor(Math.max(0, p.xp) / 100) + 1), faixa = perfilNivel(nivel), cor = coresTema(v.tema)?.['--perfil-cor'] || faixa.cor;
 return <ImagemPronta titulo="Meu cartão" arquivo={`yokira-${p.handle}`} fechar={fechar} desenhar={tela => desenharPerfil(tela, { nome: p.nome, handle: p.handle, nivel: `${faixa.nome} ${nivel < SEM_NUMERO ? nivel : '∞'}`, frase: p.frase, avatar: p.avatar, cor,
  capa: (v.capa === 'pessoal' ? p.banner : recompensaPerfil('capa', v.capa)?.imagem) || '', moldura: v.moldura, asas: molduraTemAsas(v.moldura), emblemas: p.conquistas.filter(c => c.obtidaEm !== null && obterConquista(c.badgeId)).map(c => ({ arquivo: c.badgeId, asas: temAsas(c.badgeId) })) })}/>;
}

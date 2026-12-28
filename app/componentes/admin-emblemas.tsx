'use client';
import { BellRing } from 'lucide-react';
import { CATEGORIAS, METAS_CATEGORIA, type Marco } from '@/lib/categorias';
import { abrirEmblema } from '@/lib/emblemas';
import { EmblemaConquista } from './emblema-conquista';
import { EVENTO_MARCO } from './marcos';

/** Galeria de teste: todos os emblemas de categoria já coloridos e o aviso de progresso, sem ganhar nada. */
export default function AdminEmblemas() {
 const testar = () => {
  const c = CATEGORIAS[Math.floor(Math.random() * CATEGORIAS.length)], i = Math.floor(Math.random() * 5), marco = [25, 50, 75][Math.floor(Math.random() * 3)], antes = METAS_CATEGORIA[i - 1] || 0;
  window.dispatchEvent(new CustomEvent<Marco>(EVENTO_MARCO, { detail: { chave: `cat-${c.id}-${i + 1}`, marco, atual: Math.ceil(antes + (METAS_CATEGORIA[i] - antes) * marco / 100) } }));
 };
 return <section className="admin-emblemas" aria-label="Testar emblemas">
  <button type="button" className="button button-primary admin-link" onClick={testar}><BellRing size={16}/>Ver aviso de progresso</button>
  <div>{CATEGORIAS.map(c => <article key={c.id}><h3>{c.genero}</h3><div>{METAS_CATEGORIA.map((meta, i) => { const badgeId = `cat-${c.id}-${i + 1}`;
   return <button key={meta} type="button" title={`${c.titulos[i]} · ${meta.toLocaleString('pt-BR')} pontos`} aria-label={`Ver ${c.titulos[i]}`} onClick={() => abrirEmblema({ tipo: 'conquista', badgeId, obtidaEm: Date.now(), dono: true, previa: true })}><EmblemaConquista badgeId={badgeId} tamanho={76} rotulo={false}/></button>; })}</div></article>)}</div>
 </section>;
}

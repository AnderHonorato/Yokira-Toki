'use client';
import { useState, type CSSProperties } from 'react';
import { Clapperboard, Gem, MessagesSquare, Palette, Search, UserRound, type LucideIcon } from 'lucide-react';
import { useBusca, useListaEquipe } from './usar-lista';
import type { PropsAdmin } from './tipos';
import './painel-equipe.css';

type Registro = { id: string; acao: string; motivo: string; alvoTipo: string; alvoId: string; alvoNome: string | null; criadoEm: number; autor: string; autorId: string };
const GRUPOS = [['', 'Tudo'], ['pessoas', 'Pessoas'], ['conversas', 'Conversas'], ['acervo', 'Acervo'], ['planos', 'Planos'], ['site', 'Site']];
type Tom = 'pessoas' | 'conversas' | 'acervo' | 'planos' | 'site';
const ICONES: Record<Tom, LucideIcon> = { pessoas: UserRound, conversas: MessagesSquare, acervo: Clapperboard, planos: Gem, site: Palette };
/** O que a pessoa da equipe fez, em uma frase. */
const FEITOS: Record<string, [string, Tom]> = {
 'suspender-usuario': ['mudou a situação da conta de', 'pessoas'], 'alterar-papel': ['mudou o papel de', 'pessoas'], 'editar-usuario': ['mudou o nome de', 'pessoas'], advertir: ['advertiu', 'pessoas'], anotar: ['fez uma nota sobre', 'pessoas'], 'apagar-nota': ['apagou uma nota sobre', 'pessoas'], 'encerrar-sessoes': ['desconectou os aparelhos de', 'pessoas'], 'link-senha': ['criou um link de senha para', 'pessoas'], 'administrador-configurado': ['virou administrador:', 'pessoas'],
 'apagar-mensagem': ['apagou uma mensagem', 'conversas'], 'restaurar-mensagem': ['trouxe uma mensagem de volta', 'conversas'], 'apagar-escritos': ['apagou tudo o que escreveu', 'conversas'], 'moderar-conteudo': ['mudou a visibilidade de', 'conversas'], 'editar-conteudo': ['editou', 'conversas'], 'resolver-denuncia': ['cuidou de uma denúncia', 'conversas'], 'editar-chat-global': ['editou uma mensagem do chat', 'conversas'], 'ocultar-chat-global': ['ocultou uma mensagem do chat', 'conversas'], 'restaurar-chat-global': ['trouxe de volta uma mensagem do chat', 'conversas'],
 'silenciar-chat': ['silenciou no chat', 'conversas'], 'liberar-chat': ['devolveu a voz de', 'conversas'], 'apagar-chat-pessoa': ['apagou o chat de', 'conversas'], apagar: ['apagou um texto', 'conversas'], 'ocultar-mensagem-sala': ['ocultou uma mensagem de sala', 'conversas'], 'restaurar-mensagem-sala': ['trouxe de volta uma mensagem de sala', 'conversas'], 'editar-mensagem-sala': ['editou uma mensagem de sala', 'conversas'],
 'salvar-acervo': ['salvou', 'acervo'], 'salvar-episodio': ['salvou o vídeo', 'acervo'], 'salvar-temporada': ['salvou a temporada', 'acervo'], 'agendar-episodios': ['agendou episódios de', 'acervo'], 'moderar-catalogo': ['mudou a visibilidade de', 'acervo'], 'limpar-acervo': ['tirou do site os animes sem vídeo', 'acervo'], 'restaurar-acervo': ['trouxe animes de volta', 'acervo'], 'enviar-midia': ['enviou um arquivo', 'acervo'],
 apoiador: ['cuidou do plano de', 'planos'], 'corrigir-valor': ['corrigiu o valor pago por', 'planos'],
 'editar-site': ['editou o site', 'site'], 'salvar-aparencia': ['mudou o cenário do site', 'site'], 'salvar-banner': ['salvou o banner de', 'site'], 'arquivar-banner': ['arquivou um banner', 'site'], 'configurar-banners': ['mudou o tempo dos banners', 'site'], 'criar-comunicado': ['criou um aviso', 'site'], 'editar-comunicado': ['editou um aviso', 'site'], 'encerrar-comunicado': ['encerrou um aviso', 'site'], 'excluir-comunicado': ['apagou um aviso', 'site'], faxina: ['fez a faxina', 'site'],
 'pedido-atender': ['atendeu um pedido', 'site'], 'pedido-recusar': ['recusou um pedido', 'site'], 'pedido-reabrir': ['reabriu um pedido', 'site'], 'pedido-juntar': ['juntou pedidos', 'site'], 'pedido-excluir': ['apagou um pedido', 'site'], 'semana-concorrentes': ['escolheu os concorrentes da semana', 'site'], 'mata-montar': ['montou o mata-mata', 'site'], 'mata-refazer': ['refez o mata-mata', 'site'], 'mata-renomear': ['mudou o nome do mata-mata', 'site'],
 'configurar-chat': ['mudou as regras do chat', 'conversas'], 'apagar-chat': ['apagou uma mensagem do chat', 'conversas'], 'limpar-chat': ['limpou o chat', 'conversas'], 'idade-configurar': ['mudou a regra de idade', 'site'],
};
const dia = (em: number) => new Date(em).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), hora = (em: number) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export default function Historico({ abrir }: Pick<PropsAdmin, 'abrir'>) {
 const [grupo, setGrupo] = useState(''), { texto, setTexto, termo } = useBusca(), l = useListaEquipe<Registro>({ acao: 'historico', grupo, busca: termo });
 return <section className="eq" aria-label="Histórico">
  <div className="eq-topo"><label className="eq-busca"><Search size={17} aria-hidden="true"/><span className="sr-only">Buscar no histórico</span><input type="search" value={texto} maxLength={80} placeholder="Pessoa ou motivo" onChange={e => setTexto(e.target.value)}/></label>
   <div className="eq-filtros" role="group" aria-label="Filtrar">{GRUPOS.map(([v, r]) => <button type="button" key={v} aria-pressed={grupo === v} onClick={() => setGrupo(v)}>{r}</button>)}</div></div>
  {l.erro ? <p className="eq-vazio" role="alert">{l.erro} <button type="button" className="button button-subtle" onClick={l.atualizar}>Tentar de novo</button></p>
   : !l.itens.length ? l.carregando ? <div aria-busy="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className="eq-fantasma"/>)}</div> : <p className="eq-vazio">Nada por aqui.</p>
   : <ul className="eq-linha" data-trocando={l.carregando}>{l.itens.map((r, i) => { const [frase, tom] = FEITOS[r.acao] || ['fez uma mudança', 'site' as Tom], Icone = ICONES[tom], novoDia = !i || dia(l.itens[i - 1].criadoEm) !== dia(r.criadoEm), pessoa = r.alvoTipo === 'usuario' && r.alvoNome;
    return <li key={r.id} data-tom={tom} style={{ '--i': i % 40 } as CSSProperties}>{novoDia && <h3>{dia(r.criadoEm)}</h3>}<span className="eq-ponto"><Icone size={16} aria-hidden="true"/></span><div><p><b>{r.autor}</b> {frase}{r.alvoNome && <> {pessoa ? <button type="button" className="eq-nome" onClick={() => abrir('usuarios', r.alvoId)}>{r.alvoNome}</button> : <b>{r.alvoNome}</b>}</>}</p>{r.motivo && <small>{r.motivo}</small>}</div><time dateTime={new Date(r.criadoEm).toISOString()}>{hora(r.criadoEm)}</time></li>; })}</ul>}
  {l.proximo && !l.carregando && <button type="button" className="button button-subtle eq-mais" disabled={l.buscando} onClick={() => void l.verMais()}>{l.buscando ? 'Carregando…' : 'Ver mais'}</button>}
 </section>;
}

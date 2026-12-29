'use client';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Brush, Clapperboard, HardDrive, Sheet, Users, Wallet } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { mensagemErro } from '@/lib/favoritos';
import { montarPlanilha } from '@/lib/planilha';
import { requisicaoSocial } from '@/lib/social-cliente';
import './painel-equipe.css';

type Dados = { usado: number; limite: number; midia: { n: number; bytes: number }; fotos: { n: number; bytes: number }; registros: number };
const tamanho = (b: number) => b >= 1e9 ? `${(b / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB` : b >= 1e6 ? `${(b / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.ceil(b / 1e3)} KB`;
const PLANILHAS = [['planos', 'Planos', Wallet], ['pessoas', 'Pessoas', Users], ['acervo', 'Acervo', Clapperboard]] as const;
export default function Espaco({ notificar }: { notificar: (m: string) => void }) {
 const [d, setD] = useState<Dados | null>(null), [ocupado, setOcupado] = useState('');
 const carregar = useCallback(() => requisicaoSocial<Dados>({ acao: 'espaco' }).then(setD).catch(() => {}), []);
 useEffect(() => { const t = setTimeout(() => void carregar(), 0); return () => clearTimeout(t); }, [carregar]);
 async function limpar() {
  if (!d || !await confirmar({ titulo: 'Fazer a faxina?', texto: `Saem ${d.midia.n + d.fotos.n} arquivos que nenhuma página usa e ${d.registros} registros vencidos. Nada do que as pessoas escreveram ou ganharam muda. Arquivos apagados não voltam.`, acao: 'Limpar', perigo: true })) return;
  setOcupado('faxina');
  try { const r = await requisicaoSocial<{ arquivos: number; registros: number }>(null, { acao: 'faxina' }); notificar(`Faxina pronta: ${r.arquivos} arquivos e ${r.registros} registros.`); await carregar(); } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); }
 }
 async function baixar(o: string) {
  setOcupado(o);
  try {
   const linhas: Record<string, unknown>[] = []; let apos: number | null = 0;
   while (apos !== null) { const r: { linhas: Record<string, unknown>[]; proximo: number | null } = await requisicaoSocial({ acao: 'exportar', o, apos: String(apos) }); linhas.push(...r.linhas); apos = r.proximo; }
   if (!linhas.length) { notificar('Ainda não há nada para essa planilha.'); return; }
   const url = URL.createObjectURL(new Blob([montarPlanilha(linhas)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a'); a.href = url; a.download = `yokira-${o}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); notificar('Planilha baixada!');
  } catch (e) { notificar(mensagemErro(e)); } finally { setOcupado(''); }
 }
 const parte = d ? d.usado / d.limite : 0, sobras = d ? d.midia.n + d.fotos.n + d.registros : 0;
 return <section className="geral-bloco eq-espaco" data-alerta={parte > .8}><h2><HardDrive size={17} aria-hidden="true"/>Espaço do banco</h2>
  {!d ? <i className="eq-fantasma"/> : <><div className="eq-medidor" role="meter" aria-label="Espaço usado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(parte * 100)}><i style={{ '--p': Math.max(.006, Math.min(1, parte)) } as CSSProperties}/></div>
   <p>{d.usado ? <><b>{tamanho(d.usado)}</b> de {tamanho(d.limite)}</> : 'Medida indisponível agora.'}{parte > .8 && ' · está acabando, faça a faxina ou mude de plano na Cloudflare'}</p>
   <div className="eq-botoes"><button type="button" className="button button-primary" disabled={!!ocupado || !sobras} onClick={() => void limpar()}><Brush size={16}/>{ocupado === 'faxina' ? 'Limpando…' : sobras ? `Limpar ${sobras.toLocaleString('pt-BR')} sobras${d.midia.bytes + d.fotos.bytes ? ` (${tamanho(d.midia.bytes + d.fotos.bytes)})` : ''}` : 'Nada para limpar'}</button></div></>}
  <h3><Sheet size={15} aria-hidden="true"/>Baixar planilha</h3><div className="eq-botoes">{PLANILHAS.map(([o, nome, Icone]) => <button type="button" key={o} className="button button-subtle" disabled={!!ocupado} onClick={() => void baixar(o)}><Icone size={16}/>{ocupado === o ? 'Baixando…' : nome}</button>)}</div>
 </section>;
}

'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, DatabaseBackup } from 'lucide-react';
import { haQuanto } from '@/lib/comunidade';
import { mensagemErro } from '@/lib/favoritos';
import { requisicaoSocial } from '@/lib/social-cliente';
import './copia.css';

const ATRASO = 7 * 86_400_000;
/** Baixa tudo em pedaços e monta o arquivo no próprio aparelho. */
export default function CopiaSeguranca({ notificar }: { notificar: (m: string) => void }) {
 const [ultima, setUltima] = useState<number | null>(null), [parte, setParte] = useState(-1), [agora] = useState(() => Date.now()), parar = useRef<AbortController | null>(null);
 useEffect(() => { const c = new AbortController(); void requisicaoSocial<{ ultima: number }>({ acao: 'copia-tabelas' }, undefined, c.signal).then(r => setUltima(r.ultima)).catch(() => {}); return () => { c.abort(); parar.current?.abort(); }; }, []);
 async function copiar() {
  const c = parar.current = new AbortController();
  setParte(0);
  try {
   const { tabelas } = await requisicaoSocial<{ tabelas: string[] }>({ acao: 'copia-tabelas' }, undefined, c.signal), dados: Record<string, unknown[]> = {};
   for (const [i, tabela] of tabelas.entries()) {
    const linhas: unknown[] = dados[tabela] = []; let apos: number | null = 0;
    while (apos !== null) { const r: { linhas: unknown[]; proximo: number | null } = await requisicaoSocial({ acao: 'copia-parte', tabela, apos: String(apos) }, undefined, c.signal); linhas.push(...r.linhas); apos = r.proximo; }
    setParte((i + 1) / tabelas.length);
   }
   const url = URL.createObjectURL(new Blob([JSON.stringify({ formato: 'yokira-copia', versao: 1, em: new Date().toISOString(), dados })], { type: 'application/json' }));
   const a = document.createElement('a'); a.href = url; a.download = `yokira-copia-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000);
   await requisicaoSocial(null, { acao: 'copia-registrar' }); setUltima(Date.now()); notificar('Cópia pronta! Guarde o arquivo em um lugar seguro.');
  } catch (e) { if (!c.signal.aborted) notificar(mensagemErro(e)); }
  finally { if (!c.signal.aborted) setParte(-1); }
 }
 const atrasada = ultima !== null && agora - ultima > ATRASO, copiando = parte >= 0;
 return <section className="copia" data-atrasada={atrasada} aria-label="Cópia de segurança">
  <span className="copia-icone">{ultima && !atrasada ? <Check size={22}/> : <DatabaseBackup size={22}/>}</span>
  <div><b>Cópia de segurança</b><small>{ultima === null ? 'Conferindo…' : ultima ? `Última ${haQuanto(ultima)}` : 'Nenhuma ainda'} · acervo, contas e planos, sem senhas</small></div>
  <button type="button" className="button button-primary" disabled={copiando} onClick={() => void copiar()}>{copiando ? `${Math.round(parte * 100)}%` : 'Baixar cópia'}</button>
  {copiando && <i className="copia-barra" style={{ '--p': parte } as CSSProperties}/>}
 </section>;
}

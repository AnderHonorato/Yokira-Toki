'use client';
import { useEffect, useState } from 'react';
import { CalendarDays, CircleCheck, CircleX, KeyRound, RefreshCw, TriangleAlert, Video } from 'lucide-react';
import type { Exame } from '@/lib/servidor/saude';
import './saude.css';

const PARTES = [['videos', 'Vídeos', Video], ['agenda', 'Agenda', CalendarDays], ['login', 'Login', KeyRound]] as const;
const quanto = (em: number) => { const m = Math.max(1, Math.round((Date.now() - em) / 60_000)); return `há ${m} min`; };
/** Testa de verdade a cada dois minutos enquanto a tela está aberta. Se nem a resposta chega, fica tudo vermelho. */
export default function Saude() {
 const [exames, setExames] = useState<Exame[] | null>(null), [caiu, setCaiu] = useState(false), [vez, setVez] = useState(0), [testando, setTestando] = useState(true);
 useEffect(() => {
  let vivo = true;
  const testar = async () => {
   if (document.hidden) return; setTestando(true);
   try { const r = await fetch('/api/yokira?acao=saude', { cache: 'no-store', signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(); const d = await r.json() as { exames: Exame[] }; if (vivo) { setExames(d.exames); setCaiu(false); } }
   catch { if (vivo) setCaiu(true); } finally { if (vivo) setTestando(false); }
  };
  const t0 = setTimeout(() => void testar(), 0), t = setInterval(() => void testar(), 120_000); return () => { vivo = false; clearTimeout(t0); clearInterval(t); };
 }, [vez]);
 const estado = (id: string) => { const e = exames?.find(x => x.id === id); return caiu ? 'fora' : !e ? 'espera' : !e.ok ? 'fora' : e.falhou ? 'atencao' : 'bem'; };
 const ruim = PARTES.some(([id]) => estado(id) === 'fora');
 return <section className="saude" data-ruim={ruim} aria-labelledby="saude-titulo"><header><h2 id="saude-titulo">Saúde do site</h2><button type="button" className="button button-subtle" disabled={testando} onClick={() => setVez(v => v + 1)}><RefreshCw size={15} aria-hidden="true"/>{testando ? 'Testando…' : 'Testar agora'}</button></header>
  {caiu && <p role="alert">O banco de dados não respondeu. Os visitantes ainda veem o acervo, os vídeos e a agenda pela cópia guardada, mas ninguém consegue entrar na conta.</p>}
  <ul>{PARTES.map(([id, nome, Icone]) => { const e = exames?.find(x => x.id === id), s = estado(id), Sinal = s === 'fora' ? CircleX : s === 'atencao' ? TriangleAlert : CircleCheck; return <li key={id} data-estado={s}><Icone size={20} aria-hidden="true"/><div><b>{nome}</b><small>{caiu ? 'Sem resposta.' : !e ? 'Testando…' : e.ok && e.falhou ? `Voltou, mas falhou ${quanto(e.falhou)}.` : e.detalhe}</small></div>{s !== 'espera' && <Sinal size={20} aria-label={s === 'fora' ? 'Com problema' : s === 'atencao' ? 'Atenção' : 'Tudo certo'}/>}</li>; })}</ul></section>;
}

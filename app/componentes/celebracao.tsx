'use client';
import { efeitoSom } from '@/lib/som';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';
import type { Notificacao } from '@/lib/notificacoes';
import { conquistas, nomesRaridades, obterConquista } from '@/lib/conquistas';
import { fraseEmblema, fraseNivel } from '@/lib/emblemas';
import { EmblemaConquista } from './emblema-conquista';
import { EmblemaNivel, NivelTexto, NomeNivel, perfilNivel } from './emblema-nivel';
import { Explosao } from './explosao';
import { Gema } from './gema';
import PremiosBau, { premiosDe } from './premios-bau';
import './celebracao.css';

type Fase = 'fechado' | 'abrindo' | 'saindo' | 'evoluindo' | 'pronto';
type Props = { evento: Notificacao; usar?: boolean; fechar: () => void; antes?: number; restantes?: number; pular?: () => void; idTitulo?: string };
const CORTES = ['brilhante', 'gota', 'esmeralda', 'trilhante', 'princesa'] as const, CORES = ['#ff5f8f', '#59d8ff', '#7dffb0', '#c48bff', '#ffd36b'];
const ORDEM: Fase[] = ['fechado', 'abrindo', 'saindo', 'evoluindo', 'pronto'];

/**
 * O baú espera o toque, abre, e o emblema sobe de dentro dele. Quando existe um estágio anterior,
 * é ele que sai primeiro e se transforma no novo. No fim tudo desacelera até a animação permanente.
 */
export default function Celebracao({ evento, usar = false, fechar, antes, restantes = 0, pular, idTitulo = 'notificacoes-celebracao-titulo' }: Props) {
 const [fase, setFase] = useState<Fase>('fechado'), [carregado, setCarregado] = useState(false), relogios = useRef<ReturnType<typeof setTimeout>[]>([]), final = useRef<HTMLButtonElement>(null);
 const numero = evento.tipo === 'nivel' ? Number(/^Nível (\d+) alcançado$/.exec(evento.titulo)?.[1]) || 1 : 0;
 const conquista = obterConquista(evento.badgeId || 'boas-vindas'), perfil = perfilNivel(numero || 1);
 const nivelAntes = numero > 1 ? Math.min(numero - 1, Math.max(1, antes ?? numero - 1)) : 0;
 const estagioAntes = !numero && conquista ? conquistas.find(c => c.familia === conquista.familia && c.estagio === conquista.estagio - 1) : undefined;
 const temAntes = !!nivelAntes || !!estagioAntes, cor = numero ? perfil.cor : conquista?.cor || '#bd8cff', passo = ORDEM.indexOf(fase);
 const premios = usar ? premiosDe(numero ? { nivel: numero, antes: nivelAntes } : { badgeId: evento.badgeId }) : [];
 useEffect(() => { const r = relogios.current; return () => r.forEach(clearTimeout); }, []);
 useEffect(() => {
  // A abertura só fica disponível com os quadros na memória, senão a tampa piscaria.
  let vivo = true;
  const fontes = ['/emblemas/bau-abre.webp', '/emblemas/bau-frente.webp', '/emblemas/onda.webp'];
  void Promise.all(fontes.map(src => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); })).then(() => { if (vivo) setCarregado(true); });
  return () => { vivo = false; };
 }, []);
 useEffect(() => { if (fase === 'pronto') efeitoSom('premio'); }, [fase]);
 useEffect(() => { if (fase === 'pronto') final.current?.focus({ preventScroll: true }); }, [fase]);
 const abrir = useCallback(() => {
  if (relogios.current.length) return;
  const em = (ms: number, f: Fase) => relogios.current.push(setTimeout(() => setFase(f), ms));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { em(0, 'pronto'); return; }
  setFase('abrindo'); efeitoSom('bau'); em(1050, 'saindo');
  if (temAntes) { em(2650, 'evoluindo'); em(4650, 'pronto'); } else em(2900, 'pronto');
 }, [temAntes]);
 const novo = numero ? <EmblemaNivel nivel={numero} tamanho={250} animado={fase === 'pronto'}/> : <EmblemaConquista badgeId={evento.badgeId || 'boas-vindas'} tamanho={250} animado={fase === 'pronto'}/>;
 const velho = nivelAntes ? <EmblemaNivel nivel={nivelAntes} tamanho={250} animado={false}/> : estagioAntes ? <EmblemaConquista badgeId={estagioAntes.badgeId} tamanho={250} animado={false}/> : null;
 return <div className="celebracao" data-fase={fase} data-evolui={temAntes} style={{ '--energia': cor } as CSSProperties}>
  <div className="cel-ceu" aria-hidden="true"><i/><i/><span/></div>
  <button type="button" className="cel-fechar" onClick={fechar} aria-label="Fechar animação"><X size={20}/></button>
  <div className="cel-palco">
   <div className="cel-raios" aria-hidden="true"/>
   <button type="button" className="cel-bau" aria-label="Abrir o baú" autoFocus disabled={!carregado || fase !== 'fechado'} onClick={abrir}><span className="cel-sombra"/><span className="cel-abre"/></button>
   <div className="cel-feixe" aria-hidden="true"/>
   {passo >= 2 && <div className="cel-emblema" aria-hidden="true">
    {velho && passo < 4 && <div className="cel-velho">{velho}</div>}
    <div className="cel-novo">{novo}</div>
    {passo >= 3 && <><i className="cel-clarao"/><i className="cel-onda"/><i className="cel-onda"/><i className="cel-lente"/></>}
   </div>}
   <span className="cel-frente" aria-hidden="true"/>
   {(fase === 'abrindo' || fase === 'saindo') && <div className="cel-joias" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <span key={i} style={{ '--x': `${Math.sin(i * 2.4) * (70 + (i * 37) % 120)}px`, '--y': `${-150 - (i * 53) % 170}px`, '--g': `${(i * 97) % 720 - 360}deg`, '--d': `${(i * 31) % 420}ms` } as CSSProperties}><Gema corte={CORTES[i % 5]} cor={CORES[(i * 3) % 5]} tamanho={13 + (i * 7) % 13}/></span>)}</div>}
   {passo >= 3 && <Explosao cor={cor} absorve={temAntes}/>}
   {fase === 'fechado' && <p className="cel-toque" aria-hidden="true">Toque no baú</p>}
  </div>
  <div className="cel-texto" aria-live="polite">
   <h2 id={idTitulo}>{fase === 'pronto' ? numero ? <NivelTexto nivel={numero} rotulo/> : conquista?.titulo || evento.titulo : <span className="sr-only">Você tem uma recompensa</span>}</h2>
   {fase === 'pronto' && <>
    <small>{numero ? <NomeNivel nivel={numero}/> : conquista && nomesRaridades[conquista.raridade]}</small>
    <p>{numero ? fraseNivel(perfil.tier) : fraseEmblema(conquista?.familia || '')}</p>
    {premios.length > 0 && <PremiosBau premios={premios}/>}
    <div className="cel-acoes"><button ref={final} type="button" className="button button-primary" onClick={fechar}>{restantes ? `Próximo baú · ${restantes}` : 'Guardar'}</button>{restantes > 1 && pular && <button type="button" className="button button-subtle" onClick={pular}>Guardar todos</button>}</div>
   </>}
  </div>
 </div>;
}

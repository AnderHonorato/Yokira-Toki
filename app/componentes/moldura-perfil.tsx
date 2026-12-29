'use client';
import { useId, type CSSProperties, type ReactNode } from 'react';
import { useMovimentoVisivel } from './movimento-visivel';
import { SeloYokira } from './selo-yokira';
import './moldura-perfil.css';

/** Cores do progresso em cada moldura; as peças de metal estão em public/emblemas/moldura-*.webp. */
const MOLDURAS: Record<string, { cor: string; apoio: string; asas?: boolean }> = {
 essencial: { cor: '#8fb6ff', apoio: '#4f8bff' }, cristal: { cor: '#8ef0ff', apoio: '#2f90e8' }, prisma: { cor: '#c59bff', apoio: '#3f8bff', asas: true },
 vinculo: { cor: '#ff9cc4', apoio: '#e2508f' }, ametista: { cor: '#d3a0ff', apoio: '#7d4dff', asas: true }, soberana: { cor: '#7dffc4', apoio: '#16b078' },
 dragao: { cor: '#ffb45e', apoio: '#ff4d33', asas: true }, eterna: { cor: '#a9c8ff', apoio: '#3f74ff', asas: true }, jade: { cor: '#a5ffd4', apoio: '#1fc27e', asas: true },
 infinita: { cor: '#ffb0e8', apoio: '#8a63ff', asas: true }, apoiador: { cor: '#ff8fc0', apoio: '#ff8a2a', asas: true }, yokira: { cor: '#6dff7c', apoio: '#1fd13a' },
};
export const molduraTemAsas = (id: string) => !!MOLDURAS[id]?.asas;
type Props = { moldura?: string; nivel?: number; progresso?: number; tamanho: number; animado?: boolean; balao?: boolean; premium?: boolean; children: ReactNode };
/**
 * Borda de nível em volta da foto. O XP do nível atual corre pela canaleta entre os dois aros;
 * com `balao`, passar o mouse, focar ou tocar mostra quanto falta.
 */
export function AnelNivel({ moldura = 'essencial', nivel, progresso, tamanho, animado = true, balao = false, premium = false, children }: Props) {
 const id = useId().replace(/:/g, ''), chave = MOLDURAS[moldura] ? moldura : 'essencial', m = MOLDURAS[chave], leve = tamanho < 56, base = `/emblemas/moldura-${chave}`;
 const { referencia, ativo } = useMovimentoVisivel<HTMLSpanElement>(animado), xp = Math.max(0, Math.min(100, progresso ?? 0)), temXp = progresso !== undefined;
 const angulo = xp * 3.6;
 return <span ref={referencia} className="anel-nivel" data-animado={ativo} data-leve={leve} data-moldura={chave} tabIndex={balao ? 0 : undefined} role={balao ? 'img' : undefined}
  aria-label={balao ? `Nível ${nivel}: ${xp} de 100 para subir` : undefined} style={{ '--a-tam': `${tamanho}px`, '--a-cor': m.cor, '--a-apoio': m.apoio, '--a-xp': xp, '--a-angulo': `${angulo}deg` } as CSSProperties}>
  <span className="anel-foto">{children}</span>
  <span className="anel-metal" aria-hidden="true">
   {!leve && m.asas && <img className="anel-asas" src={`${base}-a.webp`} alt="" decoding="async"/>}
   <img src={`${base}-${leve ? 'p' : 'c'}.webp`} alt="" decoding="async"/>
   {chave === 'yokira' && <><img className="anel-luzes" src={`${base}-${leve ? 'pl' : 'l'}.webp`} alt="" decoding="async"/>{!leve && <span className="anel-gotas"><i/><i/><i/></span>}</>}
   {temXp && <svg viewBox="0 0 100 100"><defs><linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".35" stopColor={m.cor}/><stop offset="1" stopColor={m.apoio}/></linearGradient></defs>
    <circle className="anel-xp anel-xp-luz" cx="50" cy="50" r="31.7" pathLength="100" stroke={m.cor}/>
    <circle className="anel-xp" cx="50" cy="50" r="31.7" pathLength="100" stroke={`url(#${id}-g)`}/>
    {!leve && <circle className="anel-corrente" cx="50" cy="50" r="31.7" pathLength="100"/>}
   </svg>}
   {temXp && xp > 0 && <span className="anel-ponta"><i/></span>}
   {!leve && ativo && <span className="anel-giro"/>}
  </span>
  {premium && <SeloYokira tamanho={Math.max(17, Math.round(tamanho * .4))}/>}
  {balao && nivel !== undefined && <span className="anel-balao" role="presentation"><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z"/></svg><b>{xp}</b>/100<small>nível {nivel + 1}</small></span>}
 </span>;
}
/** Amostra da moldura, sem foto, para a tela de personalização. */
export function MolduraPerfil({ id }: { id: string }) {
 return <AnelNivel moldura={id} tamanho={40} progresso={68} animado={false}>{null}</AnelNivel>;
}

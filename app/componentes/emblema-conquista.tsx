'use client';
import { useId, type CSSProperties } from 'react';
import { BookOpen, BookMarked, Crown, Flame, Gem, HeartHandshake, House, ListChecks, LockKeyhole, MessageCircle,
 MessagesSquare, Moon, Orbit, PenLine, Sparkles, Sprout, Star, Swords, Trophy, Tv, Users, CalendarCheck, Cake, Target, Heart, ScrollText, CalendarHeart, MessageSquareQuote, Shield, StickyNote, Ticket } from 'lucide-react';
import { nomesRaridades, obterConquista, type FormaConquista, type RaridadeConquista } from '@/lib/conquistas';
import { bisel, contornoEm, facetar, type Corte, type Faceta, type Ponto } from '@/lib/lapidacao';
import { DefinirGema, Facetas } from './gema';
import './emblema-conquista.css';
import {useMovimentoVisivel} from './movimento-visivel';
const icones = { 'boas-vindas': Sprout, colecao: BookMarked, finais: BookOpen, maratona: Tv, critico: Gem, forum: PenLine,
 conversa: MessagesSquare, chat: MessageCircle, votos: ListChecks, jogos: Swords, vitorias: Flame, amizade: HeartHandshake,
 anfitriao: House, companhia: Users, presenca: CalendarCheck, nivel: Trophy, 'explorador-jogos': Orbit, 'mestre-modos': Crown,
 missoes: ScrollText, semana: CalendarHeart, favoritos: Heart, comentarista: MessageSquareQuote, clubes: Shield, recados: StickyNote, bolao: Ticket,
 coruja: Moon, 'gosto-perfeito': Star, 'um-ano': Cake };
/** Bronze, prata, ouro, ouro rosado e prisma: o metal da moldura conta a raridade. */
const METAIS: Record<RaridadeConquista, string[]> = {
 comum: ['#f3d2b4', '#b98258', '#6b4329', '#d9a679', '#5a3520'], rara: ['#ffffff', '#b9c6dc', '#66728c', '#e8f0ff', '#56617a'],
 epica: ['#fff4cc', '#f0c258', '#94651c', '#ffe7a0', '#8a5a16'], lendaria: ['#fff0ec', '#ff9d8a', '#a63f6d', '#ffd9a8', '#8b2f63'],
 mitica: ['#a8ecff', '#b79bff', '#ff8ec4', '#ffe2a4', '#8ff5d6'],
};
const C: Ponto = [50, 50];
const FORMAS: Record<FormaConquista, Ponto[]> = {
 semente: [[50, 5], [66, 17], [82, 36], [89, 58], [82, 78], [67, 91], [50, 95], [33, 91], [18, 78], [11, 58], [18, 36], [34, 17]],
 escudo: [[50, 5], [70, 13], [90, 18], [89, 52], [79, 74], [50, 97], [21, 74], [11, 52], [10, 18], [30, 13]],
 losango: [[50, 2], [67, 22], [95, 50], [67, 78], [50, 98], [33, 78], [5, 50], [33, 22]],
 hexagono: [[28, 9], [72, 9], [97, 50], [72, 91], [28, 91], [3, 50]],
 estrela: [[50, 2], [63, 26], [91, 21], [84, 49], [98, 72], [69, 76], [50, 98], [31, 76], [2, 72], [16, 49], [9, 21], [37, 26]],
 coroa: [[50, 3], [68, 26], [94, 20], [88, 56], [79, 82], [50, 97], [21, 82], [12, 56], [6, 20], [32, 26]],
};
const formas = Object.fromEntries(Object.entries(FORMAS).map(([nome, p]) => [nome, {
 fora: contornoEm(p, C, 1.07), dentro: contornoEm(p, C, .86), mesa: contornoEm(p, C, .5),
 metal: [...bisel(p, C, 1.07, .96), ...bisel(p, C, .96, .86).map(x => ({ ...x, luz: -x.luz }))],
 cristal: facetar(p, C, p.length > 10 ? [.86, .52] : [.86, .68, .48]),
}])) as Record<FormaConquista, { fora: string; dentro: string; mesa: string; metal: Faceta[]; cristal: Faceta[] }>;
const CORTE_DA_FORMA: Record<FormaConquista, Corte> = { semente: 'gota', escudo: 'esmeralda', losango: 'princesa', hexagono: 'brilhante', estrela: 'estrela', coroa: 'trilhante' };
/** Folha e pena facetadas: metade recebe luz, metade fica na sombra. */
const FOLHA: Faceta[] = [{ d: 'M0-11C5-6 5.5 1 0 8Z', luz: .5, anel: 0 }, { d: 'M0-11C-5-6-5.5 1 0 8Z', luz: -.4, anel: 0 }];
const PENAS = [[-16, 30, 30], [-9, 27, 14], [0, 23, -2], [9, 18, -18]] as const;
/**
 * O desenho é cumulativo: II engasta gemas na moldura, III ganha louros, IV asas de cristal e
 * V coroa com prismas em órbita, sempre mantendo tudo o que o estágio anterior já tinha.
 */
export function EmblemaConquista({ badgeId, tamanho = 76, animado = false, rotulo = true, bloqueado = false }: {
 badgeId: string; tamanho?: number; animado?: boolean; rotulo?: boolean; bloqueado?: boolean;
}) {
 const id = useId().replace(/:/g, ''), conquista = obterConquista(badgeId),{referencia:referenciaMovimento,ativo:movimentoAtivo}=useMovimentoVisivel<HTMLSpanElement>(animado&&!!conquista&&!bloqueado);
 if (!conquista) return null;
 const Icone = bloqueado ? (conquista.secreta ? Sparkles : LockKeyhole) : icones[conquista.familia as keyof typeof icones] || Target;
 const { estagio, cor, raridade } = conquista, metal = `url(#${id}-metal)`, forma = formas[conquista.forma], gema = `#${id}-gema`, rica = raridade === 'lendaria' || raridade === 'mitica';
 const cantos = FORMAS[conquista.forma].filter((_, i, l) => l.length < 9 || i % 2 === 0).slice(0, 6);
 return <span ref={referenciaMovimento} className="emblema-conquista" data-raridade={raridade} data-estagio={estagio} data-animado={movimentoAtivo} data-bloqueado={bloqueado}
  style={{ '--emblema-cor': cor, '--emblema-tamanho': `${tamanho}px` } as CSSProperties}
  role={rotulo ? 'img' : undefined} aria-label={rotulo ? `${conquista.titulo}, ${nomesRaridades[raridade]}` : undefined}
  aria-hidden={!rotulo || undefined}>
  <span className="emblema-conquista-aura"/><svg viewBox="-22 -22 144 144" aria-hidden="true">
   <defs>
    <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">{METAIS[raridade].map((c, i, l) => <stop key={i} offset={i / (l.length - 1)} stopColor={c}/>)}</linearGradient>
    <linearGradient id={`${id}-cristal`} x1=".2" y1="0" x2=".8" y2="1"><stop stopColor="#fff" stopOpacity=".9"/><stop offset=".18" stopColor={cor}/><stop offset="1" stopColor={cor} stopOpacity=".35"/></linearGradient>
    <linearGradient id={`${id}-prisma`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7fd8ff"/><stop offset=".35" stopColor="#b99bff"/><stop offset=".65" stopColor="#ff9ccb"/><stop offset="1" stopColor="#ffe0a0"/></linearGradient>
    <clipPath id={`${id}-recorte`}><path d={forma.dentro}/></clipPath>
    {estagio >= 2 && <DefinirGema id={`${id}-gema`} corte={CORTE_DA_FORMA[conquista.forma]}/>}
   </defs>
   {estagio >= 4 && ['asa-esq', 'asa-dir'].map((lado, l) => <g key={lado} className={lado}><g transform={l ? 'translate(100 0) scale(-1 1)' : undefined}>{PENAS.map(([y, comp, giro], i) =>
    <g key={i} transform={`translate(14 ${48 + y}) rotate(${giro})`}><path d={`M6-6L${-comp * .55}-7L${-comp}-2L${-comp * .5} 5L6 6Z`} fill={i % 2 ? metal : cor}/><path d={`M6 0L${-comp}-2L${-comp * .5} 5L6 6Z`} fill="#0a0518" fillOpacity=".38"/><path d={`M6-6L${-comp * .55}-7L${-comp}-2L6 0Z`} fill="#fff" fillOpacity=".28"/></g>)}</g></g>)}
   {estagio >= 3 && <g className="emblema-louros">{[0, 1, 2, 3, 4].flatMap(i => { const a = (208 - i * 23) * Math.PI / 180; return [-1, 1].map(l =>
    <g key={`${i}${l}`} transform={`translate(${50 + l * Math.abs(Math.cos(a)) * 57} ${54 + (i - .6) * 11.5}) rotate(${l * (38 + i * 17)}) scale(${1 - i * .06})`}><path d="M0-11C5-6 5.5 1 0 8-5.5 1-5-6 0-11Z" fill={metal}/><Facetas lista={FOLHA} forca={.8}/></g>); })}</g>}
   <path d={forma.fora} fill={metal}/><Facetas lista={forma.metal} forca={.95}/>
   <path d={forma.dentro} fill="#0d0a1c"/><path d={forma.dentro} fill={`url(#${id}-cristal)`}/>
   <Facetas lista={forma.cristal} classe="emblema-facetas" forca={.85}/>
   {rica && <g clipPath={`url(#${id}-recorte)`}><path className="emblema-refracao" d="M-10 78 50 30l62 44-60 14Z" fill={`url(#${id}-prisma)`} fillOpacity=".5"/></g>}
   <path d={forma.mesa} fill="#0b0819" fillOpacity=".55" stroke={metal} strokeWidth="1.2"/>
   {estagio >= 2 && <g className="emblema-engastes">{cantos.map(([x, y], i) => <use key={i} href={gema} className="emblema-engaste" style={{ color: i % 2 ? cor : METAIS[raridade][1], '--i': i } as CSSProperties} transform={`translate(${50 + (x - 50) * .98} ${50 + (y - 50) * .98}) scale(${.3 + estagio * .035})`}/>)}</g>}
   {estagio >= 5 && <g className="emblema-coroa"><path d="M28 6 23-17 38-7 50-24 62-7 77-17 72 6Q50-2 28 6Z" fill={metal}/><path d="M50-24 62-7 77-17 72 6Q61 1 50 1Z" fill="#0a0518" fillOpacity=".28"/>{[[23, -17], [50, -24], [77, -17]].map(([x, y], i) => <use key={i} href={gema} style={{ color: i === 1 ? '#ff7fb2' : cor }} transform={`translate(${x} ${y}) scale(.36)`}/>)}</g>}
   {estagio >= 5 && <g className="emblema-orbita">{[30, 150, 270].map(a => <use key={a} href={gema} style={{ color: `hsl(${a + 180} 90% 72%)` }} transform={`rotate(${a} 50 50) translate(50 -13) scale(.42)`}/>)}</g>}
  </svg><Icone className="emblema-conquista-icone" size={tamanho * .26} strokeWidth={1.9}/>
  <span className="emblema-conquista-luz"/>
 </span>;
}
export default EmblemaConquista;

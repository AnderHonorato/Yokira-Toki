'use client';
import { useId, type CSSProperties } from 'react';
import { BookOpen, BookMarked, Crown, Flame, Gem, HeartHandshake, House, ListChecks, LockKeyhole, MessageCircle,
 MessagesSquare, Moon, Orbit, PenLine, Sparkles, Sprout, Star, Swords, Trophy, Tv, Users, CalendarCheck, Cake, Target } from 'lucide-react';
import { nomesRaridades, obterConquista } from '@/lib/conquistas';
import './emblema-conquista.css';
import {useMovimentoVisivel} from './movimento-visivel';
const icones = { 'boas-vindas': Sprout, colecao: BookMarked, finais: BookOpen, maratona: Tv, critico: Gem, forum: PenLine,
 conversa: MessagesSquare, chat: MessageCircle, votos: ListChecks, jogos: Swords, vitorias: Flame, amizade: HeartHandshake,
 anfitriao: House, companhia: Users, presenca: CalendarCheck, nivel: Trophy, 'explorador-jogos': Orbit, 'mestre-modos': Crown,
 coruja: Moon, 'gosto-perfeito': Star, 'um-ano': Cake };
const formas = {
 semente: 'M50 5C80 16 93 38 90 61C88 82 69 95 50 95C31 95 12 82 10 61C7 38 20 16 50 5Z',
 escudo: 'M50 5L89 20V53C89 73 71 88 50 97C29 88 11 73 11 53V20Z',
 losango: 'M50 3L94 50L50 97L6 50Z',
 hexagono: 'M26 7H74L98 50L74 93H26L2 50Z',
 estrela: 'M50 2L63 27L91 21L84 49L98 72L69 76L50 98L31 76L2 72L16 49L9 21L37 27Z',
 coroa: 'M8 24L31 42L50 7L69 42L92 24L84 81L50 97L16 81Z',
};
/**
 * O desenho é cumulativo: II ganha um anel, III louros, IV asas e V coroa com faíscas,
 * sempre mantendo tudo o que o estágio anterior já tinha.
 */
export function EmblemaConquista({ badgeId, tamanho = 76, animado = false, rotulo = true, bloqueado = false }: {
 badgeId: string; tamanho?: number; animado?: boolean; rotulo?: boolean; bloqueado?: boolean;
}) {
 const id = useId().replace(/:/g, ''), conquista = obterConquista(badgeId),{referencia:referenciaMovimento,ativo:movimentoAtivo}=useMovimentoVisivel<HTMLSpanElement>(animado&&!!conquista&&!bloqueado);
 if (!conquista) return null;
 const Icone = bloqueado ? (conquista.secreta ? Sparkles : LockKeyhole) : icones[conquista.familia as keyof typeof icones] || Target;
 const { estagio, cor } = conquista, metal = `url(#${id}-metal)`;
 return <span ref={referenciaMovimento} className="emblema-conquista" data-raridade={conquista.raridade} data-estagio={estagio} data-animado={movimentoAtivo} data-bloqueado={bloqueado}
  style={{ '--emblema-cor': cor, '--emblema-tamanho': `${tamanho}px` } as CSSProperties}
  role={rotulo ? 'img' : undefined} aria-label={rotulo ? `${conquista.titulo}, ${nomesRaridades[conquista.raridade]}` : undefined}
  aria-hidden={!rotulo || undefined}>
  <span className="emblema-conquista-aura"/><svg viewBox="-22 -22 144 144" aria-hidden="true">
   <defs><linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#fff"/><stop offset=".3" stopColor={cor}/><stop offset=".72" stopColor={cor} stopOpacity=".5"/><stop offset="1" stopColor="#fff"/>
   </linearGradient></defs>
   {estagio >= 4 && <g className="emblema-asas" fill="#111522" stroke={metal} strokeWidth="2.5">
    <path className="asa-esq" d="M20 40L-20 18L-10 40L-21 46L-6 58L-16 70L22 68Z"/><path className="asa-dir" d="M80 40L120 18L110 40L121 46L106 58L116 70L78 68Z"/></g>}
   {estagio >= 3 && <g fill={cor} className="emblema-louros">{[0,1,2,3,4].flatMap(i => [
    <ellipse key={`e${i}`} cx={4 + i * i * 1.6} cy={58 + i * 10} rx="7" ry="3" transform={`rotate(${60 - i * 14} ${4 + i * i * 1.6} ${58 + i * 10})`}/>,
    <ellipse key={`d${i}`} cx={96 - i * i * 1.6} cy={58 + i * 10} rx="7" ry="3" transform={`rotate(${-60 + i * 14} ${96 - i * i * 1.6} ${58 + i * 10})`}/>])}</g>}
   <path d={formas[conquista.forma]} fill="#111522" stroke={metal} strokeWidth={3 + estagio * .4}/>
   <path d={formas[conquista.forma]} fill={cor} fillOpacity={.1 + estagio * .04} transform="translate(9 9) scale(.82)" stroke={cor} strokeWidth=".9"/>
   {estagio >= 2 && <circle className="emblema-anel" cx="50" cy="52" r="27" fill="none" stroke={cor} strokeWidth="1.6" strokeDasharray="2 6" strokeLinecap="round"/>}
   {estagio >= 5 && <path className="emblema-coroa" d="M30 4L26 -18L39 -8L50 -22L61 -8L74 -18L70 4Z" fill={metal} stroke={cor}/>}
   {estagio >= 5 && <g className="emblema-orbita" fill="#fff">{[0,60,120,180,240,300].map(a => <path key={a} d="M50 -14l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" transform={`rotate(${a + 30} 50 50)`}/>)}</g>}
  </svg><Icone className="emblema-conquista-icone" size={tamanho * .26} strokeWidth={1.7}/>
  <span className="emblema-conquista-luz"/>
 </span>;
}
export default EmblemaConquista;

'use client';
import type { CSSProperties } from 'react';
import { BookOpen, BookMarked, Crown, Flame, Gem, HeartHandshake, House, ListChecks, LockKeyhole, MessageCircle,
 MessagesSquare, Moon, Orbit, PenLine, Sparkles, Sprout, Star, Swords, Trophy, Tv, Users, CalendarCheck, Cake, Target, Heart, ScrollText, CalendarHeart, MessageSquareQuote, Shield, StickyNote, Ticket, Layers } from 'lucide-react';
import { conquistas, nomesRaridades, obterConquista, RARIDADES, type ConquistaDefinicao, type FormaConquista } from '@/lib/conquistas';
import Emblema3D from './emblema-3d';
import './emblema-conquista.css';

const icones = { 'boas-vindas': Sprout, colecao: BookMarked, finais: BookOpen, maratona: Tv, critico: Gem, forum: PenLine,
 conversa: MessagesSquare, chat: MessageCircle, votos: ListChecks, jogos: Swords, vitorias: Flame, amizade: HeartHandshake,
 anfitriao: House, companhia: Users, presenca: CalendarCheck, nivel: Trophy, 'explorador-jogos': Orbit, 'mestre-modos': Crown,
 missoes: ScrollText, semana: CalendarHeart, favoritos: Heart, comentarista: MessageSquareQuote, clubes: Shield, recados: StickyNote, bolao: Ticket, album: Layers,
 coruja: Moon, 'gosto-perfeito': Star, 'um-ano': Cake };
/** Onde fica o cristal de cada modelo, para o símbolo assentar nele. */
const CENTRO: Record<FormaConquista, [topo: number, escala: number]> = { lua: [53, .19], dragao: [53, .17], oni: [80.6, .12], fenix: [52.4, .17], objeto: [84, .13] };
/** Emblema sem irmãos já nasce no acabamento da própria raridade. */
function acabamento(c: ConquistaDefinicao) {
 const unico = c.familia !== 'boas-vindas' && conquistas.filter(o => o.familia === c.familia).length === 1;
 return unico ? RARIDADES.indexOf(c.raridade) + 1 : c.estagio;
}
/** Modelos que têm peças móveis atrás do corpo a partir de cada acabamento. */
const COM_ASAS: Record<FormaConquista, number> = { lua: 3, dragao: 3, oni: 3, fenix: 1, objeto: 2 };
export const temAsas = (badgeId: string) => { const c = obterConquista(badgeId); return !!c && acabamento(c) >= COM_ASAS[c.forma]; };
export function EmblemaConquista({ badgeId, tamanho = 76, animado = false, rotulo = true, bloqueado = false }: {
 badgeId: string; tamanho?: number; animado?: boolean; rotulo?: boolean; bloqueado?: boolean;
}) {
 const conquista = obterConquista(badgeId);
 if (!conquista) return null;
 const Icone = bloqueado ? (conquista.secreta ? Sparkles : LockKeyhole) : icones[conquista.familia as keyof typeof icones] || Target;
 const n = acabamento(conquista), [topo, escala] = CENTRO[conquista.forma];
 return <Emblema3D arquivo={badgeId} asas={n >= COM_ASAS[conquista.forma]} tamanho={tamanho} animado={animado && !bloqueado} cor={conquista.cor} brilho={bloqueado ? 0 : .25 + n * .12} classe="emblema-conquista"
  rotulo={rotulo ? `${conquista.titulo}, ${nomesRaridades[conquista.raridade]}` : undefined} dados={{ 'data-raridade': conquista.raridade, 'data-bloqueado': bloqueado }}>
  {(bloqueado || conquista.forma !== 'objeto') && <span className="emblema-simbolo" style={{ '--topo': `${topo}%` } as CSSProperties}><Icone size={Math.max(9, tamanho * escala)} strokeWidth={tamanho < 64 ? 2.6 : 2.1}/></span>}
 </Emblema3D>;
}
export default EmblemaConquista;

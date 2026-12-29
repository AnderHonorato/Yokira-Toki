/** O que um administrador pode liberar ou fechar para cada pessoa da equipe. */
export const AREAS = { pessoas: 'Pessoas', conversas: 'Conversas', denuncias: 'Denúncias', avisos: 'Avisos', videos: 'Vídeos', eventos: 'Eventos', historico: 'Histórico' } as const;
export type AreaEquipe = keyof typeof AREAS;
/** Moderador não edita vídeos: só vê os avisos de problema. */
export const DE_MODERADOR: AreaEquipe[] = ['pessoas', 'conversas', 'denuncias', 'avisos', 'videos', 'eventos', 'historico'];
export type NomePapel = 'membro' | 'editor' | 'editor-videos' | 'moderador' | 'administrador';
export const lerAreasTexto = (v: string | null | undefined): AreaEquipe[] => { try { const l = JSON.parse(v || '[]') as unknown; return Array.isArray(l) ? l.filter((x): x is AreaEquipe => Object.hasOwn(AREAS, String(x))) : []; } catch { return []; } };
type Pessoa = { papel?: string; suspenso?: boolean; areas?: AreaEquipe[] | null } | null | undefined;
/** O editor só faz parte da equipe quando cuida dos vídeos. */
export const daEquipe = (u: Pessoa) => !!u && !u.suspenso && (u.papel === 'administrador' || u.papel === 'moderador' || (u.papel === 'editor' && !!u.areas?.includes('videos')));
export const alcanca = (u: Pessoa, area: AreaEquipe) => daEquipe(u) && (u!.papel === 'administrador' || (u!.areas ? u!.areas.includes(area) : u!.papel === 'moderador'));
export const editaVideos = (u: Pessoa) => !!u && !u.suspenso && (u.papel === 'administrador' || (u.papel === 'editor' && !!u.areas?.includes('videos')));

import { sql } from 'drizzle-orm';
import type { Escrita, Leitura } from './comunidade-base';
import type { Db } from './permissoes';
import { idYoutube } from '../youtube';

export type Exame = { id: 'videos' | 'agenda' | 'login'; ok: boolean; detalhe: string; /** Última falha registrada na última hora. */ falhou: number };
const HORA = 3_600_000;
async function videos(db: Db) {
 const l = await db.all<{ url: string }>(sql`select video_url url from episodios where publicado=1 and arquivado=0 and video_url<>'' order by criado_em desc limit 20`);
 if (!l.length) return { ok: false, detalhe: 'Nenhum vídeo publicado. Quem entra só vê trailers.' };
 const ids = [...new Set(l.flatMap(x => idYoutube(x.url) || []))].slice(0, 3);
 const fora = (await Promise.all(ids.map(id => fetch(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`, { signal: AbortSignal.timeout(4000) }).then(r => [400, 401, 403, 404].includes(r.status), () => false)))).filter(Boolean).length;
 return fora ? { ok: false, detalhe: `${fora} dos últimos vídeos saíram do ar ou não podem mais ser exibidos aqui.` } : { ok: true, detalhe: 'Respondendo.' };
}
async function agenda(db: Db) {
 const [l] = await db.all<{ total: number }>(sql`select count(*) total from (select 1 from horarios limit 500)`);
 return { ok: true, detalhe: l.total ? `${l.total} ${l.total === 1 ? 'anime marcado' : 'animes marcados'}.` : 'Respondendo, mas sem nada marcado.' };
}
async function login(db: Db) {
 await db.all(sql`select 1 from auth_usuarios limit 1`); await db.all(sql`select 1 from auth_sessoes limit 1`);
 return { ok: true, detalhe: 'Respondendo.' };
}
const EXAMES = [['videos', videos, 'PLAYER-%'], ['agenda', agenda, 'SITE-%'], ['login', login, 'CONTA-%']] as const;
/** Testa de verdade, direto no banco: a cópia de reserva que o público vê não esconde a queda daqui. */
const saude: Leitura = async db => ({ em: Date.now(), exames: await Promise.all(EXAMES.map(async ([id, testar, codigo]): Promise<Exame> => {
 try {
  const r = await testar(db), [f] = await db.all<{ n: number }>(sql`select coalesce(max(ultima_em),0) n from falhas_site where codigo like ${codigo} and ultima_em>${Date.now() - HORA}`).catch(() => [{ n: 0 }]);
  return { id, ...r, falhou: Number(f?.n || 0) };
 } catch { return { id, ok: false, detalhe: 'Não respondeu agora.', falhou: 0 }; }
})) });
export const leituras: Record<string, Leitura> = {}, escritas: Record<string, Escrita> = {}, escritasEquipe: Record<string, Escrita> = {};
export const leiturasEquipe: Record<string, Leitura> = { saude };

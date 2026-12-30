// Monta a cópia pública (vídeos, agenda, destaques e acervo) a partir da cópia de segurança do banco.
// Uso: node scripts/guardar-publico.mjs <copia.sql> <pasta de saída>
// Usa as mesmas leituras do site, então só sai daqui o que qualquer visitante já pode ver.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const [copia, saida] = process.argv.slice(2);
if (!copia || !saida) { console.error('Informe a cópia e a pasta de saída.'); process.exit(1); }
const sqlite = new DatabaseSync(':memory:');
sqlite.exec('PRAGMA foreign_keys=OFF');
sqlite.exec(readFileSync(copia, 'utf8'));
class Pronta {
  constructor(q, p = []) { this.q = q; this.p = p; }
  bind(...p) { return new Pronta(this.q, p); }
  async raw() { const s = sqlite.prepare(this.q); s.setReturnArrays(true); return s.all(...this.p); }
  async all() { return { success: true, results: sqlite.prepare(this.q).all(...this.p), meta: {} }; }
  async run() { sqlite.prepare(this.q).run(...this.p); return { success: true, results: [], meta: {} }; }
}
globalThis.__guardarEnv = { DB: { prepare: q => new Pronta(q), batch: async l => Promise.all(l.map(s => s.all())) } };
registerHooks({ resolve(nome, contexto, seguir) {
  if (nome === 'cloudflare:workers') return { url: 'data:text/javascript,export const env=globalThis.__guardarEnv', shortCircuit: true };
  try { return seguir(nome, contexto); }
  catch (erro) { if (nome.startsWith('.')) for (const fim of ['.ts', '/index.ts']) { const url = new URL(nome + fim, contexto.parentURL); if (existsSync(url)) return seguir(url.href, contexto); } throw erro; }
} });
const { getDb } = await import('../db/index.ts');
const { obterAcervo } = await import('../lib/servidor/catalogo-administrativo.ts');
const { obterEpisodiosPublicos } = await import('../lib/servidor/temporadas.ts');
const { obterBanners } = await import('../lib/servidor/banners.ts');
const { leituras } = await import('../lib/servidor/horarios.ts');
const db = getDb();
mkdirSync(saida, { recursive: true });
const gravar = (nome, v) => writeFileSync(`${saida}/${nome}.json`, JSON.stringify(v));
const acervo = await obterAcervo(db);
gravar('acervo', acervo);
gravar('agenda', await leituras.agenda(db, null, new URLSearchParams()));
gravar('banners', { banners: await obterBanners(db) });
let videos = 0;
for (const t of acervo.catalogo) { const r = await obterEpisodiosPublicos(db, t.id, process.env.SITE_URL); videos += r.episodios.length; gravar(`episodios-${t.id}`, r); }
console.log(`Cópia pública: ${acervo.catalogo.length} títulos e ${videos} vídeos.`);

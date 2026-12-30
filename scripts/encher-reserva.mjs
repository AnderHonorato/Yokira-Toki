// Deixa o banco reserva igual a uma cópia do principal, de uma vez só: se algo falhar no meio, fica como estava.
// Uso: RESERVA_URL=https://… [RESERVA_TOKEN=…] node scripts/encher-reserva.mjs copias/<arquivo>.sql
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
const url = process.env.RESERVA_URL?.replace(/\/$/, ''), token = process.env.RESERVA_TOKEN, copia = process.argv[2];
if (!url || !copia) { console.error('Informe RESERVA_URL e a cópia.'); process.exit(1); }
const local = new DatabaseSync(':memory:'); local.exec('PRAGMA foreign_keys=OFF'); local.exec(readFileSync(copia, 'utf8'));
// Migrações que ainda não chegaram ao principal entram aqui, para o reserva servir à versão nova do site.
const feitas = new Set(local.prepare('select name from d1_migrations').all().map(x => x.name)), pasta = new URL('../drizzle/', import.meta.url);
for (const arq of readdirSync(pasta).filter(a => a.endsWith('.sql')).sort()) if (!feitas.has(arq)) for (const c of readFileSync(new URL(arq, pasta), 'utf8').split('--> statement-breakpoint')) if (c.trim()) local.exec(c);
// Avisos de nível muito antigos não aparecem em lugar nenhum: o reserva fica só com os últimos de cada pessoa.
local.exec(`delete from notificacoes where tipo='nivel' and id not in (select id from (select id,row_number() over (partition by usuario_id order by cast(substr(evento,7) as integer) desc) n from notificacoes where tipo='nivel') where n<=60)`);
const celula = v => v === null ? { type: 'null' } : typeof v === 'number' ? Number.isSafeInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v } : typeof v === 'string' ? { type: 'text', value: v } : { type: 'blob', base64: Buffer.from(v).toString('base64') };
let baton = null;
async function enviar(comandos, fechar = false) {
 const r = await fetch(`${url}/v2/pipeline`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ baton, requests: [...comandos.map(([sql, args = []]) => ({ type: 'execute', stmt: { sql, args } })), ...(fechar ? [{ type: 'close' }] : [])] }) });
 if (!r.ok) throw new Error(`reserva respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
 const d = await r.json(); baton = d.baton;
 const ruim = d.results.findIndex(x => x.type === 'error'); if (ruim >= 0) throw new Error(`${d.results[ruim].error.message} em ${comandos[ruim]?.[0].slice(0, 120)}`);
 return d.results.map(x => x.response?.result);
}
const nome = n => `"${n.replaceAll('"', '""')}"`, objetos = local.prepare("select type,name,tbl_name,sql from sqlite_master where sql is not null and name not like 'sqlite_%' and name not like '_cf_%'").all();
const existe = await enviar([["select type,name from sqlite_master where name not like 'sqlite_%' and name not like '_litestream%' and name not like 'libsql_%'"]], true); baton = null;
const la = existe[0].rows.map(l => [l[0].value, l[1].value]);
if (la.some(([, n]) => n === '_diario')) { const [r] = await enviar([['select count(*) from _diario where falhou is null']], true); baton = null; if (Number(r.rows[0][0].value)) { console.error('O reserva tem gravações que ainda não voltaram para o principal. Nada foi trocado.'); process.exit(3); } }
const inicio = Date.now(); let total = 0;
try {
 await enviar([['PRAGMA foreign_keys=OFF'], ['BEGIN IMMEDIATE'], ...['trigger', 'view', 'index', 'table'].flatMap(t => la.filter(([tipo]) => tipo === t).map(([, n]) => [`DROP ${t.toUpperCase()} IF EXISTS ${nome(n)}`]))]);
 const tabelas = objetos.filter(o => o.type === 'table'); await enviar(tabelas.map(o => [o.sql]));
 let monte = [], peso = 0; const soltar = async () => { if (monte.length) await enviar(monte); monte = []; peso = 0; };
 for (const t of tabelas) {
  const colunas = local.prepare(`pragma table_info(${nome(t.name)})`).all().map(c => c.name), por = Math.max(1, Math.floor(900 / colunas.length)), linhas = local.prepare(`select * from ${nome(t.name)}`).all(); total += linhas.length;
  for (let i = 0; i < linhas.length; i += por) {
   const parte = linhas.slice(i, i + por), args = parte.flatMap(l => colunas.map(c => celula(l[c])));
   monte.push([`insert into ${nome(t.name)}(${colunas.map(nome)}) values ${parte.map(() => `(${colunas.map(() => '?')})`)}`, args]); peso += JSON.stringify(args).length; if (peso > 700_000) await soltar();
  }
 }
 await soltar();
 // Índices e gatilhos só depois dos dados, para nenhum gatilho disparar com a carga.
 await enviar([...['index', 'view', 'trigger'].flatMap(t => objetos.filter(o => o.type === t).map(o => [o.sql])), ['create table _diario(id text primary key not null,em integer not null,comandos text not null,falhou text)'], ['COMMIT']], true);
} catch (erro) { if (baton) await enviar([['ROLLBACK']], true).catch(() => {}); console.error('Falhou, nada mudou:', erro.message); process.exit(1); }
console.log(`Reserva pronto: ${objetos.filter(o => o.type === 'table').length} tabelas e ${total} linhas em ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);

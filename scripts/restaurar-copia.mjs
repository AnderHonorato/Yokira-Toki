// Transforma a cópia baixada em Administração num arquivo SQL que o wrangler aplica.
// Uso: node scripts/restaurar-copia.mjs yokira-copia-2026-12-29.json saida.sql [tabela,tabela]
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const nome = n => { if (!/^[a-z_0-9]+$/i.test(n)) throw new Error(`Nome inválido na cópia: ${n}`); return `"${n}"`; };
const valor = v => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? '1' : '0') : `'${String(v).replaceAll("'", "''")}'`;
/** Repõe e atualiza o que está na cópia. O que foi criado depois dela continua no banco. */
export function montarSql(copia, so) {
 if (copia?.formato !== 'yokira-copia' || copia.versao !== 1) throw new Error('Este arquivo não é uma cópia do Yokira.');
 const linhas = ['PRAGMA defer_foreign_keys=true;'];
 for (const [tabela, registros] of Object.entries(copia.dados)) {
  if (so && !so.includes(tabela)) continue;
  for (const r of registros) { const c = Object.keys(r); linhas.push(`INSERT INTO ${nome(tabela)}(${c.map(nome).join(',')}) VALUES(${c.map(k => valor(r[k])).join(',')}) ON CONFLICT DO UPDATE SET ${c.map(k => `${nome(k)}=excluded.${nome(k)}`).join(',')};`); }
 }
 return linhas.join('\n') + '\n';
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
 const [, , entrada, saida, so] = process.argv;
 if (!entrada || !saida) { console.error('Informe a cópia e o arquivo de saída.'); process.exit(1); }
 writeFileSync(saida, montarSql(JSON.parse(readFileSync(entrada, 'utf8')), so?.split(',')));
 console.log(`Pronto. Para aplicar: npx wrangler d1 execute DB --remote --file ${saida} --config dist/server/wrangler.json`);
}

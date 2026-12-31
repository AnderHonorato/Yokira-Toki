// Compila e publica o Yokira na sua conta Cloudflare.
// Uso: D1_ID=<id do banco> node scripts/publicar-cloudflare.mjs [--simular]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';

const id = process.env.D1_ID;
const simular = process.argv.includes('--simular');
if (!/^[0-9a-f-]{36}$/.test(id || '')) {
  console.error('Defina D1_ID com o identificador mostrado por: npx wrangler d1 create yokira');
  process.exit(1);
}
// Endereço do banco reserva. A chave fica só na Cloudflare, no segredo RESERVA_TOKEN; sem ela, o reserva não é usado.
process.env.RESERVA_URL ??= 'https://yokirabase-anderhonorato.aws-sa-east-1.turso.io';
if (process.env.HTTPS_PROXY) process.env.NODE_USE_ENV_PROXY ??= '1';
const rodar = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const wrangler = 'node_modules/wrangler/bin/wrangler.js';
const caminho = 'dist/server/wrangler.json';

// Nada vai ao ar com teste quebrado.
rodar('scripts/testar.mjs');
rodar('scripts/run-framework.mjs', 'build');
const config = JSON.parse(readFileSync(caminho, 'utf8'));
config.name = config.topLevelName = 'yokira';
config.d1_databases = [{ binding: 'DB', database_name: 'yokira', database_id: id, migrations_dir: '../../drizzle' }];
config.r2_buckets = process.env.SEM_R2 ? [] : [{ binding: 'BUCKET', bucket_name: 'yokira-midia' }];
// Acessos por minuto de cada rede: páginas e dados; e avisos de falha enviados pelo navegador.
config.ratelimits = [{ name: 'LIMITE_VISITA', namespace_id: '7001', simple: { limit: 600, period: 60 } }, { name: 'LIMITE_FALHA', namespace_id: '7002', simple: { limit: 10, period: 60 } }];
// O servidor lê daqui a cópia pública quando o banco falha.
config.assets = { ...config.assets, binding: 'ASSETS' };
if (process.env.RESERVA_URL) config.vars = { ...config.vars, RESERVA_URL: process.env.RESERVA_URL };
config.triggers = { crons: ['*/15 * * * *'] };
config.vars = { ...config.vars, HOSPEDAGEM_PROPRIA: '1', VERSAO: `${readFileSync('dist/server/BUILD_ID', 'utf8').trim()}-${Date.now().toString(36)}` };
writeFileSync(caminho, JSON.stringify(config));

if (simular) rodar(wrangler, 'deploy', '--config', caminho, '--dry-run');
else {
  // SEM_BANCO=1 publica só o código, para quando o limite diário do banco acabou. A migração pendente fica para a próxima vez.
  if (!process.env.SEM_BANCO) {
    // Antes de mexer no banco: anota o ponto de volta e guarda uma cópia completa fora do git.
    mkdirSync('copias', { recursive: true });
    rodar(wrangler, 'd1', 'time-travel', 'info', 'yokira', '--config', caminho);
    rodar(wrangler, 'd1', 'export', 'yokira', '--remote', '--config', caminho, '--output', `copias/${new Date().toISOString().replace(/[:.]/g, '-')}.sql`);
    rodar(wrangler, 'd1', 'migrations', 'apply', 'DB', '--remote', '--config', caminho);
  }
  const copia = existsSync('copias') && readdirSync('copias').filter(a => a.endsWith('.sql')).sort().at(-1);
  if (copia) rodar('scripts/guardar-publico.mjs', `copias/${copia}`, 'dist/client/guardado');
  // Com cópia nova do principal, o banco reserva começa igual a ele.
  if (copia && process.env.RESERVA_URL && !process.env.SEM_BANCO) try { rodar('scripts/encher-reserva.mjs', `copias/${copia}`); } catch { console.error('O banco reserva não foi atualizado; o site segue com a cópia anterior.'); }
  rodar(wrangler, 'deploy', '--config', caminho);
}
// Deixa as páginas principais montadas antes de alguém pedir.
if (!simular && process.env.SITE_URL) for (const p of ['/', '/acervo', '/agenda', '/comunidade', '/jogos', '/salas', '/?p=perfil', '/?p=admin']) {
  await fetch(new URL(p, process.env.SITE_URL), { headers: { accept: 'text/html' } }).then(r => r.text()).catch(() => {});
}

// Compila e publica o Yokira na sua conta Cloudflare.
// Uso: D1_ID=<id do banco> node scripts/publicar-cloudflare.mjs [--simular]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const id = process.env.D1_ID;
const simular = process.argv.includes('--simular');
if (!/^[0-9a-f-]{36}$/.test(id || '')) {
  console.error('Defina D1_ID com o identificador mostrado por: npx wrangler d1 create yokira');
  process.exit(1);
}
const rodar = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit' });
const wrangler = 'node_modules/wrangler/bin/wrangler.js';
const caminho = 'dist/server/wrangler.json';

rodar('scripts/run-framework.mjs', 'build');
const config = JSON.parse(readFileSync(caminho, 'utf8'));
config.name = config.topLevelName = 'yokira';
config.d1_databases = [{ binding: 'DB', database_name: 'yokira', database_id: id, migrations_dir: '../../drizzle' }];
config.r2_buckets = process.env.SEM_R2 ? [] : [{ binding: 'BUCKET', bucket_name: 'yokira-midia' }];
config.vars = { ...config.vars, HOSPEDAGEM_PROPRIA: '1' };
writeFileSync(caminho, JSON.stringify(config));

if (simular) rodar(wrangler, 'deploy', '--config', caminho, '--dry-run');
else {
  rodar(wrangler, 'd1', 'migrations', 'apply', 'DB', '--remote', '--config', caminho);
  rodar(wrangler, 'deploy', '--config', caminho);
}

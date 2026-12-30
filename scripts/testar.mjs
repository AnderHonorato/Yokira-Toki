// Roda todos os testes e para se algum falhar. Uso: node scripts/testar.mjs
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const arquivos = ['lib', 'lib/servidor'].flatMap(p => readdirSync(p).filter(a => a.endsWith('.test.mjs')).map(a => `${p}/${a}`));
const { stdout, stderr } = spawnSync(process.execPath, ['--test', '--test-concurrency=3', '--test-reporter=tap', ...arquivos], { encoding: 'utf8', maxBuffer: 256e6 });
const passaram = Number(stdout.match(/^# pass (\d+)/m)?.[1] || 0), falhas = [...stdout.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1].trim());
console.log(`${passaram} testes passaram.`);
if (!passaram || falhas.length) {
  console.error(falhas.length ? `Falharam:\n- ${falhas.join('\n- ')}` : `Os testes não rodaram.\n${stderr.slice(-2000)}`);
  process.exit(1);
}

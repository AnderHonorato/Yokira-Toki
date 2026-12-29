import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
// O começo do teste social monta o banco em memória; aqui reaproveitamos só essa parte.
const base = readFileSync(new URL('./social.test.mjs', import.meta.url), 'utf8').split("const {getDb}=")[0].replaceAll('import.meta.url', JSON.stringify(import.meta.url)).replace(/^import .*$/gm, '');
const { DatabaseSync } = await import('node:sqlite'), fs = await import('node:fs'), { registerHooks } = await import('node:module');
const sqlite = new Function('DatabaseSync', 'existsSync', 'readFileSync', 'readdirSync', 'registerHooks', `${base}; return sqlite;`)(DatabaseSync, fs.existsSync, fs.readFileSync, fs.readdirSync, registerHooks);
const { getDb } = await import('../../db/index.ts');
const { garantirPerfil, obterPerfilPublico, salvarPerfilSocial } = await import('./social.ts');
const { leituras, escritas } = await import('./atividade-publica.ts');
const db = getDb();
const pessoa = id => { sqlite.prepare('insert into usuarios(id,nome,criado_em) values(?,?,1000)').run(id, id); return { id, nome: id, papel: 'membro', suspenso: false, xp: 0, criadoEm: 1000 }; };
const dono = pessoa('dono'), visita = pessoa('visita');
const ver = (u, handle) => leituras['atividade-publica'](db, u, new URLSearchParams({ handle }));
const dados = handle => ({ nome: 'Pessoa', handle, bio: '', publico: true, mostrarConquistas: true });

test('um @ que virou reservado continua abrindo e salvando para quem já o tinha, e ninguém novo o pega', async () => {
 await garantirPerfil(db, dono); await garantirPerfil(db, visita);
 sqlite.prepare("update perfis_sociais set handle='admin',publico=1 where usuario_id='dono'").run();
 assert.equal((await obterPerfilPublico(db, 'admin', visita)).perfil.handle, 'admin');
 await salvarPerfilSocial(db, dono, dados('admin'));
 await assert.rejects(() => salvarPerfilSocial(db, visita, dados('suporte')), /reservado/);
});
test('cada dado escondido some para as visitas e continua à vista do dono', async () => {
 const antes = await ver(visita, 'admin');
 assert.equal(antes.proprio, false); assert.equal(antes.desde, 1000); assert.equal(antes.episodios, 0);
 for (const dado of ['desde', 'episodios', 'dias', 'emblemas', 'assistindo', 'visto']) await escritas['atividade-mostrar'](db, dono, { dado, mostrar: false });
 await escritas['atividade-mostrar'](db, dono, { dado: 'desde', mostrar: false });
 const depois = await ver(visita, 'admin');
 assert.deepEqual([depois.desde, depois.episodios, depois.dias, depois.emblemas, depois.assistindo, depois.visto], Array(6).fill(null));
 assert.deepEqual(depois.ocultos, [], 'a visita não descobre o que foi escondido');
 assert.equal((await obterPerfilPublico(db, 'admin', visita)).perfil.criadoEm, 0);
 const meu = await ver(dono, 'admin'); assert.equal(meu.desde, 1000); assert.equal(meu.ocultos.length, 6);
 await escritas['atividade-mostrar'](db, dono, { dado: 'desde', mostrar: true });
 assert.equal((await ver(visita, 'admin')).desde, 1000); assert.equal((await ver(visita, 'admin')).episodios, null);
});
test('a última visita só aparece para amigos, e a escolha exige conta e dado válido', async () => {
 await escritas['atividade-mostrar'](db, dono, { dado: 'visto', mostrar: true });
 sqlite.prepare("insert into presenca_viva(usuario_id,em) values('dono',5000)").run();
 assert.equal((await ver(visita, 'admin')).visto, null); assert.equal((await ver(dono, 'admin')).visto, 5000);
 await assert.rejects(() => escritas['atividade-mostrar'](db, null, { dado: 'visto', mostrar: false }));
 await assert.rejects(() => escritas['atividade-mostrar'](db, dono, { dado: 'email', mostrar: false }), /Escolha/);
});

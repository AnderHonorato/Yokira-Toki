import { sql } from 'drizzle-orm';
import { gravarConfiguracao, lerConfiguracao } from './configuracoes';
import { entrar, preparar, type Escrita, type Leitura } from './comunidade-base';
import { equipeAtiva, loteAtomico, podeModerar, type Db, type Usuario } from './permissoes';
import { ErroApi } from './validacao';

export const lerRegraIdade = (db: Db) => lerConfiguracao(db, 'idade', { chat: false });
const DIA = 86_400_000, TENTATIVAS = 5;
export const lerIdade: Leitura = async (db, visitante) => {
 const eu = entrar(visitante).id, [l] = await db.all<{ adulto: number }>(sql`select adulto from verificacoes_idade where usuario_id=${eu}`);
 return { adulto: !!l?.adulto, regra: await lerRegraIdade(db) };
};
/** A estimativa é feita no aparelho da pessoa e pode ser burlada: serve de filtro leve, não de prova de idade. */
export const guardarIdade: Escrita = async (db, usuario, p) => {
 await preparar(db, usuario);
 if (typeof p.adulto !== 'boolean') throw new ErroApi('Resultado inválido.');
 const agora = Date.now(), [r] = await loteAtomico(db, [sql`insert into verificacoes_idade(usuario_id,adulto,tentativas,criado_em) values(${usuario.id},${p.adulto ? 1 : 0},1,${agora})
  on conflict(usuario_id) do update set adulto=max(adulto,excluded.adulto),tentativas=case when criado_em<${agora - DIA} then 1 else tentativas+1 end,criado_em=case when criado_em<${agora - DIA} then ${agora} else criado_em end
  where tentativas<${TENTATIVAS} or criado_em<${agora - DIA} returning adulto`]);
 const [linha] = (r.results || []) as { adulto: number }[];
 if (!linha) throw new ErroApi('Você já tentou bastante hoje. Amanhã dá para tentar de novo.', 429);
 return { adulto: !!linha.adulto };
};
export const configurarIdade: Escrita = async (db, usuario, p) => {
 const [ativa] = await db.all(sql`select 1 where ${equipeAtiva(usuario.id, true)}`);
 if (!ativa) throw new ErroApi('Só administradores podem fazer isso.', 403);
 if (typeof p.chat !== 'boolean') throw new ErroApi('Escolha se o chat pede a verificação.');
 await loteAtomico(db, [gravarConfiguracao('idade', { chat: p.chat })]);
 return { regra: { chat: p.chat } };
};
export async function exigirIdadeNoChat(db: Db, usuario: Usuario) {
 if (podeModerar(usuario) || !(await lerRegraIdade(db)).chat) return;
 const [ok] = await db.all(sql`select 1 from verificacoes_idade where usuario_id=${usuario.id} and adulto=1`);
 if (!ok) throw new ErroApi('Antes de conversar, faça a verificação de idade no seu perfil.', 403);
}

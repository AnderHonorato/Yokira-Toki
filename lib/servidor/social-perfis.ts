import { sql } from 'drizzle-orm';
import { loteAtomico, type Db, type Usuario } from './permissoes';
import { NOME_DA_EQUIPE, nomeDaEquipe } from './nomes';
import { ErroApi, texto } from './validacao';
import { listarConquistas, listarDestaquesConquistas, obterFrasePerfil, sincronizarConquistas } from './conquistas';
import { mapaCategorias } from './categorias';
import { mesclarVisual,validarVisualPerfil,podeEquiparVisual,inventarioPerfil,visualEquipado } from './personalizacao-perfil';
import { imagemPerfil, imagemPropria, obterAtividadePerfil } from './perfis-ricos';
import type { PerfilSocial } from '../social';
import { escondidos } from '../atividade-publica';
import { planoDe } from './apoiadores';
import { fraseVisivel } from '../frases';
import { ativoSocial, colunasPessoa, garantirPerfil, lerHandle, limitarSocial, nomeSeguro, normalizarHandle, pessoa, relacaoSql, sugestaoHandle } from './social-base';

type LinhaPerfil = { ocultos: string } & Omit<PerfilSocial, 'publico' | 'mostrarConquistas' | 'visual'> & { visual:string; publico: boolean | number; mostrarConquistas: boolean | number };
async function lerPerfil(db: Db, handle: string, usuario: Usuario | null): Promise<PerfilSocial> {
 const id = usuario?.id || '';
 const [linha] = await db.all<LinhaPerfil>(sql`select ${colunasPessoa},${relacaoSql(id)},p.bio,p.publico,
  p.mostrar_conquistas as mostrarConquistas,p.ocultos,p.atualizado_em as atualizadoEm,p.avatar,p.banner,p.visual,
  p.compartilhar_atividade as compartilharAtividade,max(0,u.xp) as xp,u.criado_em as criadoEm from perfis_sociais p
  join usuarios u on u.id=p.usuario_id left join amizades a on a.usuario_a=min(${id},u.id) and a.usuario_b=max(${id},u.id)
  where p.handle=${handle} and u.suspenso=0 and not exists(select 1 from bloqueios_sociais where
   (autor_id=${id} and alvo_id=u.id) or (autor_id=u.id and alvo_id=${id}))
  and (p.publico=1 or u.id=${id} or (a.estado='aceita' and ${ativoSocial(id)})) limit 1`);
 if (!linha) throw new ErroApi('Perfil não encontrado ou indisponível.', 404);
 const conquistas = linha.mostrarConquistas || linha.id === id ? await listarDestaquesConquistas(db, linha.id) : [];
 const frase = linha.mostrarConquistas || linha.id === id ? await obterFrasePerfil(db, linha.id) : '';
 const visual=await visualEquipado(db,linha.id,linha.visual);
 const plano = await planoDe(db, linha.id);
 return { ...pessoa(linha), visual, avatar: linha.avatar, banner:linha.id===id||visual.capa==='pessoal'?linha.banner:'', compartilharAtividade: !!linha.compartilharAtividade,
  xp: Number(linha.xp), criadoEm: linha.id === id || !escondidos(linha.ocultos).includes('desde') ? Number(linha.criadoEm) : 0, atividade: await obterAtividadePerfil(db, linha.id, id), bio: linha.bio, publico: !!linha.publico, mostrarConquistas: !!linha.mostrarConquistas, atualizadoEm: Number(linha.atualizadoEm), frase: fraseVisivel(frase, plano === 'yokira'), plano, conquistas };
}
/** `completo`: a página do perfil recebe tudo de uma vez, com uma conferência de emblemas em vez de duas. */
export async function obterPerfilSocial(db: Db, usuario: Usuario, completo = false) {
 const handle = await garantirPerfil(db, usuario), painel = completo ? await listarConquistas(db, usuario) : undefined;
 if (!completo) await loteAtomico(db,sincronizarConquistas(usuario.id,await mapaCategorias(db)));
 return { ...(painel ? { painel } : {}), perfil: await lerPerfil(db, handle, usuario),inventario:await inventarioPerfil(db,usuario.id) };
}
export async function obterPerfilPublico(db: Db, handle: unknown, usuario: Usuario | null = null) {
 return { perfil: await lerPerfil(db, lerHandle(handle), usuario) };
}
export async function salvarPerfilSocial(db: Db, usuario: Usuario, dados: Record<string, unknown>) {
 const permitidos = new Set(['acao','nome','handle','bio','publico','mostrarConquistas','avatar','banner','compartilharAtividade','visual']);
 if (Object.keys(dados).some(k => !permitidos.has(k))) throw new ErroApi('Campo de perfil não permitido.');
 const nome = texto(dados.nome, 'Nome público', 2, 60), bio = texto(dados.bio, 'Biografia', 0, 280), handle = lerHandle(dados.handle);
 if (nomeSeguro(nome) !== nome || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(bio)) throw new ErroApi('Não publique emails no nome ou na biografia.');
 if (nome !== usuario.nome && usuario.papel !== 'administrador' && await nomeDaEquipe(db, nome, usuario.id)) throw new ErroApi(NOME_DA_EQUIPE);
 if (typeof dados.publico !== 'boolean' || typeof dados.mostrarConquistas !== 'boolean') throw new ErroApi('Escolha a privacidade do perfil.');
 const pedido=dados.visual===undefined?undefined:validarVisualPerfil(dados.visual);
 const avatar = dados.avatar === undefined ? undefined : imagemPerfil(dados.avatar), banner = dados.banner === undefined ? undefined : imagemPerfil(dados.banner);
 if (dados.compartilharAtividade !== undefined && typeof dados.compartilharAtividade !== 'boolean') throw new ErroApi('Escolha se deseja compartilhar sua atividade.');
 await limitarSocial(db, usuario);
 normalizarHandle(handle, await garantirPerfil(db, usuario));
 if(pedido)await loteAtomico(db,sincronizarConquistas(usuario.id,await mapaCategorias(db)));
 const mescla=pedido&&await mesclarVisual(db,usuario.id,pedido),visual=mescla?.visual;
 let alterado;
 try {
  [alterado] = await loteAtomico(db, [sql`update perfis_sociais set handle=${handle},bio=${bio},publico=${dados.publico ? 1 : 0},
   mostrar_conquistas=${dados.mostrarConquistas ? 1 : 0},visual=${visual!==undefined?sql`${JSON.stringify(visual)}`:banner===undefined?sql`visual`:sql`case when ${banner}<>'' and banner<>${banner} then json_set(visual,'$.capa','pessoal') when ${banner}='' and json_extract(visual,'$.capa')='pessoal' then json_set(visual,'$.capa','origem') else visual end`},avatar=${avatar === undefined ? sql`avatar` : avatar},
   banner=${banner === undefined ? sql`banner` : banner},compartilhar_atividade=${dados.compartilharAtividade === undefined ? sql`compartilhar_atividade` : dados.compartilharAtividade ? 1 : 0},atualizado_em=max(atualizado_em+1,${Date.now()})
   where usuario_id=${usuario.id} and ${ativoSocial(usuario.id)} and ${avatar === undefined ? sql`1=1` : imagemPropria(avatar, 'avatar', usuario.id)}
   and ${banner === undefined ? sql`1=1` : imagemPropria(banner, 'banner', usuario.id)}
   and ${visual===undefined?sql`1=1`:podeEquiparVisual(usuario.id,visual,banner===undefined?sql`perfis_sociais.banner`:sql`${banner}`,mescla!.mudou)} returning usuario_id`,
   sql`update usuarios set nome=${nome} where id=${usuario.id} and suspenso=0 and changes()>0`]);
 } catch (erro) {
  const [ocupado] = await db.all(sql`select 1 from perfis_sociais where handle=${handle} and usuario_id<>${usuario.id}`);
  if (ocupado) throw new ErroApi(`Este @ já está em uso. Sugestão disponível: @${await sugestaoHandle(db, handle, usuario.id)}.`, 409);
  throw erro;
 }
 if (!alterado.results.length) throw new ErroApi('Sua conta está inativa, a imagem não pertence ao perfil ou a recompensa ainda está bloqueada.', 403);
 return { ok: true, ...await obterPerfilSocial(db, usuario) };
}

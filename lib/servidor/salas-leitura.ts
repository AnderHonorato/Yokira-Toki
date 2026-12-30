import { sql } from 'drizzle-orm';
import { bordaSql,comBorda } from './borda';
import type { SalaResumo, SalaDetalhe, MembroSala, MensagemSala } from '../salas';
import { loteAtomico,type Db,type Usuario } from './permissoes';
import { ErroApi, identificador } from './validacao';
import { acesso,AUSENTE_MS,gestaoDono,naSala } from './salas-base';
import { obterEpisodiosPublicos } from './temporadas';

type LinhaSala={id:string;titulo_id:string;episodio_id:string;dono_id:string;modo:'dupla'|'grupo';trancada:number;convite:string;pausado:number;posicao:number;revisao:number;atualizado_em:number;criado_em:number;participantes:number};
const resumo=(s:LinhaSala):SalaResumo=>({id:s.id,tituloId:s.titulo_id,episodioId:s.episodio_id,donoId:s.dono_id,modo:s.modo,participantes:s.participantes,trancada:!!s.trancada,criadoEm:s.criado_em});
export async function obterSalas(db:Db,usuario:Usuario):Promise<{salas:SalaResumo[]}> {
 if(usuario.suspenso)throw new ErroApi('Sua conta está suspensa.',403);
 consumirLeitura(usuario.id,'listar',30);
 const salas=await db.all<LinhaSala & {disponivel:number}>(sql`select s.*,${acesso(usuario.id)} disponivel,(select count(*) from sala_membros m where m.sala_id=s.id and ${naSala()}) participantes
 from salas s where (${acesso(usuario.id)} or ${gestaoDono(usuario.id)}) order by (s.dono_id=${usuario.id}) desc,s.criado_em desc limit 30`);
 return {salas:salas.map(s=>({...resumo(s),disponivel:!!s.disponivel,propria:s.dono_id===usuario.id}))};
}
/** `leve` é a consulta de rotina: não relê o episódio, que o aparelho já tem. */
export async function obterSala(db:Db,usuario:Usuario,valor:unknown,origem?:string,leve=false):Promise<Omit<SalaDetalhe,'episodio'>&Partial<Pick<SalaDetalhe,'episodio'>>> {
 const id=identificador(valor);
 if(usuario.suspenso)throw new ErroApi('Sua conta está suspensa.',403);
 consumirLeitura(usuario.id,'ler',90);
 const [s]=await db.all<LinhaSala>(sql`select s.*,(select count(*) from sala_membros m where m.sala_id=s.id and ${naSala()}) participantes
 from salas s where s.id=${id} and ${acesso(usuario.id)}`);
 if(!s)throw new ErroApi('Sala não encontrada ou acesso indisponível.',404);
 const agora=Date.now(),[eu]=await db.all<{visto:number}>(sql`select visto_em visto from sala_membros where sala_id=${id} and usuario_id=${usuario.id}`);
 if(s.dono_id!==usuario.id&&eu.visto<agora-AUSENTE_MS&&s.participantes>=(s.modo==='dupla'?2:12)){
  await loteAtomico(db,[sql`update sala_membros set ativo=0 where sala_id=${id} and usuario_id=${usuario.id}`]);
  throw new ErroApi('Sua vaga foi ocupada enquanto você esteve fora. Peça um novo convite.',404);
 }
 // Uma gravação a cada 45 segundos basta para segurar a vaga.
 if(eu.visto<agora-45000)await loteAtomico(db,[sql`update sala_membros set visto_em=${agora} where sala_id=${id} and usuario_id=${usuario.id} and ativo=1`]);
 const [membros,mensagens,conteudo]=await Promise.all([
  db.all<MembroSala&{borda?:string}>(sql`select m.usuario_id usuarioId,case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end nome,(m.usuario_id=s.dono_id) dono,coalesce((select avatar from perfis_sociais where usuario_id=u.id),'') avatar,${bordaSql(sql`u.id`)} borda from sala_membros m join usuarios u on u.id=m.usuario_id
   join salas s on s.id=m.sala_id where s.id=${id} and ${naSala()} and u.suspenso=0 and ${acesso(usuario.id)} order by m.entrou_em,m.usuario_id limit 12`),
  db.all<MensagemSala>(sql`select msg.id,msg.autor_id autorId,case when instr(u.nome,'@')>0 then 'Membro Yokira' else u.nome end nome,msg.corpo,msg.criado_em criadoEm from sala_mensagens msg join usuarios u on u.id=msg.autor_id
   join salas s on s.id=msg.sala_id where s.id=${id} and msg.oculto=0 and u.suspenso=0 and ${acesso(usuario.id)}
   and not exists(select 1 from bloqueios_sociais bs where (bs.autor_id=${usuario.id} and bs.alvo_id=msg.autor_id) or (bs.alvo_id=${usuario.id} and bs.autor_id=msg.autor_id))
   order by msg.criado_em desc,msg.id desc limit 80`),
  leve?null:obterEpisodiosPublicos(db,s.titulo_id,origem)
 ]);
 const episodio=conteudo?.episodios.find(e=>e.id===s.episodio_id);
 // Revalida após as consultas paralelas: expulsão, bloqueio e encerramento cancelam todo o DTO.
 const [ainda]=await db.all(sql`select 1 from salas s where s.id=${id} and ${acesso(usuario.id)}`);
 if((!leve&&!episodio)||!ainda)throw new ErroApi('Sala ou episódio indisponível.',404);
 return {...resumo(s),...(s.dono_id===usuario.id?{convite:s.convite}:{}),membros:membros.map(m=>({...comBorda(m),dono:!!m.dono})),mensagens:mensagens.reverse(),
  estado:{pausado:!!s.pausado,posicao:s.posicao,revisao:s.revisao,atualizadoEm:s.atualizado_em,servidorEm:Date.now()},
  ...(episodio?{episodio:{titulo:episodio.titulo,poster:episodio.poster,fontes:episodio.fontes||[]}}:{})};
}

/** Só para segurar abuso, na memória do servidor: contar no banco gastaria uma gravação por consulta. */
const leituras=new Map<string,{fim:number;n:number}>();
function consumirLeitura(usuarioId:string,nome:string,max:number) {
 const agora=Date.now(),chave=`${usuarioId}:${nome}`,l=leituras.get(chave);
 if(leituras.size>5000)for(const [k,v] of leituras)if(v.fim<agora)leituras.delete(k);
 if(!l||l.fim<agora)leituras.set(chave,{fim:agora+60000,n:1});
 else if(++l.n>max)throw new ErroApi('Muitas consultas seguidas. Aguarde um minuto.',429);
}

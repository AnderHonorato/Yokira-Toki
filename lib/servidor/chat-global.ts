import {sql} from 'drizzle-orm';
import {obterAcervo} from './catalogo-administrativo';
import {apagarVencidas,lerRegras,limiteChat} from './chat-regras';
import {exigirAtivo,podeModerar,type Db,type Usuario} from './permissoes';
import {ErroApi} from './validacao';
import {planoSql} from './apoiadores';
import {visualComPlano} from '../personalizacao-perfil';
import {fraseVisivel} from '../frases';
import {relacaoSql,nomeSeguro} from './social-base';
import type {AnuncioChat,ChatIgual,MensagemChat,PainelChat} from '../chat';
import {obterConquista,RARIDADES} from '../conquistas';
import {episodioSalaPublico,naSala} from './salas-base';
import {reacoesSql,type Reacao} from './reacoes';

/** O visual do plano é conferido a cada leitura: acabou o prazo, some também das mensagens antigas. */
type Vestido={moldura:string|null;efeito:string|null;destaque:string|null;plano:string|null;frase:string|null;emblema:string|null};
const visualChat=()=>sql`json_extract(p.visual,'$.moldura') moldura,json_extract(p.visual,'$.nome') efeito,json_extract(p.visual,'$.chat') destaque,${planoSql(sql`u.id`)} plano,
   case when p.mostrar_conquistas=1 and json_extract(p.visual,'$.chat')='frase' then (select frase from vitrine_perfil where usuario_id=u.id) end frase,
   case when p.mostrar_conquistas=1 and json_extract(p.visual,'$.chat')='emblema' then (select badge_id from conquistas_destaques where usuario_id=u.id order by posicao limit 1) end emblema`;
function vestir(l:Vestido):Pick<MensagemChat['autor'],'moldura'|'premium'|'destaque'>{
 const premium=l.plano==='yokira',tipo=visualComPlano('chat',l.destaque,l.plano);
 return {moldura:visualComPlano('moldura',l.moldura,l.plano),...(premium?{premium}:{}),...(premium&&tipo!=='discreto'?{destaque:{tipo,efeito:visualComPlano('nome',l.efeito,l.plano),...(l.frase?{frase:fraseVisivel(l.frase,true)}:{}),...(l.emblema?{badgeId:l.emblema}:{})}}:{})};
}
type Linha=Vestido&{id:string;corpo:string;criadoEm:number;autorId:string;nome:string;handle:string;nivel:number;avatar:string;relacao:MensagemChat['autor']['relacao'];imagemId:string|null;salaId:string|null;tituloId:string|null;participantes:number;trancada:number;encerrada:number;modo:string;disponivel:number;participante:number;progresso:number;papel:string;spoiler:number;resposta:string|null;reacoes:string};
async function quemDigita(db:Db,id:string){
 const linhas=await db.all<{nome:string;total:number}>(sql`select u.nome,count(*) over() total from chat_digitando d join usuarios u on u.id=d.usuario_id
  where d.ate>${Date.now()} and u.id<>${id} and u.suspenso=0
  and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=u.id) or (b.autor_id=u.id and b.alvo_id=${id}))
  order by d.ate desc limit 2`);
 return {nomes:linhas.map(l=>nomeSeguro(l.nome)),total:Number(linhas[0]?.total||0)};
}
type Premio=Pick<Linha,'autorId'|'nome'|'handle'|'nivel'|'avatar'|'relacao'|'progresso'|keyof Vestido>&{tipo:string;titulo:string;badgeId:string|null;em:number};
/** Prêmios revelados nos últimos dois dias, em um resumo por pessoa. Quem oculta as conquistas não é anunciado. */
async function anunciosRecentes(db:Db,id:string,limite:number):Promise<AnuncioChat[]>{
 const linhas=await db.all<Premio>(sql`select n.tipo,n.titulo,n.badge_id badgeId,n.celebrada_em em,u.id autorId,u.nome,p.handle,p.avatar,
   cast(max(0,u.xp)/100 as integer)+1 nivel,max(0,u.xp)%100 progresso,${visualChat()},${relacaoSql(id)}
   from notificacoes n join usuarios u on u.id=n.usuario_id join perfis_sociais p on p.usuario_id=u.id
   left join amizades a on a.usuario_a=min(${id},u.id) and a.usuario_b=max(${id},u.id)
   where n.celebrada_em>${Math.max(limite,Date.now()-2*86400000)} and u.suspenso=0 and p.mostrar_conquistas=1
   and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=u.id) or (b.autor_id=u.id and b.alvo_id=${id}))
   order by n.celebrada_em desc limit 200`);
 // Prêmios da mesma pessoa com até três horas entre um e outro viram um resumo só. O horário do primeiro identifica o grupo.
 const grupos:Premio[][]=[],abertos=new Map<string,Premio[]>();
 for(const l of linhas.reverse()){const g=abertos.get(l.autorId);if(g&&l.em-g[g.length-1].em<=3*3600000)g.push(l);else{const novo=[l];abertos.set(l.autorId,novo);grupos.push(novo);}}
 const numero=(l:Premio)=>Number(l.titulo.match(/\d+/)?.[0]||0),peso=(l:Premio)=>{const c=obterConquista(l.badgeId||'');return c?RARIDADES.indexOf(c.raridade)*10+c.estagio:-1;};
 return grupos.flatMap(itens=>{
  const nivel=Math.max(0,...itens.filter(l=>l.tipo==='nivel').map(numero)),emblemas=itens.filter(l=>peso(l)>=0).sort((a,b)=>peso(b)-peso(a)),l=itens[0],fim=itens[itens.length-1];
  if(!nivel&&!emblemas.length)return [];
  return [{id:`${l.autorId}:${l.em}`,criadoEm:fim.em,nivel:nivel||null,badgeId:emblemas[0]?.badgeId||null,mais:Math.max(0,emblemas.length-1),
   autor:{id:l.autorId,nome:nomeSeguro(l.nome),handle:l.handle,nivel:l.nivel,relacao:l.relacao,avatar:l.avatar,...vestir(l),progresso:Number(l.progresso)}}];
 }).sort((a,b)=>b.criadoEm-a.criadoEm).slice(0,20);
}
/** O sinal dura poucos segundos: quem fecha a página some sozinho da lista. */
export async function sinalizarDigitacao(db:Db,usuario:Usuario,p:Record<string,unknown>){
 exigirAtivo(usuario);
 if(typeof p.ativo!=='boolean')throw new ErroApi('Sinal de digitação inválido.');
 const ate=p.ativo?Date.now()+8000:0;
 await db.run(sql`insert into chat_digitando(usuario_id,ate) select ${usuario.id},${ate} where exists(select 1 from usuarios where id=${usuario.id} and suspenso=0)
  on conflict(usuario_id) do update set ate=excluded.ate`);
 return {ok:true};
}
/** Impressão digital da conversa: uma consulta barata diz se vale montar tudo de novo. */
async function marcaChat(db:Db,id:string){
 const [l]=await db.all<{m:string}>(sql`select (select coalesce(max(criado_em),0)||':'||count(*) from chat_mensagens where oculto=0)||':'||(select coalesce(max(criado_em),0)||':'||count(*) from reacoes where lugar='chat')||':'||(select coalesce(max(celebrada_em),0) from notificacoes where celebrada_em>${Date.now()-2*86400000})||':'||
  coalesce((select atualizado_em from configuracoes where chave='chat'),0)||':'||(select count(*) from bloqueios_sociais where autor_id=${id} or alvo_id=${id}) m`);
 return l.m;
}
/** Cada leitura substitui a janela pública: ocultações e alterações de sala aparecem no próximo ciclo. */
export async function listarChatGlobal(db:Db,usuario:Usuario|null,aoApagar?:(chaves:string[])=>void,conhecida='',antes=0):Promise<PainelChat|ChatIgual>{
 const id=usuario?.id||'',marca=await marcaChat(db,id);
 if(conhecida&&conhecida===marca)return {igual:true,servidorEm:Date.now(),digitando:await quemDigita(db,id)};
 const regras=await lerRegras(db),limite=limiteChat(regras);
 const chaves=await apagarVencidas(db,limite);if(chaves.length)aoApagar?.(chaves);
 const linhas=await db.all<Linha>(sql`select c.id,c.corpo,c.spoiler,c.criado_em criadoEm,${reacoesSql('chat',sql`c.id`,id)},
   (select json_object('id',o.id,'nome',case when instr(ou.nome,'@')>0 then 'Membro Yokira' else ou.nome end,'corpo',case when trim(o.corpo)='' then 'Foto' else substr(o.corpo,1,140) end,'spoiler',o.spoiler=1) from chat_mensagens o join usuarios ou on ou.id=o.autor_id where o.id=c.resposta_id and o.oculto=0 and ou.suspenso=0 and o.criado_em>=${limite}
    and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=o.autor_id) or (b.autor_id=o.autor_id and b.alvo_id=${id}))) resposta,u.id autorId,u.nome,u.papel,p.handle,
   cast(max(0,u.xp)/100 as integer)+1 nivel,max(0,u.xp)%100 progresso,${visualChat()},p.avatar,${relacaoSql(id)},c.imagem_id imagemId,
   s.id salaId,s.titulo_id tituloId,s.trancada,s.encerrada,s.modo,${episodioSalaPublico()} disponivel,
   exists(select 1 from sala_membros meu where meu.sala_id=s.id and meu.usuario_id=${id} and meu.ativo=1 and meu.expulso=0) participante,
   (select count(*) from sala_membros m join usuarios membro on membro.id=m.usuario_id where m.sala_id=s.id and ${naSala()} and membro.suspenso=0) participantes
   from chat_mensagens c join usuarios u on u.id=c.autor_id join perfis_sociais p on p.usuario_id=u.id
   left join amizades a on a.usuario_a=min(${id},u.id) and a.usuario_b=max(${id},u.id)
   left join salas s on s.id=c.sala_id and s.dono_id=u.id
   where c.oculto=0 and u.suspenso=0 and c.criado_em>=${limite} ${antes?sql`and c.criado_em<${antes}`:sql``}
   and not exists(select 1 from bloqueios_sociais b where (b.autor_id=${id} and b.alvo_id=u.id) or (b.autor_id=u.id and b.alvo_id=${id}))
   order by c.criado_em desc,c.id desc limit 61`);
 const mais=linhas.length>60;if(mais)linhas.pop();
 const catalogo=linhas.some(c=>c.salaId)?(await obterAcervo(db)).catalogo:[];
 const mensagens:MensagemChat[]=linhas.reverse().map(c=>{
  const titulo=catalogo.find(t=>t.id===c.tituloId);
  const citada=c.resposta?JSON.parse(c.resposta) as NonNullable<MensagemChat['resposta']>:null;
  return {id:c.id,corpo:c.corpo,criadoEm:c.criadoEm,...(c.spoiler?{spoiler:true}:{}),...(citada?{resposta:{...citada,spoiler:!!citada.spoiler,corpo:citada.spoiler?'Spoiler':citada.corpo}}:{}),reacoes:JSON.parse(c.reacoes||'[]') as Reacao[],autor:{id:c.autorId,nome:nomeSeguro(c.nome),handle:c.handle,nivel:c.nivel,relacao:c.relacao,avatar:c.avatar,...vestir(c),progresso:Number(c.progresso),...(usuario&&podeModerar(usuario)&&['moderador','administrador'].includes(c.papel)?{papel:c.papel}:{})},
   imagem:c.imagemId?`/api/comunidade/imagens/${c.imagemId}`:null,
   sala:c.salaId?{id:c.salaId,titulo:titulo?.nome||'Título indisponível',participantes:c.participantes,capacidade:c.modo==='dupla'?2:12,trancada:!!c.trancada,encerrada:!!c.encerrada||!titulo||!c.disponivel,participante:!!c.participante}:null};
 });
 if(antes)return {mensagens,mais,servidorEm:Date.now()};
 const {palavras:_,...publicas}=regras;void _;
 const [[presentes],anuncios,digitando]=await Promise.all([db.all<{n:number}>(sql`select count(*) n from presencas where dia=${new Date(Date.now()-10800000).toISOString().slice(0,10)}`),anunciosRecentes(db,id,limite),quemDigita(db,id)]);
 return {marca,mais,mensagens,servidorEm:Date.now(),regras:publicas,equipe:!!usuario&&podeModerar(usuario),hoje:Number(presentes?.n||0),anuncios,digitando};
}

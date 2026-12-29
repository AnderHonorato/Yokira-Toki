import {sql,type SQL} from 'drizzle-orm';
import {TIPOS_VISUAL,recompensasPerfil,recompensaPerfil,visualPerfilPadrao,type VisualPerfil,type RecompensaPerfil,type ItemInventarioPerfil} from '../personalizacao-perfil';
import {ErroApi} from './validacao';
import {ativoSocial} from './social-base';
import type {Db} from './permissoes';
import {apoioAtivo,planoSql,yokiraAtivo} from './apoiadores';

const tipos=TIPOS_VISUAL,antigos=['capa','moldura','aura'];
export function validarVisualPerfil(valor:unknown):VisualPerfil{
 if(!valor||typeof valor!=='object'||Array.isArray(valor)
  ||Object.keys(valor).some(k=>!tipos.includes(k as typeof tipos[number]))
  ||tipos.some(tipo=>{const item=(valor as VisualPerfil)[tipo];
   // Perfis salvos antes de cada novidade não têm as chaves novas.
   return !Object.hasOwn(valor,tipo)?antigos.includes(tipo):typeof item!=='string'||item.length>30||!recompensaPerfil(tipo,item);}))
  throw new ErroApi('Escolha itens válidos para o perfil.');
 return {...visualPerfilPadrao,...valor};
}
const imagemPessoal=(id:string,banner:SQL)=>sql`exists(select 1 from chat_imagens where usuario_id=${id}
 and finalidade='banner' and '/api/comunidade/imagens/'||id=${banner})`;
export function requisito(item:RecompensaPerfil,id:string,banner:SQL):SQL{
 if(item.id==='pessoal'&&item.tipo==='capa')return imagemPessoal(id,banner);
 if(item.conquista)return sql`exists(select 1 from conquistas_usuario where usuario_id=${id} and badge_id=${item.conquista})`;
 if(item.temporada)return sql`exists(select 1 from desafios_temporada where usuario_id=${id} and etapa='_borda' and substr(temporada,-2)=${item.temporada})`;
 if(item.apoiador)return apoioAtivo(id);
 if(item.yokira)return yokiraAtivo(id);
 if(item.nivel)return sql`exists(select 1 from usuarios where id=${id} and cast(max(0,xp)/100 as integer)+1>=${item.nivel})`;
 return sql`1=1`;
}
/** Somada ao UPDATE: a autorização não depende de uma consulta anterior ou de fatos do cliente. */
export function podeEquiparVisual(id:string,visual:VisualPerfil,banner:SQL,mudou:readonly string[]=tipos):SQL{
 return sql`${ativoSocial(id)} and ${sql.join([sql`1=1`,...tipos.filter(tipo=>mudou.includes(tipo)).map(tipo=>requisito(recompensaPerfil(tipo,visual[tipo]||visualPerfilPadrao[tipo]!)!,id,banner))],sql` and `)}`;
}
type Estado={xp:number;pessoal:number;obtidas:string;temporadas:string;plano:string|null};
async function estadoVisual(db:Db,id:string){
 const [estado]=await db.all<Estado>(sql`select max(0,u.xp) xp,
 ${imagemPessoal(id,sql`p.banner`)} pessoal,
 (select json_group_array(badge_id) from conquistas_usuario where usuario_id=u.id) obtidas,
 (select json_group_array(substr(temporada,-2)) from desafios_temporada where usuario_id=u.id and etapa='_borda') temporadas,${planoSql(sql`u.id`)} plano
 from usuarios u join perfis_sociais p on p.usuario_id=u.id where u.id=${id} and u.suspenso=0`);
 return estado;
}
function inventario(estado:Estado):ItemInventarioPerfil[]{
 const obtidas=new Set<string>(JSON.parse(estado.obtidas||'[]')),temporadas=new Set<string>(JSON.parse(estado.temporadas||'[]'));
 return recompensasPerfil.map(item=>({...item,liberada:item.id==='pessoal'&&item.tipo==='capa'?!!estado.pessoal:
  item.conquista?obtidas.has(item.conquista):item.temporada?temporadas.has(item.temporada):item.apoiador?!!estado.plano:item.yokira?estado.plano==='yokira':item.nivel?Math.floor(Math.max(0,estado.xp)/100)+1>=item.nivel:true}));
}
export async function inventarioPerfil(db:Db,id:string):Promise<ItemInventarioPerfil[]>{
 const estado=await estadoVisual(db,id);if(!estado)throw new ErroApi('Perfil indisponível.',404);
 return inventario(estado);
}
/** Revalida inclusive a leitura pública: apenas os três itens equipados saem deste helper. */
export async function visualEquipado(db:Db,id:string,valor:unknown):Promise<VisualPerfil>{
 const estado=await estadoVisual(db,id);if(!estado)return {...visualPerfilPadrao};
 let visual:VisualPerfil;
 try{visual=validarVisualPerfil(typeof valor==='string'?JSON.parse(valor):valor);}catch{visual={...visualPerfilPadrao};}
 const itens=inventario(estado);
 return Object.fromEntries(tipos.map(tipo=>[tipo,itens.find(item=>item.tipo===tipo&&item.id===visual[tipo])?.liberada?visual[tipo]:visualPerfilPadrao[tipo]])) as VisualPerfil;
}
/** Item de plano vencido aparece como o padrão. Quem salva outra coisa manda esse padrão de volta: o que estava guardado continua guardado. */
export async function mesclarVisual(db:Db,id:string,novo:VisualPerfil):Promise<{visual:VisualPerfil;mudou:string[]}>{
 const [l]=await db.all<{visual:string}>(sql`select visual from perfis_sociais where usuario_id=${id}`);
 let salvo:VisualPerfil;try{salvo=validarVisualPerfil(JSON.parse(l?.visual||'{}'));}catch{return {visual:novo,mudou:[...tipos]};}
 const vale=await visualEquipado(db,id,salvo),doPlano=(tipo:typeof tipos[number])=>{const item=recompensaPerfil(tipo,salvo[tipo]||'');return !!(item?.yokira||item?.apoiador);};
 const guarda=tipos.filter(tipo=>doPlano(tipo)&&novo[tipo]===vale[tipo]);
 return {visual:Object.fromEntries(tipos.map(tipo=>[tipo,guarda.includes(tipo)?salvo[tipo]:novo[tipo]])) as VisualPerfil,mudou:tipos.filter(tipo=>!guarda.includes(tipo))};
}

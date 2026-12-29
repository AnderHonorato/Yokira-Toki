'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Captions, Loader2, Trash2, Upload } from 'lucide-react';
import { confirmar } from '@/lib/confirmar';
import { requisicaoSocial } from '@/lib/social-cliente';
import { paraVtt } from '@/lib/tempo-video';
import { Seletor } from '../seletor';
import { acaoAcervo } from './itens';

const IDIOMAS = ['Português', 'Português (Portugal)', 'Inglês', 'Espanhol', 'Japonês'], PEDACO = 28_000;
/** Legendas do episódio: escolha o idioma, solte o arquivo e pronto. */
export default function Legendas({ episodioId }: { episodioId: string }) {
 const [lista, setLista] = useState<{ id: string; nome: string }[] | null>(null), [idioma, setIdioma] = useState(IDIOMAS[0]), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), campo = useRef<HTMLInputElement>(null);
 const ler = useCallback(async () => { try { setLista((await requisicaoSocial<{ legendas: { id: string; nome: string }[] }>({ acao: 'legendas-admin', episodioId })).legendas); } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível ler as legendas.'); } }, [episodioId]);
 useEffect(() => { queueMicrotask(() => void ler()); }, [ler]);
 async function enviar(f?: File) {
  if (!f) return; setErro(''); if (f.size > 1_200_000) { setErro('Esta legenda é grande demais.'); return; } setOcupado(true); let id = '';
  try {
   // Arquivos antigos em português costumam vir em ANSI, e não em UTF-8.
   const bytes = await f.arrayBuffer(); let bruto: string; try { bruto = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { bruto = new TextDecoder('windows-1252').decode(bytes); }
   const vtt = paraVtt(bruto).replace(/^\uFEFF/, '').replace(/\r/g, '');
   for (let i = 0; i < vtt.length; i += PEDACO) id = (await acaoAcervo<{ id: string }>({ acao: 'legenda-salvar', corpo: vtt.slice(i, i + PEDACO), ...(id ? { id } : { episodioId, nome: idioma }) })).id;
  } catch (e) { setErro(e instanceof Error ? e.message : 'A legenda não foi enviada.'); if (id) await acaoAcervo({ acao: 'legenda-excluir', id }).catch(() => {}); }
  finally { setOcupado(false); if (campo.current) campo.current.value = ''; void ler(); }
 }
 async function excluir(l: { id: string; nome: string }) { if (!await confirmar({ titulo: `Excluir a legenda em ${l.nome}?`, acao: 'Excluir', perigo: true })) return; setOcupado(true); try { await acaoAcervo({ acao: 'legenda-excluir', id: l.id }); } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível excluir.'); } finally { setOcupado(false); void ler(); } }
 return <div className="vd-bloco"><h4>Legendas</h4>
  {!!lista?.length && <ul className="vd-qualidades">{lista.map(l => <li key={l.id}><span className="vd-ver"><Captions size={16}/> {l.nome}</span><button type="button" className="vd-icone" aria-label={`Excluir legenda em ${l.nome}`} disabled={ocupado} onClick={() => void excluir(l)}><Trash2 size={16}/></button></li>)}</ul>}
  <div className="vd-mais"><Seletor aria-label="Idioma da legenda" value={idioma} onChange={e => setIdioma(e.target.value)}>{IDIOMAS.map(i => <option key={i}>{i}</option>)}</Seletor><button type="button" className="button button-subtle" disabled={ocupado} onClick={() => campo.current?.click()}>{ocupado ? <Loader2 size={16}/> : <Upload size={16}/>}{ocupado ? 'Enviando…' : 'Arquivo .srt ou .vtt'}</button><input ref={campo} hidden type="file" accept=".srt,.vtt,text/vtt" aria-label="Arquivo de legenda" onChange={e => void enviar(e.target.files?.[0])}/></div>
  {erro && <p className="vd-erro" role="alert">{erro}</p>}</div>;
}

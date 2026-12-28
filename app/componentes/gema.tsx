import { contornos, caminho, gemas, type Corte, type Faceta } from '@/lib/lapidacao';

/** Luz e sombra por cima de um material: branco onde a faceta olha para a luz, preto no lado oposto. */
export function Facetas({ lista, classe, forca = 1 }: { lista: Faceta[]; classe?: string; forca?: number }) {
 return <g className={classe} strokeLinejoin="round">{lista.map((f, i) => <path key={i} d={f.d} data-f={i % 5}
  fill={f.luz >= 0 ? '#fff' : '#05030f'} fillOpacity={Math.min(.92, (f.luz >= 0 ? .06 + f.luz * .62 : -f.luz * .62) * forca)} stroke="#fff" strokeOpacity=".22" strokeWidth=".35"/>)}</g>;
}
/** Definição reutilizável de um corte; a cor vem de quem usa (currentColor). */
export function DefinirGema({ id, corte }: { id: string; corte: Corte }) {
 return <g id={id}><path d={caminho(contornos[corte])} fill="currentColor"/><Facetas lista={gemas[corte]} forca={1.15}/>
  <path d="M-3.4 -4.6l1 1.9 2 .9-2 .9-1 1.9-1-1.9-2-.9 2-.9Z" fill="#fff" fillOpacity=".95"/></g>;
}
export function Gema({ corte = 'brilhante', cor, tamanho = 22, titulo }: { corte?: Corte; cor: string; tamanho?: number; titulo?: string }) {
 return <svg className="gema" viewBox="-14 -14 28 28" width={tamanho} height={tamanho} style={{ color: cor }} role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
  <path d={caminho(contornos[corte])} fill="currentColor"/><Facetas lista={gemas[corte]} forca={1.15}/></svg>;
}

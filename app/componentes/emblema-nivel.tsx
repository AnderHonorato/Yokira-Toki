'use client';
import type { CSSProperties } from 'react';
import Emblema3D from './emblema-3d';
import './emblema-nivel.css';

type Props = { nivel: number; tamanho?: number; animado?: boolean; rotulo?: string };
const faixas = [
 { inicio: 1, nome: 'Iniciante', cor: '#a5a9b8', apoio: '#667084' },
 { inicio: 5, nome: 'Explorador', cor: '#b9b8d0', apoio: '#8c6daf' },
 { inicio: 10, nome: 'Guardião', cor: '#6cbcff', apoio: '#3a62df' },
 { inicio: 20, nome: 'Ascendente', cor: '#b883ff', apoio: '#5a34df' },
 { inicio: 35, nome: 'Soberano', cor: '#ffcf6e', apoio: '#a3480f' },
 { inicio: 50, nome: 'Lendário', cor: '#ff7f9f', apoio: '#a01546' },
 { inicio: 75, nome: 'Celestial', cor: '#7df5e2', apoio: '#1c7f94' },
 { inicio: 100, nome: 'Infinito', cor: '#d9a8ff', apoio: '#7a34d8' },
 { inicio: 150, nome: 'Infinito', cor: '#ff8ed0', apoio: '#3f49e0' },
];
/** A raposa ganha uma cauda por faixa, até as nove do Infinito; o número continua sem limite. */
export function perfilNivel(valor: number) {
 const nivel = Number.isFinite(valor) ? Math.max(1, Math.floor(valor)) : 1;
 const tier = faixas.findLastIndex(faixa => nivel >= faixa.inicio), faixa = faixas[tier];
 const seguinte = faixas[tier + 1]?.inicio || null;
 return { ...faixa, nivel, tier, seguinte, intensidade: Math.min(1, .3 + tier * .08) };
}
export function EmblemaNivel({ nivel: valor, tamanho = 96, animado = true, rotulo }: Props) {
 const { nivel, tier, cor, intensidade } = perfilNivel(valor), algarismos = String(nivel).length, placa = tamanho >= 120;
 const fonte = placa ? tamanho * .088 * Math.min(1, 4 / algarismos) : Math.max(10, tamanho * .27) * Math.min(1, 3.4 / algarismos);
 return <Emblema3D arquivo={`nivel-${tier}`} asas tamanho={tamanho} animado={animado} cor={cor} brilho={intensidade} classe="emblema-nivel" rotulo={rotulo || `Nível ${nivel}`} dados={{ 'data-tier': tier, 'data-placa': placa }}>
  {nivel >= SEM_NUMERO ? <span className="nivel-numero nivel-infinito" style={{ fontSize: placa ? tamanho * .088 : Math.max(8, tamanho * .24) } as CSSProperties}><Infinito/><b>{nivel}</b></span> : <b className="nivel-numero" style={{ fontSize: fonte } as CSSProperties}>{nivel}</b>}
 </Emblema3D>;
}
/** Daqui para cima o nível continua subindo, mas quem aparece é o símbolo. */
export const SEM_NUMERO = 100;
const Infinito = () => <svg viewBox="0 0 48 24" aria-hidden="true"><path className="ni-base" d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z" pathLength="100"/><path className="ni-luz" d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z" pathLength="100"/></svg>;
export function NivelTexto({ nivel, rotulo = false }: { nivel: number; rotulo?: boolean }) {
 return <>{rotulo && 'Nível '}{nivel < SEM_NUMERO ? nivel : <span className="nivel-infinito" role="img" aria-label={`${nivel}`} title={`Nível ${nivel}`}><Infinito/><b>{nivel}</b></span>}</>;
}
/** Nome da faixa. "Infinito", a única sem limite, ganha letreiro próprio. */
export function NomeNivel({ nivel }: { nivel: number }) {
 const { nome } = perfilNivel(nivel);
 return nome === 'Infinito' ? <PalavraInfinito/> : <>{nome}</>;
}
export function PalavraInfinito() {
 return <span className="palavra-infinito"><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M24 12C17 2 4 3 4 12s13 10 20 0 20-9 20 0-13 10-20 0Z" pathLength="100"/></svg><b>Infinito</b></span>;
}

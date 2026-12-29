'use client';
import { ehTrocaDeVersao, recarregarNaVersaoNova } from '@/lib/versao-nova';
import { Component, type ReactNode } from 'react';
import { codigoErro, textoErro, type Area } from '@/lib/erros';
import { registrarFalha } from '@/lib/rede-segura';
import './modulo.css';

/** Aviso amigável com código, usado quando uma parte do site falha. */
export function AvisoFalha({ area, motivo = 1, tentar, compacto }: { area: Area; motivo?: 1 | 2 | 3 | 4; tentar?: () => void; compacto?: boolean }) {
 return <section className="modulo-falha" data-compacto={compacto} role="alert">
  <img src="/emblemas/nivel-1-p.webp" alt="" width={72} height={72}/>
  <div><h2>{textoErro(area, motivo)}</h2><small>{codigoErro(area, motivo)}</small></div>
  {tentar && <button type="button" className="button button-primary" onClick={tentar}>Tentar de novo</button>}
 </section>;
}
type Props = { area: Area; children: ReactNode; silencioso?: boolean; compacto?: boolean };
/**
 * Cerca cada parte do site. Se ela falhar, só ela vira um aviso e o resto continua funcionando.
 * `silencioso` some sem aviso: para enfeites e janelas que não fazem falta.
 */
export default class Modulo extends Component<Props, { falhou: boolean; vez: number }> {
 state = { falhou: false, vez: 0 };
 static getDerivedStateFromError() { return { falhou: true }; }
 componentDidCatch(erro: unknown) { if (ehTrocaDeVersao(erro) && recarregarNaVersaoNova()) return; registrarFalha(this.props.area, 1, erro instanceof Error ? `${erro.name}: ${erro.message}` : 'desconhecido'); }
 tentar = () => this.setState(s => ({ falhou: false, vez: s.vez + 1 }));
 render() {
  if (!this.state.falhou) return <FragmentoComVez key={this.state.vez}>{this.props.children}</FragmentoComVez>;
  return this.props.silencioso ? null : <AvisoFalha area={this.props.area} tentar={this.tentar} compacto={this.props.compacto}/>;
 }
}
const FragmentoComVez = ({ children }: { children: ReactNode }) => <>{children}</>;

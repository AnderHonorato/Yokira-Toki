'use client';
/** Enquanto a conta não chega, mostra que está vindo, em vez de parecer deslogado. */
export const EsperaConta = () => <div className="espera-conta" role="status" aria-label="Carregando"><i/><i/><i/></div>;
/** Falhou: diz e oferece tentar de novo, em vez de girar para sempre. */
export const EsperaOuFalha = ({ erro, tentar }: { erro: string; tentar: () => void }) => erro ? <div className="falha-curta" role="alert"><p>{erro}</p><button type="button" className="button button-subtle" onClick={tentar}>Tentar de novo</button></div> : <EsperaConta/>;

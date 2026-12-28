/** Roda antes da primeira pintura, para a página não mudar de tamanho na frente da pessoa. */
export const SCRIPT_TELA = `try{var t=JSON.parse(localStorage.getItem('yokira-tela')||'{}'),d=document.documentElement.dataset;if(t.largura)d.largura=t.largura;if(t.tamanho)d.tamanho=t.tamanho;if(t.contraste===true)d.contraste='alto';if(t.calma===true)d.calma='sim'}catch(e){}`;

/**
 * Notas de atualização que qualquer pessoa pode ler.
 * Toda publicação ganha uma entrada nova no topo. Conte o que mudou para quem usa o site, em palavras simples:
 * nada de termos técnicos, de nomes internos, de falhas de segurança nem do que só a equipe vê.
 */
export type TipoNota = 'novo' | 'melhor' | 'corrigido';
export type Nota = { data: string; titulo: string; itens: [TipoNota, string][] };
export const TIPOS_NOTA: Record<TipoNota, string> = { novo: 'Novo', melhor: 'Melhorou', corrigido: 'Corrigido' };
export const NOTAS: Nota[] = [
 { data: '2026-12-31', titulo: 'Mais animes com trailer: 20 novidades', itens: [
  ['novo', 'Anohana, Banana Fish, Beastars, Black Butler, Bungo Stray Dogs, Clannad e outros 14.'],
 ] },
 { data: '2026-12-30', titulo: 'Mais 54 animes no catálogo', itens: [
  ['novo', 'Attack on Titan, Demon Slayer, Death Note, Chainsaw Man, Solo Leveling e outros 49, por enquanto só com o trailer oficial.'],
  ['novo', 'O selo “Só trailer” na capa mostra quem ainda não tem episódios.'],
  ['novo', 'As páginas abrem leves mesmo com o catálogo crescendo: o resto da lista chega em seguida.'],
 ] },
 { data: '2026-12-30', titulo: 'A história na ordem certa', itens: [
  ['novo', 'Ordem para assistir: temporadas, filmes e especiais numerados na página do anime.'],
  ['novo', 'A página avisa quando a história começa antes do que temos aqui.'],
  ['novo', 'Fillers marcados na lista de episódios, com a opção de pular.'],
  ['melhor', 'Haikyu!!, Jujutsu Kaisen e Mob Psycho 100 têm uma página só para todas as temporadas.'],
 ] },
 { data: '2026-12-30', titulo: 'Mais fácil de achar e de assistir', itens: [
  ['novo', 'Descreva o anime na busca, como “personagem de cabelo amarelo”, e receba palpites.'],
  ['novo', 'O trailer aparece quando um anime ainda não tem episódios ou quando o vídeo não responde.'],
  ['novo', 'Botão “Esconder vistos” na lista de episódios.'],
  ['novo', 'Esta página, com tudo o que muda no site.'],
  ['melhor', 'O botão de assistir ou continuar fica logo abaixo do nome do anime.'],
  ['melhor', 'A busca entende erros de digitação e outros nomes, como “Sousou no Frieren”.'],
  ['melhor', 'O início mostra primeiro o que você estava vendo e o catálogo. Os jogos vêm depois.'],
  ['melhor', 'Comunidade, Clubes e Fórum agora moram no mesmo lugar.'],
  ['melhor', 'Kiri descansa no canto da tela e dá licença quando há um botão atrás dele.'],
  ['melhor', 'A legenda que você escolhe fica lembrada para cada anime.'],
  ['corrigido', 'Vídeos, agenda e destaques que às vezes não abriam.'],
  ['corrigido', 'No celular, o chat e a barra de baixo não cobrem mais os botões do anime.'],
 ] },
 { data: '2026-12-29', titulo: 'Jogos novos e temas mais leves', itens: [
  ['novo', 'Corrida do gato, corte ninja, memória, quebra-cabeça e outros jogos rápidos.'],
  ['novo', 'Festival de Verão, o tema de janeiro.'],
  ['novo', 'Kiri, o gato do site, reage ao toque e ao arrasto.'],
  ['melhor', 'Os temas de festa enfeitam só o topo e o rodapé, sem atrapalhar a leitura.'],
  ['melhor', 'Notificações parecidas chegam juntas em um resumo.'],
  ['melhor', 'Player com menos texto e botões mais fáceis de achar.'],
 ] },
];

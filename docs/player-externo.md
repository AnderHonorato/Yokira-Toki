# Fontes de vídeo externas (player incorporado)

O Yokira pode abrir fontes sem enviar um arquivo de vídeo para este projeto. A pessoa administradora cadastra um endereço HTTPS de incorporação em **Administração → Acervo → título → temporadas/episódios → Servidores e fontes de reprodução**. Fontes ativas aparecem como opções no player. O iframe só é carregado após a pessoa tocar em **Carregar**; existe também um link para abrir o provedor em outra aba.

## Como cadastrar

- **Servidor próprio / MP4 ou HLS**: URL do arquivo ou caminho de mídia que o player nativo reconhece. O envio de arquivo é opcional.
- **Google Drive**: link compartilhável de arquivo no formato `https://drive.google.com/file/d/ID/view`. O backend converte para `/preview`; o arquivo precisa permitir acesso ao público pretendido.
- **Player incorporado / outra nuvem**: cole a URL HTTPS de embed fornecida pelo serviço, não o HTML `<iframe>` e não a URL da página que apenas contém o vídeo. Exemplo de formato: `https://player.exemplo.com/embed/ID` (fictício, não reproduz conteúdo).

Para localizar as instruções oficiais, consulte os links exibidos no editor: Google Drive, YouTube IFrame Player, Vimeo Player e Cloudflare Stream. Use somente vídeos que você tem autorização para exibir e confirme as regras do provedor e as opções de privacidade. Um provedor pode impedir incorporação por política própria; nesse caso, use **Abrir no provedor** ou escolha outra fonte autorizada.

## Limites e segurança

- Não há raspagem de páginas de terceiros, extração de links ocultos, proxy de stream ou tentativa de contornar bloqueios. O Yokira não verifica se o vídeo toca e não afirma compatibilidade antes do teste real do provedor.
- O servidor aceita somente HTTPS externo público, rejeita credenciais, origem local/privada, portas não padrão e URLs malformadas. A política é validada novamente no servidor ao salvar; a validação do formulário não substitui essa regra.
- O iframe roda em sandbox, recebe apenas permissões necessárias para player, usa `strict-origin-when-cross-origin` e não é solicitado até a ação explícita da pessoa.
- A retomada e o salvamento de progresso funcionam no player Yokira direto. Players externos controlam a própria reprodução e não compartilham posição com o Yokira.
- O iframe responsivo mantém proporção 16:9 e se adapta à largura disponível.

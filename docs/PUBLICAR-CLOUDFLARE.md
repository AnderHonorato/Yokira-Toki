# Publicar o site completo na Cloudflare

Precisa de Node 22.13+, pnpm e uma conta Cloudflare (o R2 pede o R2 ativado na conta).
Sem o R2 ativado, defina `$env:SEM_R2="1"` (o envio de imagens fica desligado).
Rode no PowerShell, dentro da pasta do projeto:

```powershell
pnpm install
npx wrangler login
npx wrangler d1 create yokira          # copie o database_id que aparecer
npx wrangler r2 bucket create yokira-midia
$env:D1_ID="cole-o-id-aqui"
node scripts/publicar-cloudflare.mjs   # compila, cria as tabelas e publica
```

O último comando mostra o endereço do site. Depois, cadastre as chaves:

```powershell
npx wrangler secret put BETTER_AUTH_SECRET --name yokira   # 32+ caracteres aleatórios
npx wrangler secret put BETTER_AUTH_URL --name yokira      # o endereço https do site
npx wrangler secret put ADSENSE_CLIENT --name yokira       # opcional: ca-pub-...
npx wrangler secret put ADSENSE_BLOCO --name yokira        # opcional
npx wrangler secret put CONTATO_EMAIL --name yokira        # opcional
npx wrangler secret put AVISOS_CHAVE --name yokira         # opcional: chave dos avisos com o site fechado (JSON com x, y e d da curva P-256)
```

Sem os dois primeiros, o login por e-mail não funciona. O primeiro administrador
precisa ser definido no banco. Google, X, GitHub e outros: veja `LOGIN-SOCIAL.md`.

## Virar administrador

Crie sua conta no site e rode, trocando o e-mail. Ele é único; o nome pode repetir e daria o cargo à pessoa errada:

```powershell
npx wrangler d1 execute DB --remote --config dist/server/wrangler.json --command "UPDATE usuarios SET papel='administrador' WHERE id=(SELECT 'conta:'||id FROM auth_usuarios WHERE email='voce@exemplo.com')"
```

## Cópia de segurança

- **Pelo site:** Administração, Visão geral, **Baixar cópia**. Leva acervo, contas e planos, sem senhas nem sessões. Guarde fora do computador do site.
- **Ao publicar:** o script anota o ponto de retorno do D1 e salva o banco completo em `copias/`. Essa pasta tem dados pessoais e não vai para o git.
- **Voltar no tempo:** `npx wrangler d1 time-travel restore yokira --timestamp=<data>`.
- **Repor a cópia do site:** `node scripts/restaurar-copia.mjs arquivo.json volta.sql` e depois o comando que ele mostrar. Um terceiro argumento limita às tabelas citadas.

## Recuperar senha por e-mail

Sem configurar nada, um administrador cria o link em Pessoas. Para o site enviar sozinho, salve `RESEND_API_KEY` e `EMAIL_REMETENTE` como segredos do Worker.

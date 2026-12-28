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
```

Sem os dois primeiros, o login por e-mail não funciona. Nessa hospedagem o
"Entrar com ChatGPT" não funciona, e o primeiro administrador precisa ser
definido no banco.

## Virar administrador

Crie sua conta no site e rode, trocando o nome:

```powershell
npx wrangler d1 execute DB --remote --config dist/server/wrangler.json --command "UPDATE usuarios SET papel='administrador' WHERE nome='Seu Nome'"
```

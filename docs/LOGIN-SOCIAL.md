# Ligar os logins sociais

O botão de cada serviço aparece sozinho na tela de entrada quando as duas chaves dele existem.
Nada precisa ser alterado no código. O andamento fica em **Admin → Geral → Logins sociais**.

1. Crie o aplicativo no painel do serviço.
2. No campo de retorno (redirect / callback URL), informe exatamente
   `https://SEU-ENDERECO/api/auth/callback/<id>`.
3. Salve as chaves no painel da Cloudflare (Workers → yokira → Settings → Variables and Secrets,
   tipo **Secret**) ou pelo terminal:

```
npx wrangler secret put GOOGLE_CLIENT_ID --name yokira
npx wrangler secret put GOOGLE_CLIENT_SECRET --name yokira
```

| Serviço | id do retorno | Chaves | Onde criar |
|---|---|---|---|
| Google | `google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | console.cloud.google.com/apis/credentials |
| X | `twitter` | `X_CLIENT_ID`, `X_CLIENT_SECRET` | developer.x.com |
| GitHub | `github` | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | github.com/settings/developers |
| Discord | `discord` | `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | discord.com/developers |
| Facebook | `facebook` | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | developers.facebook.com |
| Apple | `apple` | `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` | developer.apple.com (conta paga; o secret é um JWT que vence em até 6 meses) |
| Microsoft | `microsoft` | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | entra.microsoft.com |
| Twitch | `twitch` | `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET` | dev.twitch.tv/console |

Um e-mail já cadastrado por senha não é unido automaticamente a um login social: a pessoa
entra pelo método original. Isso evita que alguém tome a conta de outra pessoa.

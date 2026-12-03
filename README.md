# Albion Black Market Flipper

Página única que encontra itens para comprar nas cidades reais do Albion Online e vender para as ordens de compra do Black Market em Caerleon.

- Preços ao vivo do [Albion Online Data Project](https://www.albion-online-data.com/) (servidores Américas, Europa e Ásia).
- Lucro líquido com imposto de venda (4% com premium, 8% sem) e taxa de 2,5% no modo ordem de compra.
- Volume de vendas e preço médio de 7 dias no Black Market para os melhores flips.

Não precisa de build: é só o `index.html`, publicado como site estático.

## Login com Discord (Cloudflare Pages)

No Cloudflare Pages, a pasta `functions/` fecha o site: só entra quem está na guild do Discord.

- `functions/_middleware.js`: login com Discord, confere se a conta está na guild (e, se quiser, se tem um cargo) e guarda a sessão por 24 horas num cookie assinado.
- `functions/api/sb/[[path]].js`: ponte para o Supabase. O navegador nunca vê a chave secreta.

Variáveis do projeto no Cloudflare Pages:

| Variável | O que é |
|---|---|
| `DISCORD_CLIENT_ID` | ID do app no Discord Developer Portal |
| `DISCORD_CLIENT_SECRET` | Segredo do app (marcar como secreta) |
| `DISCORD_GUILD_ID` | ID do servidor |
| `DISCORD_ROLE_IDS` | Opcional: cargos aceitos, separados por vírgula |
| `DISCORD_INVITE` | Opcional: convite mostrado para quem não está na guild |
| `SESSION_SECRET` | Texto aleatório com 24+ caracteres (secreta) |
| `SUPABASE_URL` | `https://<projeto>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Chave secreta do Supabase (secreta) |

No app do Discord, o redirect é `https://<seu-site>/auth/callback`. Em Settings > Functions do Pages, deixe o limite diário em **Fail closed**: em "fail open", o site abriria sem login quando o limite grátis acabasse.

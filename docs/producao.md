# Colocar o Maluvya em produção

O código já está pronto; o que falta depende de contas, domínio e decisões do dono do projeto. Siga a ordem.
A API e o build do app **se recusam a subir** com configuração de desenvolvimento, e dizem o que falta.

## 1. Decisões e contratações
- [ ] Domínio. App em `https://app.<dominio>` e API em `https://api.<dominio>`: precisam ser o mesmo site, por causa do cookie `SameSite=Lax`.
- [ ] Hospedagem da API (qualquer uma que rode Docker) e do site estático.
- [ ] Projeto no Supabase, de preferência no Brasil (São Paulo), num plano com backup.
- [ ] Serviço de envio de e-mail (SMTP), com SPF, DKIM e DMARC no domínio.
- [ ] E-mail público de contato.
- [ ] Revisão jurídica de `content/src/legal.ts` (Termos e Privacidade são rascunhos), inclusive quem é o responsável legal e a regra de 18+.

## 2. Supabase
- [ ] `npx supabase link` e `npx supabase db push` (só migrations; **nunca** rode `seed.sql` em produção).
- [ ] Confirme em Integrations > Cron que `maluvya-limpar-expirados` está ativo.
- [ ] Auth igual ao `supabase/config.jsonc`: confirmação de e-mail ligada, código de 6 dígitos valendo 900 s, JWT de 900 s, senha mínima 8, troca de e-mail confirmada nos dois endereços, senha atual exigida na troca, rotação do refresh token, login anônimo desligado.
- [ ] Copie os 5 modelos de e-mail e os 2 avisos de `supabase/templates/`, com os mesmos assuntos. O de reautenticação e o de troca de e-mail precisam ser **iguais** (é o que evita revelar se um e-mail tem conta). Nenhum modelo pode ter link.
- [ ] SMTP próprio, e limite de e-mails por hora compatível com os cadastros esperados.
- [ ] Ligue o repasse de IP do Auth ([IP address forwarding](https://supabase.com/docs/guides/auth/rate-limits/ip-forwarding)). Sem ele, todo mundo divide os limites por IP do Auth, e o login trava com pouco uso.
- [ ] Storage: a migration cria o bucket privado `anexos` (50 MB por arquivo). Confira que ele **não** está público, e que o limite global de upload do projeto é de pelo menos 50 MB (no plano gratuito, 50 MB é o máximo). Os backups do banco não incluem os arquivos.
- [ ] Data API: se nada mais usar, desligue. O app só fala com a nossa API.

## 3. API (`backend/Dockerfile`)
```bash
docker build -f backend/Dockerfile -t maluvya-api .
```
Verificação de saúde: `GET /saude` (200, ou 503 sem banco). Variáveis (as secretas, no cofre da hospedagem):

| Variável | Valor |
|---|---|
| `MALUVYA_DB_URL` | conexão do Supabase (direta ou pooler; a porta 6543 também funciona) |
| `MALUVYA_DB_CA` | certificado do banco (Database > SSL), com `\n` no lugar das quebras de linha |
| `SUPABASE_URL` | `https://<projeto>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | chave `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | chave `sb_secret_...` (secreta). Também é ela que abre os anexos dos chamados |
| `MALUVYA_ARQUIVOS_URL` | deixe vazia (usa `SUPABASE_URL`). Só para quando o app precisa de outro endereço para os arquivos |
| `MALUVYA_ORIGENS` | `https://app.<dominio>` |
| `MALUVYA_CABECALHO_IP` | cabeçalho de IP que a hospedagem **sobrescreve** (ex.: `fly-client-ip`). Se o cliente puder forjá-lo, o limite por IP não vale |

- [ ] Primeiro admin: crie a conta pelo app e rode `npm run papel -- <email> admin` com `MALUVYA_DB_URL` de produção.

## 4. Site
Defina as três `EXPO_PUBLIC_*` abaixo no ambiente do build (elas ficam gravadas no app; nunca ponha segredo nelas):
`EXPO_PUBLIC_CONTA_API` e `EXPO_PUBLIC_CONTA_API_WEB` = `https://api.<dominio>`; `EXPO_PUBLIC_CONTATO_EMAIL`.
Com `MALUVYA_PRODUCAO=1`, rode em `app/`: `npx expo export --platform web --clear`. Publique `app/dist`.
Os cabeçalhos de segurança estão em `app/public/_headers` (formato do Cloudflare Pages e do Netlify; em outra hospedagem, configure os mesmos).

## 5. Android
- [ ] `npx eas-cli@latest init` (cria o projeto no EAS) e as mesmas `EXPO_PUBLIC_*` no ambiente `production` do EAS.
- [ ] `npx eas-cli@latest build --profile production --platform android`, em `app/`. O envio vai para o teste interno.
- [ ] Play Console: política em `https://app.<dominio>/privacidade`, exclusão de conta em `https://app.<dominio>/excluir-conta`, público 18+, formulário de segurança dos dados (nome e e-mail; mensagens, fotos, vídeos e arquivos que a pessoa anexa ao suporte; IP e aparelho para segurança; nada compartilhado para anúncios) e uma conta de teste para a revisão, porque o app exige login.

## 6. Antes de abrir ao público
- [ ] Num celular real: cadastro, código, login, recuperação, troca de e-mail e de senha, exclusão, e abrir sem internet já logado. Abrir um chamado com foto e vídeo, e responder como admin.
- [ ] Alguém olha o painel todo dia: chamado novo e sequência para aprovar só avisam dentro do app.
- [ ] Os e-mails chegam na caixa de entrada (Gmail e Outlook), não no spam.
- [ ] Teste de restauração do backup e alerta para `/saude`.

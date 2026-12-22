# Maluvya — app

Biblioteca aberta e gratuita de posturas de yoga, alongamento e mobilidade. Conta **opcional** (serviço Node próprio em `backend/`, com Postgres e Auth do Supabase): a biblioteca nunca exige login e continua offline; a conta só guarda perfil e, no futuro, favoritos e histórico. Só pt-BR. Alunos e professores, uso principal no celular. Alvo: Android (Play Store) e web pelo mesmo código; iOS no futuro.

## Arquitetura

Monorepo com npm workspaces. Node ≥ 22.13 (exigência do Expo SDK 58).

| Pasta | Pacote | O que é |
|---|---|---|
| `app/` | `@maluvya/app` | Expo SDK 58 + Expo Router (rotas em `app/src/app/`), TypeScript strict. Leia `app/AGENTS.md` antes de mexer em API do Expo. |
| `content/` | `@maluvya/content` | `src/schema.ts` (Zod, fonte única do schema), `src/vocabulario.ts` (termos aceitos e rótulos pt-BR), `src/filtros.ts` e `src/busca.ts` (filtros e busca em linguagem natural, puros e testáveis sem RN), `generated/` (saída do sync, **commitada**, nunca editar à mão). |
| `backend/` | `@maluvya/backend` | **Serviço da API, dono de todas as regras de negócio.** Node com `node:http`, arquitetura limpa em camadas (ver "Backend"). Dev: `npm run backend` (porta 4000, lê `backend/.env`; copie de `.env.example`). |
| `contrato/` | `@maluvya/contrato` | Contrato da API: só tipos de pedido, resposta e erro, sem código que rode. O backend implementa, o app consome (sempre `import type`). |
| `supabase/` | (CLI do Supabase, `npx supabase`) | Só infraestrutura de dados: Postgres e Auth locais, `config.jsonc`, `migrations/` (SQL versionado), `templates/` (e-mails) e `tests/` (pgTAP). Sem Edge Functions. |
| `scripts/` | `@maluvya/scripts` | `sync-poses.ts` (vault -> `content/generated`) e `auditar-vault.ts` (relatório para o `/sincronizar-poses`). |

Web: `output: static` (uma página por pose via `generateStaticParams`). O `+html.tsx` precisa renderizar `headNodes`/`bodyNodes` de `useServerDocumentContext` (SDK 58). Para larguras dependentes da janela, use `useLargura()` em vez de `useWindowDimensions` (hidratação). Filtros e busca vivem nos search params da rota.

Offline-first: `poses.json` e os WebP vão dentro do bundle. `content/generated/images.ts` mapeia slug -> `require()` porque o Metro só aceita require estático.

## Backend
O backend é um serviço próprio, separado do front, e o único dono das regras de negócio. O app só mostra telas, chama a API e exibe os erros (inclusive a mensagem de cada campo) que ela devolve; não valida nem decide nada. O app nunca importa o backend (o lint barra): os dois só compartilham `@maluvya/contrato`. O banco guarda os dados e se defende sozinho (RLS, constraints, trigger de cadastro), como segunda linha de defesa.

Camadas em `backend/src/`, com a regra de dependência de fora para dentro garantida pelo lint (`no-restricted-imports` em `backend/eslint.config.js`; import na direção errada quebra o `precommit`):

- `dominio/<contexto>/`: tipos e regras puras (validação com mensagens, tradução de erros, versões dos Termos). Não importa nada de fora do domínio, nem `postgres`, `node:*` ou o contrato.
- `aplicacao/<contexto>/`: casos de uso (`index.ts`, a API pública do contexto) e portas (`portas.ts`: Auth, repositórios, verificador de senha). Importa só o domínio. Dependências chegam por parâmetro (`deps`), nunca por import global.
- `adaptadores/entrada/http/`: `servidor.ts` (node:http <-> Request/Response), roteador, rotas, cookies, corpo (até 8 KB, só JSON) e status. Chama casos de uso; nunca a saída direto. Nenhuma regra mora aqui.
- `adaptadores/saida/`: Postgres (`postgres/`, com `comoPapel()`), GoTrue por REST (`gotrue.ts`, sem SDK) e HIBP (`hibp.ts`). Implementam as portas.
- `principal/`: `config.ts` (ambiente), `app.ts` (raiz de composição: liga cada porta ao adaptador) e `main.ts` (sobe o servidor).
- **Resultado, não exceção**: caso de uso devolve `{ ok: true, valor } | { ok: false, erro }` (`dominio/compartilhado/resultado.ts`). `throw` só para o inesperado (banco fora do ar, bug), que vira 500.
- **Banco**: o serviço conecta direto no Postgres (`MALUVYA_DB_URL`) e cada consulta troca de papel com `comoPapel()` (`authenticated` com `auth.uid()` do usuário, ou `service_role`): a RLS continua valendo.
- Rotas: `/contas/cadastro`, `reenviar`, `verificar`, `entrar`, `sessao` (GET), `sair` e `renovar` (só nativo); `/admin/resumo` e `/admin/usuarios` (GET) e `/admin/usuarios/papel` (só admin). Formatos em `contrato/src/index.ts`.
- Contexto novo: `dominio/<nome>/` + `aplicacao/<nome>/` (casos de uso e portas) + adaptadores de saída + rotas em `adaptadores/entrada/http/` + ligação em `principal/app.ts` + tipos no `contrato`. Cada arquivo com seu teste espelhado.
- Hospedagem de produção ainda não escolhida (ex.: Cloud Run ou Fly.io). Atrás dela, configure `MALUVYA_CABECALHO_IP` com o cabeçalho de IP que ela garante (ex.: `fly-client-ip`); sem isso, o limite por IP usa o endereço da conexão.

### Contas (opcionais)

- Telas: `app/src/app/conta.tsx` e `app/src/app/conta/` (`entrar`, `cadastro`, `verificar`). Estado e ações: `useConta()` de `app/src/lib/conta/ContaProvider.tsx`; telas nunca falam com a API direto.
- **Web nunca guarda token**: sessão em cookies `HttpOnly; Secure; SameSite=Lax` com `Path=/` (a API tem endereço próprio), com checagem de `Origin`. **Nativo** (pedido sem `Origin`): os tokens vêm no corpo, ficam no SecureStore em pedaços (`sessaoNativa.ts`, `armazenamento.ts`) e voltam em `Authorization: Bearer`; 401 em `/sessao` = renovar com `/renovar`. Sem `Origin`, cookies são ignorados. O app não usa supabase-js.
- Sem `EXPO_PUBLIC_CONTA_API` (nativo) ou `EXPO_PUBLIC_CONTA_API_WEB` (web) no `app/.env.local`, a conta fica `indisponivel` e o botão some: a biblioteca não depende dela.
- Banco: RLS por `auth.uid()` e grants por coluna; um trigger em `auth.users` cria o perfil e recusa cadastro sem nome, 18+ ou aceite (vale mesmo para quem chama o Auth direto com a chave pública). Mensagens de erro nunca revelam se um e-mail existe.
- Dev: `npm run db:start`, `npm run backend` e o Metro. Web em `http://localhost:8081` com `EXPO_PUBLIC_CONTA_API_WEB=http://localhost:4000` (mesmo site, o cookie vale); Android com `EXPO_PUBLIC_CONTA_API=http://<ip-do-pc>:4000`. O próprio serviço responde o CORS, sem proxy.
- **Limite de tentativas** (o Auth só limita por IP, e pela API todos chegam com o IP do serviço): 60 pedidos por IP a cada 15 min em `cadastro`, `reenviar`, `verificar` e `entrar` (IP do cabeçalho `MALUVYA_CABECALHO_IP` ou da conexão), e 5 tentativas erradas de senha ou código por e-mail (login ou código certos zeram). Tabela `limites_auth` com chave em SHA-256, só para a service role; se o limite não puder ser conferido, o pedido é recusado. Ajuste com `MALUVYA_LIMITE_IP`, `MALUVYA_LIMITE_EMAIL` e `MALUVYA_JANELA_LIMITE` em `backend/.env`.
- **Quem confirma o código define a senha**: `verificar` recebe `{ email, codigo, senha, nome? }` e, depois do código, troca a senha e o nome pelos de quem confirmou e encerra as outras sessões. Assim, cadastrar antes o e-mail de outra pessoa não dá acesso à conta que ela confirmar.
### Papéis de usuário

- `aluno` (padrão de todo cadastro), `professor` e `admin`, em hierarquia: cada papel pode tudo o que os de baixo podem (`temPapel` em `dominio/papeis/regras.ts`). As funções de cada papel ainda não existem; rota nova que dependa de papel usa `exigirPapel(deps, usuarioId, minimo)` de `aplicacao/papeis/`.
- O papel é lido do banco a cada pedido, nunca do token nem do cliente. Vai na sessão (`perfil.papel`) só para o app decidir o que mostrar.
- Ninguém escolhe nem muda o próprio papel: o cadastro ignora `papel` nos metadados, o dono não tem grant de update na coluna e o admin não troca o próprio papel (o sistema nunca fica sem admin). Só a service role troca, por `public.trocar_papel()`, que grava `trocas_papel` (quem, de, para, quando) e encerra as sessões do alvo.
- **Painel de administração**: `app/src/app/admin.tsx` (botão na tela da conta, só para admin), com o transporte em `app/src/lib/conta/admin.ts`. Mostra o resumo das contas, as funções do admin (as que ainda não existem aparecem como "Em breve") e a lista de usuários com busca, paginação e troca de papel com confirmação. O app chama a API com o caminho inteiro (`chamarApi('/contas/...')`, `chamarApi('/admin/...')`).
- Primeiro admin (ou qualquer troca com acesso ao servidor): `npm run papel -- <email> <aluno|professor|admin>`.
- Contas de teste locais (`supabase/seed.sql`, carregadas no `db:reset`): `aluno@example.com` / `aluno-maluvya-teste` e `professor@example.com` / `professor-maluvya-teste`. Nunca ponha e-mail real na seed.

### Verificação e e-mails

- Códigos de verificação chegam no Mailpit (`http://127.0.0.1:54324`).
- **E-mails do Auth só levam código, nunca link** (confirmação, recuperação e acesso: `supabase/templates/`). O allow-list de redirect não tem esquema próprio (`maluvya://`): qualquer app Android pode registrá-lo e receber os tokens. Se um dia houver fluxo por link no Android, use App Link https verificado e PKCE, nunca esquema próprio.

## Testes (obrigatórios)

**Todo código novo ou alterado vem com teste no mesmo commit.** Cada função, cada regra e cada ramo de erro tem pelo menos um teste. Nada sobe para o GitHub sem `npm run precommit` verde: o hook `pre-push` (`.githooks/`, ativado pelo `npm install`) roda o mesmo comando que o CI (`.github/workflows/ci.yml`).

- Estilo ExUnit, com `node:test`: um `describe('funcao/aridade')` por função e um `it` por comportamento, com o nome dizendo a regra. Um arquivo `backend/test/<caminho>.test.ts` espelha cada `backend/src/<caminho>.ts` (mesmas camadas).
- **Regras puras e casos de uso**: dublês de `test/support/fakes.ts` (`depsFalsas`, `authFalso`, `fetchFalso`...), sem banco nem rede; arquivos rodam em paralelo.
- **Repositórios**: Postgres local de verdade com `itComBanco` (`test/support/banco.ts`): cada teste roda numa transação desfeita no fim, como o `Ecto.Adapters.SQL.Sandbox`. Dados com a fábrica `test/support/fabrica.ts` (`criarUsuario(tx, { nome })`), como o ExMachina.
- **HTTP**: `pedido()` de `test/support/conn.ts` monta um `Request` em memória para o roteador, como o `Phoenix.ConnTest`; o servidor node:http é testado numa porta livre.
- **Cobertura no backend**: 100% de linhas e de funções e 95% de ramos, senão `npm test` falha. Callback que nunca roda (ex.: `.catch(() => {})`) conta como função sem teste: use `try/catch`.
- **Banco**: RLS, grants e triggers em pgTAP (`supabase/tests/*.sql`, `npm run db:test`). **Ponta a ponta**: `backend/e2e/` sobe o serviço de verdade (`main.ts`) numa porta livre contra o Supabase local (`npm run test:e2e`).
- `content/` também tem testes (`content/test/`). O app (React Native) não tem lógica própria além de tela e transporte; o que for regra vai para o backend ou para `content/`, onde é testado.

## Obsidian é a fonte da verdade

- Vault: `G:\Meu Drive\Obsidian\segundo-cerebro\segundo-cerebro` (sobrescreva com a variável `MALUVYA_VAULT`).
- Poses: `Maluvya/Poses/*.md` (uma nota por pose; `Poses.md` é o índice). É a única cópia da nota: o sync lê só essa pasta.
- `Maluvya/Poses a revisar/`: um atalho (`Revisar - <Nome>.md`, embute a nota e a ilustração) para cada pose com ilustração e sem `revisado: true`. Mantida só por `npm run revisar` (o `npm run sync` roda no fim); o script só apaga arquivos com `pose_a_revisar` no frontmatter.
- Ilustrações oficiais: `Maluvya/Ilustracoes/*.png` (2048², transparente), índice em `Ilustracoes.md`. Regras do personagem em `Ilustracoes/_skill/identidade-visual.md`.
- Decisões e roadmap do app: `Maluvya/App/decisoes.md` e `Maluvya/App/roadmap.md`. Toda decisão importante vira entrada em `decisoes.md`.
- Antes de escrever no vault, leia o `CLAUDE.md` da raiz dele (frontmatter com `tags`, `data`, `pasta`; wikilinks; nunca dados pessoais).

### Schema do frontmatter de uma pose

Campos do vault (`tags`, `data`, `pasta`) e do fluxo de posts (`status`) convivem e são ignorados pelo app. **`status` é dos posts; `revisado` é do app.**

| Campo | Obrigatório p/ publicar | Valores |
|---|---|---|
| `revisado` | sim | `true` publica; `false` ou ausente = rascunho |
| `slug` | sim | kebab-case sem acento, único, imutável (vira `/pose/<slug>`) |
| `nome` | sim | pt-BR |
| `sanscrito` | não | omitir quando não houver |
| `nome_ingles`, `apelidos` | não | só busca e detecção de duplicata, não exibidos |
| `musculos`, `regiao` | sim (1+) | chaves de `content/src/vocabulario.ts` |
| `tipo` | sim (1+) | `alongamento`, `forca`, `mobilidade`, `equilibrio` |
| `posicao` | sim | `em-pe`, `sentado`, `ajoelhado`, `deitado`, `apoio-nas-maos`, `na-cadeira` |
| `beneficios`, `contraindicacoes` | sim (1+) | lista de frases |
| `imagem` | sim | nome do PNG em `Ilustracoes/` |
| `descricao_imagem` | não | alt para leitor de tela |
| `relacionadas` | não | wikilinks para outras notas de pose |

Corpo da nota: `## Execução` (lista numerada -> passos, obrigatória), `## Cuidados` (texto), `## Variações` (lista; wikilink opcional por item). Outras seções são ignoradas.

## Regras

1. **Pose não revisada nunca é publicada.** Só o Marcelo troca `revisado` para `true`. Claude nunca escreve `revisado: true`.
2. **Só entra no app pose com ilustração oficial** do personagem.
3. Erro numa pose revisada aborta o sync inteiro sem tocar em `content/generated`.
4. Wikilink para pose não publicada é descartado com aviso (rascunho não vaza para o app).
5. Termo novo de músculo ou região: acrescente em `vocabulario.ts` (com rótulo pt-BR) antes de usar na nota.
6. Conteúdo de saúde segue a marca: "sem promessas, só conhecimento". Benefício descreve o que a postura trabalha; contraindicação sempre presente.
7. **Poses não têm nível de dificuldade**, nem no app nem no vault (sem `dificuldade`, `nivel` ou tag `iniciante`). Nenhuma postura é apresentada como mais fácil ou mais desafiadora; adaptações vão em `## Variações`.

## Comandos

```bash
npm run auditar                      # relatório: ilustrações sem card, cards sem ilustração, duplicatas
npm run sync -- --verificar          # valida o vault, não escreve
npm run sync -- --previa <pasta>     # adesivos de todas as notas com ilustração (rascunhos inclusive), fora do app
npm run sync                         # gera content/generated (só revisado: true) e limpa "Poses a revisar"
npm run revisar                      # atualiza Maluvya/Poses a revisar (atalho de cada pose com ilustração não revisada)
npm run servir-imagens               # serve content/generated/images por HTTP (teste do modo servidor)
npm run db:start                     # Supabase local (precisa do Docker Desktop aberto); db:stop, db:status, db:reset
npm test                             # testes de content e do backend (backend com cobertura mínima; banco local no ar)
npm run db:test                      # pgTAP: RLS, grants e triggers (supabase/tests/*.sql)
npm run test:e2e                     # ponta a ponta: sobe o serviço e usa o Supabase local
npm run precommit                    # typecheck + lint + test + db:test + test:e2e (o pre-push e o CI rodam este)
npm run backend                      # serviço da API em dev (porta 4000, recarrega ao salvar; backend/.env)
npm run papel -- <email> <papel>     # define o papel de uma conta (aluno, professor, admin) direto no banco
npm run typecheck                    # todos os workspaces
npm run start --workspace @maluvya/app   # Metro (Expo Go / web)
```

Comando do Claude Code: `/sincronizar-poses` (`.claude/commands/sincronizar-poses.md`).

## Ambiente (Windows desta máquina)

- O **Smart App Control** está ligado e bloqueia executáveis sem assinatura reconhecida. Por isso:
  - os scripts rodam com o type stripping nativo do Node (`node arquivo.ts`), sem `tsx`/esbuild; imports relativos usam extensão `.ts` e o código precisa ser "erasable" (sem `enum`, `namespace`, parameter properties);
  - sharp funciona; o Metro também (bundle web testado).
- Node 22 está instalado como zip em `%LOCALAPPDATA%\Programs\node-v22.24.0-win-x64` (o MSI foi bloqueado). JDK 17 (Microsoft) em `JAVA_HOME`. Maestro em `%LOCALAPPDATA%\Programs\maestro\bin`.

## Imagens

`sync-poses` gera dois WebP por pose a partir do PNG do vault: `<slug>-card.<sha8>.webp` (384 px) e `<slug>-full.<sha8>.webp` (1024 px), com borda branca de adesivo (dilatação do alfa). O `sha8` cobre o SHA-256 do PNG, o tamanho e a borda da variante e `VERSAO_ADESIVO` (`scripts/src/config.ts`): o conteúdo nunca muda sob o mesmo nome, então o arquivo aceita cache imutável num CDN, e arquivo existente com esse nome é o cache do sync. **Mudou o algoritmo de `gerarAdesivo`? Aumente `VERSAO_ADESIVO`.** O `manifest.json` só registra o hash do PNG de cada pose.

- Telas nunca usam `imagens[slug]` direto: sempre `fonteImagem(slug, 'card' | 'full')` de `app/src/lib/imagens.ts`, o único ponto que decide entre bundle e servidor. Imagem que pode vir do servidor usa `<ImagemPose>` (`app/src/components/ImagemPose.tsx`), que cai para a cópia do bundle se a remota falhar.
- `EXPO_PUBLIC_IMAGENS_URL` (ver `app/.env.example`): vazio = tudo do bundle (padrão hoje). Preenchido = a imagem `full` vem de `<url>/<arquivo>`; o card continua no bundle para a lista funcionar offline.
- Teste local do modo servidor: `npm run servir-imagens` (só `node:http`, porta 8787, mesmo `Cache-Control` do CDN) e `EXPO_PUBLIC_IMAGENS_URL=http://<ip-do-pc>:8787` em `app/.env.local`.
- Estratégia para 500+ poses (full no CDN com domínio próprio, catálogo remoto): `Maluvya/App/decisoes.md`.

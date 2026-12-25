# Maluvya — app

Biblioteca gratuita de posturas de yoga, alongamento e mobilidade. Conta **obrigatória** e gratuita (serviço Node próprio em `backend/`, com Postgres e Auth do Supabase): sem login só abrem as telas de entrada, `/termos`, `/privacidade`, `/excluir-conta` e, **só na web**, `/posturas` e `/pose/<slug>` (também com `/en` e `/es` na frente). No celular, quem já entrou continua usando a biblioteca offline. Em pt-BR (original), en-US e es (ver "Idiomas"). Alunos e professores, uso principal no celular. Alvo: Android (Play Store) e web pelo mesmo código; iOS no futuro.

## Arquitetura

Monorepo com npm workspaces. Node ≥ 22.13 (exigência do Expo SDK 58).

| Pasta | Pacote | O que é |
|---|---|---|
| `app/` | `@maluvya/app` | Expo SDK 58 + Expo Router (rotas em `app/src/app/`), TypeScript strict. Leia `app/AGENTS.md` antes de mexer em API do Expo. |
| `content/` | `@maluvya/content` | `src/schema.ts` (Zod, fonte única do schema), `src/vocabulario.ts` (termos aceitos e rótulos pt-BR), `src/filtros.ts` e `src/busca.ts` (filtros e busca em linguagem natural) e `src/pratica.ts` (andamento de uma sequência), puros e testáveis sem RN, `generated/` (saída do sync, **commitada**, nunca editar à mão). |
| `backend/` | `@maluvya/backend` | **Serviço da API, dono de todas as regras de negócio.** Node com `node:http`, arquitetura limpa em camadas (ver "Backend"). Dev: `npm run backend` (porta 4000, lê `backend/.env`; copie de `.env.example`). |
| `contrato/` | `@maluvya/contrato` | Contrato da API: só tipos de pedido, resposta e erro, sem código que rode. O backend implementa, o app consome (sempre `import type`). |
| `supabase/` | (CLI do Supabase, `npx supabase`) | Só infraestrutura de dados: Postgres e Auth locais, `config.jsonc`, `migrations/` (SQL versionado), `templates/` (e-mails) e `tests/` (pgTAP). Sem Edge Functions. |
| `scripts/` | `@maluvya/scripts` | `sync-poses.ts` (vault -> `content/generated`) e `auditar-vault.ts` (relatório para o `/sincronizar-poses`). |

Web: `output: static` (uma página por pose via `generateStaticParams`). O `+html.tsx` precisa renderizar `headNodes`/`bodyNodes` de `useServerDocumentContext` (SDK 58). Para larguras dependentes da janela, use `useLargura()` em vez de `useWindowDimensions` (hidratação). Filtros e busca vivem nos search params da rota.

**CSP**: `app/csp.js` monta a política com o hash dos scripts do build. Endereço novo que a página precise chamar entra em `origensDoAmbiente`; sem isso o navegador bloqueia em produção e não em dev.

Offline-first: `poses.json` e os WebP vão dentro do bundle. `content/generated/images.ts` mapeia slug -> `require()` porque o Metro só aceita require estático.

## Backend
O backend é um serviço próprio, separado do front, e o único dono das regras de negócio. O app só mostra telas, chama a API e exibe os erros (inclusive a mensagem de cada campo) que ela devolve; não valida nem decide nada. O app nunca importa o backend (o lint barra): os dois só compartilham `@maluvya/contrato`. O banco guarda os dados e se defende sozinho (RLS, constraints, trigger de cadastro), como segunda linha de defesa.

Camadas em `backend/src/`, com a regra de dependência de fora para dentro garantida pelo lint (`no-restricted-imports` em `backend/eslint.config.js`; import na direção errada quebra o `precommit`):

- `dominio/<contexto>/`: tipos e regras puras (validação com mensagens, tradução de erros, versões dos Termos). Não importa nada de fora do domínio, nem `postgres`, `node:*` ou o contrato.
- `aplicacao/<contexto>/`: casos de uso (`index.ts`, a API pública do contexto) e portas (`portas.ts`: Auth, repositórios, verificador de senha). Importa só o domínio. Dependências chegam por parâmetro (`deps`), nunca por import global.
- `adaptadores/entrada/http/`: `servidor.ts` (node:http <-> Request/Response), roteador, rotas, cookies, corpo (até 8 KB, só JSON) e status. Chama casos de uso; nunca a saída direto. Nenhuma regra mora aqui.
- `adaptadores/saida/`: Postgres (`postgres/`, com `comoPapel()`), GoTrue por REST (`gotrue.ts`, sem SDK), Storage por REST (`storage.ts`) e HIBP (`hibp.ts`). Implementam as portas.
- `principal/`: `config.ts` (ambiente), `app.ts` (raiz de composição: liga cada porta ao adaptador) e `main.ts` (sobe o servidor).
- **Resultado, não exceção**: caso de uso devolve `{ ok: true, valor } | { ok: false, erro }` (`dominio/compartilhado/resultado.ts`). `throw` só para o inesperado (banco fora do ar, bug), que vira 500.
- **Banco**: o serviço conecta direto no Postgres (`MALUVYA_DB_URL`) e cada consulta troca de papel com `comoPapel()` (`authenticated` com `auth.uid()` do usuário, ou `service_role`): a RLS continua valendo.
- **Rotas em `entrada/http/`**: `sessao.ts` (quem pede e as `deps` dele), `rota.ts` (moldes `comConsulta`, `comEnvio` e `comSessao`) e um arquivo por contexto. Rota nova usa os moldes.
- **Log e alerta** (`entrada/http/observacao.ts`, `saida/alerta.ts`): uma linha JSON por pedido, com número próprio, que também volta em `X-Pedido-Id`. Nunca leva e-mail, IP, corpo nem parâmetros da URL. Resposta 5xx avisa em `MALUVYA_ALERTA_URL` (webhook), no máximo uma vez a cada 5 minutos.
- **Fila por pessoa** (`emFila`, `saida/postgres/banco.ts`): regra que conta e depois grava (limites de quantidade) roda dentro dela, senão uma rajada em paralelo fura o limite. Quem espera não segura conexão do banco. Não chame uma fila de dentro da mesma fila.
- **Data API do Supabase fechada**: `recusar_data_api()` roda antes de cada pedido do PostgREST e recusa todos. Os grants para `authenticated` existem só para a API, que usa `comoPapel()`.
- **Limite geral**: 300 pedidos por IP por minuto em todas as rotas menos `/saude` (`aplicacao/limites/geral.ts`, em memória, por instância; `MALUVYA_LIMITE_GERAL`).
- Rotas: `/contas/cadastro`, `reenviar`, `verificar`, `entrar`, `recuperar`, `redefinir`, `sessao` (GET), `sair` e `renovar` (só nativo); com sessão, `/contas/senha`, `email`, `email/confirmar`, `perfil`, `aceite`, `dados` (GET), `excluir` e `duas-etapas/codigo`, `iniciar`, `confirmar` e `desativar`; `/saude` (GET, para a hospedagem); `/sequencias` (GET), `/sequencias/salvar` e `/sequencias/excluir`; `/favoritos` (GET) e `/favoritos/salvar`; `/admin/resumo` e `/admin/usuarios` (GET) e `/admin/usuarios/papel` (só admin); `/praticas*`, `/perfis*`, `/sequencias/link` e `/sequencias/compartilhada`, `/publicacoes*`, `/suporte/*` e as de revisão e atendimento em `/admin/*` (lista completa no topo do contrato). Rotas em `contrato/src/index.ts`; formatos em um arquivo por contexto, ao lado.
- Contexto novo: `dominio/<nome>/` + `aplicacao/<nome>/` (casos de uso e portas) + adaptadores de saída + rotas em `adaptadores/entrada/http/` + ligação em `principal/app.ts` + tipos no `contrato`. Cada arquivo com seu teste espelhado.
- **Produção**: passo a passo em `docs/producao.md`; imagem em `backend/Dockerfile`. Com `NODE_ENV=production`, `lerConfig` recusa subir com configuração de dev (origem ou Supabase sem https, sem chave secreta, sem cabeçalho de IP, sem certificado do banco). O build de produção do app faz o mesmo (`app/producao.js`).
- Hospedagem de produção ainda não escolhida (ex.: Cloud Run ou Fly.io). Atrás dela, configure `MALUVYA_CABECALHO_IP` com o cabeçalho de IP que ela garante (ex.: `fly-client-ip`); sem isso, o limite por IP usa o endereço da conexão.

### Contas (obrigatórias)

- Telas: grupo `(entrada)` (`/conta/entrar`, `cadastro`, `verificar`, `recuperar`) e grupo `(privado)` (biblioteca, `/pose/<slug>`, `/admin`, `/conta` e `/conta/nome`, `email`, `senha`, `excluir`). **Tela nova que exige login vai em `(privado)/`**: o `_layout.tsx` do grupo é o portão. O de `(entrada)` leva sozinho para a página pedida assim que a conta entra. O portão é de tela: `poses.json` vai no bundle e não é segredo. Estado e ações: `useConta()` de `app/src/lib/conta/ContaProvider.tsx`; telas nunca falam com a API direto.
- **Web nunca guarda token**: sessão em cookies `HttpOnly; Secure; SameSite=Lax` com `Path=/` (a API tem endereço próprio), com checagem de `Origin` e, em produção, prefixo `__Host-` no nome. **Nativo** (pedido sem `Origin`): os tokens vêm no corpo, ficam no SecureStore em pedaços (`sessaoNativa.ts`, `armazenamento.ts`) e voltam em `Authorization: Bearer`; 401 em `/sessao` = renovar com `/renovar`. Sem `Origin`, cookies são ignorados. O app não usa supabase-js.
- Sem `EXPO_PUBLIC_CONTA_API` (nativo) ou `EXPO_PUBLIC_CONTA_API_WEB` (web) no `app/.env.local`, o app só mostra um aviso (`indisponivel`).
- **Falha do servidor nunca desloga**: só `nao_autenticado` apaga a sessão. Auth fora do ar vira `falha` (`authIndisponivel`), e a web sem resposta mostra "Sem conexão" (`sem_servidor`).
- **Ação sensível pede a senha de novo** (`confirmarSenha`: trocar senha, trocar e-mail, excluir). Trocar senha ou e-mail abre uma sessão nova e derruba as outras.
- **Duas etapas** (código de aplicativo autenticador, TOTP nativo do Auth; `aplicacao/contas/duas-etapas.ts`): sem ela na sessão, admin não usa nenhum poder de admin (`exigirPapel` responde `segundo_fator`). A API lê do Auth se a conta tem autenticador e, do token (`aal2`), se a sessão passou pela etapa. Com ela ativa, trocar senha ou e-mail, excluir e **recuperar a senha** pedem também `codigoFator`. Para ativar, além da senha, é preciso um código enviado ao e-mail (`duas-etapas/codigo`). Cada código do autenticador vale uma vez só. No app: `<ComDuasEtapas>` em volta de tela de admin (o `TelaAdmin` já faz) e `<CampoFator>` onde a API pede. Perdeu o aplicativo: `npm run duas-etapas:remover -- <email>`.
- Troca de e-mail exige um código de cada endereço. Se o novo já tem conta, a resposta é a mesma e o endereço atual recebe um código sem uso; por isso `troca-email.html` e `reautenticacao.html` precisam ser iguais, com o mesmo assunto.
- **Termos e Política**: textos em `content/src/legal.ts`, versão também em `dominio/contas/regras.ts` (um teste confere). Versão nova = todo mundo aceita de novo no próximo acesso (`aceitePendente`).
- Exclusão (`excluir_conta`) apaga tudo em cascata; o último admin não pode sair. Tabela nova com dado de usuário: FK em cascata para `auth.users` **e** entrada em `exportar_dados()`.
- `limpar_expirados()` roda todo dia pelo pg_cron: apaga cadastros sem confirmação há 7 dias e tentativas de mais de 1 dia. Prazo mudou? Atualize a Política.
- Banco: RLS por `auth.uid()` e grants por coluna; um trigger em `auth.users` cria o perfil e recusa cadastro sem nome, 18+ ou aceite (vale mesmo para quem chama o Auth direto com a chave pública). Mensagens de erro nunca revelam se um e-mail existe.
- Dev: `npm run db:start`, `npm run backend` e o Metro. Web em `http://localhost:8081` com `EXPO_PUBLIC_CONTA_API_WEB=http://localhost:4000` (mesmo site, o cookie vale); Android com `EXPO_PUBLIC_CONTA_API=http://<ip-do-pc>:4000`. O próprio serviço responde o CORS, sem proxy.
- **Limite de tentativas** (o Auth só limita por IP, e pela API todos chegam com o IP do serviço): 60 pedidos por IP a cada 15 min em `cadastro`, `reenviar`, `verificar` e `entrar` (IP do cabeçalho `MALUVYA_CABECALHO_IP` ou da conexão), e 5 erros por conta **em cada rede**, com teto de 50 por conta somando todas: errar de propósito a senha de alguém não tranca a pessoa na rede dela (acertar zera a contagem da rede). Senha, código de e-mail, recuperação, código do autenticador e envio de e-mail têm contagens separadas. Em IPv6, a rede é o /64. Respostas que enviam e-mail levam um tempo mínimo (`semPressa`), para não revelar se a conta existe. Com `SUPABASE_SECRET_KEY`, a API repassa ao Auth o IP de cada pessoa (`Sb-Forwarded-For`). Tabela `limites_auth` com chave em SHA-256, só para a service role; se o limite não puder ser conferido, o pedido é recusado. Ajuste com `MALUVYA_LIMITE_IP`, `MALUVYA_LIMITE_EMAIL`, `MALUVYA_LIMITE_CONTA` e `MALUVYA_JANELA_LIMITE` em `backend/.env`.
- **Quem confirma o código define a senha**: `verificar` recebe `{ email, codigo, senha, nome? }` e, depois do código, troca a senha e o nome pelos de quem confirmou e encerra as outras sessões. Assim, cadastrar antes o e-mail de outra pessoa não dá acesso à conta que ela confirmar.
### Início, posturas abertas e tema

- Abas em `(privado)/(abas)/`: Início (`/`), Posturas (`/posturas`), Sequências (`/sequencias`, com Minhas e Prontas: `?ver=prontas`) e Favoritos.
- **Posturas sem conta na web**: `abertaSemConta()` (`app/src/lib/abertas.ts`) é a lista única do que o portão deixa passar. Nessas telas não há `estado.perfil`, e os providers recebem `email: null` e não carregam nada. Botão que precisa de conta usa `useComConta()`, que leva ao login e volta para o destino.
- **Início**: até três perguntas opcionais (objetivo, lugar, tempo) guardadas em `preferencias` da conta (`POST /contas/preferencias`, junta com o que já havia). A regra do que sugerir está em `content/src/inicio.ts`.
- **Tema claro e escuro**: a pessoa escolhe um dos dois na conta; antes da primeira escolha, vale o do aparelho. Cores em `app/src/theme/paleta.ts`. Estilos com cor usam `criarEstilos(() => ({...}))` e `cor.*`, nunca `StyleSheet.create` nem cor escrita à mão: na web viram variáveis CSS (o HTML estático serve aos dois temas), no celular um estilo por tema. Cor lida fora de um componente ou de `criarEstilos` não acompanha o tema no celular. Cor nova entra nos dois temas, e o contraste é conferido pelo axe nos dois.
- `EXPO_PUBLIC_SITE_URL`: links compartilhados, `og:image`, `sitemap.xml` e `robots.txt` (`app/sitemap.js`).

### Idiomas

- O português é o original e fica no código: `t('Texto com {campo}', { campo })` de `@/lib/idioma`. As traduções estão em `app/src/lib/idioma/en.ts` e `es.ts` (a chave é o texto em português); rótulos do vocabulário, em `content/src/idiomas.ts`. **Texto novo na tela entra nos dois dicionários no mesmo commit**: `app/test/idioma.test.js` acusa o que falta, o que sobra e campo diferente.
- Texto guardado fora de componente fica em português e passa por `t()` ao mostrar. Em `generateMetadata`, use `traduzirPara(idioma, ...)`, nunca `t()`.
- Qual idioma vale: endereço (`/en`, `/es`), escolha no aparelho, conta (`preferencias.idioma`), visita, aparelho. Página que os buscadores leem, sem escolha, fica em português. Trocar o idioma refaz as telas (`key` da pilha).
- Dentro de `/en` e `/es`, link para postura usa `noIdioma('/pose/x')`. Cabeçalho dessas páginas com `cabecalho({ idioma })` (canonical e `hreflang`).
- API: a mensagem de erro segue o `Accept-Language` (`entrada/http/mensagens.ts`). E-mails: um só modelo com os três textos, escolhidos por `.Data.idioma`; assuntos em `supabase/config.jsonc`. Mudou modelo ou assunto? Reinicie o Supabase local.
- Termos e Política: `legal(idioma)`; traduções em `content/src/legal-traduzido.ts`, com aviso de que vale a versão em português. Mudou `legal.ts`, mude lá também.
- Sequências, perfis e chamados ficam no idioma de quem escreveu.
- **Posturas**: `Maluvya/Poses traduzidas/<en|es>/<Nome> (<idioma>).md`, ligadas pelo `slug`. O sync gera `content/generated/traducoes.json`; tradução que falta ou não bate com o original fica de fora, com aviso, e o app mostra o português. `origem` é a impressão do texto traduzido: o sync avisa se o português mudou depois. Claude pode traduzir postura publicada sem pedir revisão.

### Anotações, meta, avaliação e redes

- **Anotações** (`anotacoes`, rotas `/anotacoes` e `/anotacoes/salvar`): texto pessoal por postura, até 500 caracteres e 500 por conta; vazio apaga. Só o dono vê. Aparece na postura e na prática. Estado em `useAnotacoes()`, com cópia no celular.
- **Meta da semana**: `preferencias.meta` (1 a 7 dias ou nada), em `/conta/preferencias`. Só mostra o andamento, sem cobrança.
- **"Esta prática ajudou?"**: `POST /praticas/avaliar`, guardada na própria prática (com o histórico desligado, não aparece). O admin vê só somas em `GET /admin/avaliacoes` (90 dias; item só com 3 pessoas ou mais).
- **Relatar um ajuste**: na postura, só professor e admin veem; abre um chamado de conteúdo. A equipe tem teto de 30 chamados em andamento (`MAX_DA_EQUIPE`), não 5.
- **Imagem da prática** (`components/cartao/`): canvas na web, `react-native-view-shot` e `expo-sharing` no celular. Nunca leva o nome da pessoa.
- Redes sociais em `app/src/lib/redes.ts`: só links, sem script de terceiros.

### Histórico, lembretes, perfis e links

- **Histórico de práticas** (`praticas`): guardado para todos, sem perguntar; a pessoa apaga ou desliga em `/historico` (`preferencias.historico: false`), e a API não guarda nada enquanto estiver desligado. Só o dono vê. Conta prática com pelo menos 10 s nas posturas. O calendário e as semanas seguidas estão em `content/src/historico.ts`: sem ranking nem cobrança. No celular, prática sem internet espera em `praticasPendentes` (`HistoricoProvider`). O `id` nasce no app: repetir não duplica.
- **Lembretes** só no celular (`lembretes.native.ts`, `expo-notifications`): avisos semanais no próprio aparelho, sem servidor. A lista de avisos do sistema é a única fonte. Somem ao sair da conta ou ao excluir a sequência.
- **Perfil público** (`perfis_publicos`, rotas `/perfis`): só existe se a pessoa criar em `/conta/perfil`; qualquer papel pode ter. Mostra nome, apresentação e papel, nunca o e-mail, e só para quem tem conta. Admin oculta com `/admin/perfis/ocultar`, e isso fica em `acoes_admin`.
- **Link de sequência** (`links_sequencia`): professor e admin ligam e desligam em `/sequencia`; quem recebe abre `/compartilhada?codigo=`, com conta. Mostra a sequência como está agora, não uma cópia.

### Sequências

- A pessoa monta sequências com as posturas da biblioteca: tempo por postura e descanso entre elas, os dois opcionais. O descanso é um só para a sequência inteira. Tabela `sequencias` (itens em `jsonb`, RLS por dono, entra em `exportar_dados()`); regras em `dominio/sequencias/regras.ts` (até 200 posturas por sequência, 200 sequências por pessoa, tempos de 5 s a 30 min).
- Rotas: `GET /sequencias`, `POST /sequencias/salvar` (cria ou altera pelo `id`, que nasce no app: repetir o pedido não duplica) e `POST /sequencias/excluir`.
- Telas: aba Sequências e `/sequencia?id=`, `/sequencia/editar[?id=]` e `/sequencia/praticar?id=`. O id vai na query, não no caminho, porque a web é estática.
- Estado em `useSequencias()` (`app/src/lib/sequencias/SequenciasProvider.tsx`). No celular há uma cópia no aparelho (`app/src/lib/copiaLocal.native.ts`), marcada com o e-mail da conta e apagada ao sair: dá para praticar sem internet, mas criar, alterar e excluir precisam da API.
- **Prática**: toda a regra (etapas, avanço automático, pausa, resumo) está em `content/src/pratica.ts`, com o tempo passado por parâmetro; `usePratica` só bate o relógio. Sair do app pausa.
- Ordem por arrasto em `ListaArrastavel.tsx` (linhas de altura fixa, só a alça arrasta). A folha do item tem "Mover para cima/baixo" para quem não usa o gesto: mantenha as duas formas.

### Sequências prontas

- Tabela `publicacoes`, só para a `service_role`. As colunas são a **última versão enviada**; `publicada` (jsonb) é a cópia que está **no ar**. Versão nova em análise ou rejeitada não derruba a que já foi aprovada.
- Professor envia e espera; admin publica na hora, como oficial (`autor_id` nulo = "Maluvya", editável por qualquer admin). Ninguém edita a de outro professor. `decidir` leva a `versao` que o admin leu: se o professor mandou outra, responde `desatualizado`. A numeração das versões é uma só para a tabela e nunca se repete. O nome do professor é gravado no envio (`autor_nome`) e vai junto na cópia no ar: mudar o perfil não muda a assinatura. Nome que contém "Maluvya" não publica. Rejeitar e retirar exigem mensagem.
- App: `/sequencias?ver=prontas`, `/pronta?id=`, `/sequencia/praticar?pronta=`, `/publicacoes` (as próprias) e `/admin/publicacoes`. O `Editor` (`components/sequencias/Editor.tsx`) é o mesmo das sequências pessoais. Busca e região em `content/src/prontas.ts`. No celular, a última lista fica no aparelho para ver e praticar sem internet; publicar e revisar precisam da API.

### Favoritos

- A pessoa marca posturas e sequências prontas com o coração (`<BotaoFavorito>`, nos cartões e nas telas de detalhe) e vê tudo na aba `/favoritos`. Tabela `favoritos`: cada linha tem `pose` (slug) **ou** `pronta_id`; RLS por dono, entra em `exportar_dados()`; até 500 por conta.
- `POST /favoritos/salvar` diz como deve ficar (`favorito: true` ou `false`), então repetir não muda nada. Só se marca sequência que está no ar; se ela sair do ar, continua marcada, e some se for excluída.
- Estado em `useFavoritos()` (`app/src/lib/favoritos/`): o coração muda na hora e volta, com aviso, se a API recusar. As chamadas vão em fila, na ordem dos toques. No celular há cópia no aparelho: dá para ver sem internet, mas marcar precisa da API.

### Central de atendimento

- Tabelas `chamados`, `mensagens_chamado` (`interna` = nota só dos admins), `anexos`, `suporte_bloqueios`, `filtros_atendimento`. O dono só lê as próprias linhas, sem notas internas nem sinais de abuso (RLS e grants por coluna); **toda escrita passa pela API**. A pessoa vê "Atendimento Maluvya", nunca o nome do admin, e vê spam como encerrado.
- **Contra abuso** (limites em `dominio/suporte/regras.ts`): texto com conteúdo de verdade, 5 chamados em andamento, 5 por dia, 20 mensagens por hora, 20 arquivos por dia e chamado igual recusado. Os limites são conferidos em `emFila` (trava por pessoa), para rajada em paralelo não furar. Sinais de abuso **marcam** o chamado como suspeito, nunca recusam: quem decide é o admin. Três spams em 90 dias suspendem o atendimento por 30 dias.
- **Anexos**: bucket privado `anexos`. `/suporte/anexos` reserva e devolve um endereço de envio (PUT direto ao Storage, uma vez só); ao usar, a API confere tamanho e primeiros bytes. Leitura por link de 10 minutos. Sem HTML nem SVG. Sem `SUPABASE_SECRET_KEY`, respondem `anexos_indisponiveis`. Não há antivírus.
- Apagar a linha de `anexos` põe o caminho em `arquivos_a_apagar`; o serviço apaga do Storage a cada 10 minutos (`limparArquivos`) e de novo depois de 3 horas, quando o endereço de envio já venceu.
- Avisos só dentro do app (`useNovidades()`: ponto no botão da conta). Sem e-mail nem push. `limpar_expirados()` encerra chamado parado há 14 dias.
- No Android em dev, os anexos precisam de `MALUVYA_ARQUIVOS_URL=http://<ip-do-pc>:54321` em `backend/.env`.
- **Acessibilidade na web**: use `aria-checked`, `aria-disabled` e afins (o `accessibilityState` não chega ao navegador), e `accessibilityLabel=""` em imagem decorativa (no `expo-image` é ele que vira o `alt`). O título da página vem de `TelaConta`.
- Dados de tela que vêm da API: `useRecurso(rota)` com `<ComRecurso>`, e `useAcao()` para enviar (`app/src/lib/useRecurso.ts`).

### Papéis de usuário

- `aluno` (padrão de todo cadastro), `professor` e `admin`, em hierarquia: cada papel pode tudo o que os de baixo podem (`temPapel` em `dominio/papeis/regras.ts`). Professor publica sequências com aprovação; admin aprova, atende chamados e gerencia papéis. Rota nova que dependa de papel usa `exigirPapel(deps, usuarioId, minimo)` de `aplicacao/papeis/`.
- O papel é lido do banco a cada pedido, nunca do token nem do cliente. Vai na sessão (`perfil.papel`) só para o app decidir o que mostrar.
- Ninguém escolhe nem muda o próprio papel: o cadastro ignora `papel` nos metadados, o dono não tem grant de update na coluna e o admin não troca o próprio papel. O último admin não é rebaixado, nem pela linha de comando. Só a service role troca, por `public.trocar_papel()`, que grava `trocas_papel` (quem, de, para, quando; `pelo_sistema` separa a linha de comando do admin que já excluiu a conta) e encerra as sessões do alvo.
- **Registro do que o admin faz**: tabela `acoes_admin` (só se acrescenta; 1 ano), pela porta `aplicacao/auditoria/`. Ação nova de admin sobre dado ou conteúdo de outra pessoa chama `deps.auditoria.registrar`; nunca ponha texto escrito por alguém no `detalhe`. Ainda não há tela: consulte pelo banco.
- **Painel de administração**: `app/src/app/(privado)/admin.tsx` e `(privado)/admin/` (botão na tela da conta, só para admin), com as partes em `app/src/components/admin/`. Mostra o resumo das contas, as funções do admin (as que ainda não existem aparecem como "Em breve") e a lista de usuários com busca, paginação e troca de papel com confirmação. O app chama a API com o caminho inteiro (`chamarApi('/contas/...')`, `chamarApi('/admin/...')`).
- Primeiro admin (ou qualquer troca com acesso ao servidor): `npm run papel -- <email> <aluno|professor|admin>`.
- Contas de teste locais (`supabase/seed.sql`, carregadas no `db:reset`): `aluno@example.com` / `aluno-maluvya-teste` e `professor@example.com` / `professor-maluvya-teste`. Nunca ponha e-mail real na seed.

### Verificação e e-mails

- Códigos por e-mail têm 8 números; os do aplicativo autenticador, 6.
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
- **Fluxos no navegador**: `app/test-web/` (`npm run test:web`) usa o Chrome instalado (`playwright-core`), o site exportado em `app/dist-teste` com a CSP e a API numa porta própria. Cada tela aberta passa pelo `axe-core` (WCAG 2.2 AA) e qualquer violação da CSP reprova. Tela nova importante entra nesses fluxos. Fica fora do precommit pelo tempo; a CI roda.
- **Android**: roteiros do Maestro em `app/maestro/` (`maestro test app/maestro`, com o APK de `preview` instalado). Não rodam na CI.
- `content/` também tem testes (`content/test/`), `scripts/test/` garante que pose não revisada nunca sai no sync (vault falso, `MALUVYA_SAIDA`), e `app/test/` confere a trava do build de produção. O app (React Native) não tem lógica própria além de tela e transporte; o que for regra vai para o backend ou para `content/`, onde é testado.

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
npm test                             # testes do app (config), de content e do backend (backend com cobertura mínima; banco local no ar)
npm run db:test                      # pgTAP: RLS, grants e triggers (supabase/tests/*.sql)
npm run test:e2e                     # ponta a ponta: sobe o serviço e usa o Supabase local
npm run test:web                     # fluxos no Chrome com o site exportado, a CSP e a API de verdade, e acessibilidade (axe); ~3 min, na CI
npm run carga                        # carga na API com o banco local (~25 s)
npm run ensaio:backup                # copia, restaura e compara o banco local
npm run formatar                     # Prettier em todo o código (o precommit confere)
npm run precommit                    # formato, typecheck, lint, test e db:test em paralelo, depois test:e2e (o pre-push e o CI rodam este)
npm run exportar:web                 # build do site em app/dist, com a CSP daquele build em dist/_headers
npm run duas-etapas:remover -- <email> # para quem perdeu o aplicativo autenticador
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

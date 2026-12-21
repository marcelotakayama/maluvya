# Maluvya — app

Biblioteca aberta e gratuita de posturas de yoga, alongamento e mobilidade. Sem login, sem backend, só pt-BR. Alunos e professores, uso principal no celular. Alvo: Android (Play Store) e web pelo mesmo código; iOS no futuro.

## Arquitetura

Monorepo com npm workspaces. Node ≥ 22.13 (exigência do Expo SDK 58).

| Pasta | Pacote | O que é |
|---|---|---|
| `app/` | `@maluvya/app` | Expo SDK 58 + Expo Router (rotas em `app/src/app/`), TypeScript strict. Leia `app/AGENTS.md` antes de mexer em API do Expo. |
| `content/` | `@maluvya/content` | `src/schema.ts` (Zod, fonte única do schema), `src/vocabulario.ts` (termos aceitos e rótulos pt-BR), `src/filtros.ts` e `src/busca.ts` (filtros e busca em linguagem natural, puros e testáveis sem RN), `generated/` (saída do sync, **commitada**, nunca editar à mão). |
| `scripts/` | `@maluvya/scripts` | `sync-poses.ts` (vault -> `content/generated`) e `auditar-vault.ts` (relatório para o `/sincronizar-poses`). |

Web: `output: static` (uma página por pose via `generateStaticParams`). O `+html.tsx` precisa renderizar `headNodes`/`bodyNodes` de `useServerDocumentContext` (SDK 58). Para larguras dependentes da janela, use `useLargura()` em vez de `useWindowDimensions` (hidratação). Filtros e busca vivem nos search params da rota.

Offline-first: `poses.json` e os WebP vão dentro do bundle. `content/generated/images.ts` mapeia slug -> `require()` porque o Metro só aceita require estático.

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

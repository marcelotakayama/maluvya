---
description: Compara as ilustrações do vault com as poses do app, cria rascunhos para ilustrações novas e regenera o conteúdo (nunca publica pose não revisada).
argument-hint: "[nome da postura, opcional: limita a uma ilustração]"
allowed-tools: Bash(npm run auditar*), Bash(npm run sync*), Read, Write, Edit, Glob, Grep
---

# /sincronizar-poses

Sincroniza o vault do Obsidian (`Maluvya/Ilustracoes/` e `Maluvya/Poses/`) com o app. Leia o `CLAUDE.md` da raiz do repositório e o `CLAUDE.md` da raiz do vault antes de escrever qualquer nota.

Argumento opcional: $ARGUMENTS (se vier, trabalhe só nessa postura).

## Regras que não se quebram

1. **Nunca escreva `revisado: true`** e nunca altere uma nota que já tem `revisado: true`. Só o Marcelo marca uma pose como revisada.
2. **Só entra pose com ilustração oficial** (PNG em `Maluvya/Ilustracoes/`). Nota sem ilustração é listada, não completada.
3. Não mexa em `status` (fluxo de posts) nem apague campos existentes (`tags`, `data`, `pasta`, seções do corpo). Acrescente o que falta.
4. Conteúdo de saúde: linguagem da marca ("sem promessas, só conhecimento"), sem prometer cura ou resultado. Benefícios descrevem o que a postura trabalha. Contraindicações e cuidados sempre presentes. Não invente fonte.
6. **Poses não têm nível de dificuldade** (decisão de 2026-12-20): não escreva `dificuldade`, `nivel` nem tag `iniciante`/`intermediario`/`avancado`, e não use "fácil", "difícil" ou "para iniciantes" para rotular a postura. Adaptações (apoio, joelho dobrado) vão em `## Variações`.
5. Possível duplicata: **não crie nota**. Liste e pergunte.

## Passos

1. Rode `npm run auditar -- --json` na raiz do repositório e leia o relatório.
2. Mostre um resumo em tabelas curtas:
   - Ilustrações sem card (com nome, sânscrito e inglês vindos de `Ilustracoes.md`).
   - Cards sem ilustração (notas cuja imagem não existe em `Ilustracoes/`).
   - Possíveis duplicatas (mesmo nome, mesmo sânscrito sem "(variação)", ou dHash parecido).
   - Notas com ilustração mas com campos faltando para o app.
   - Inconsistências do índice (PNG fora do índice, índice apontando para arquivo inexistente).
3. Para cada **ilustração sem card** que não é possível duplicata, crie `Maluvya/Poses/<Nome canônico>.md` como rascunho:
   - Fonte da execução: a seção da postura em `Maluvya/Ilustracoes/_skill/catalogo-posturas.md`, a observação em `Ilustracoes.md` e a própria imagem (abra o PNG e descreva o que ela mostra, inclusive o lado).
   - Use o modelo abaixo. Preencha todos os campos do schema com valores do vocabulário em `content/src/vocabulario.ts`. Se um termo necessário não existir, não invente: deixe o campo com os termos que existem e cite o que faltou no resumo final.
4. Para cada **nota com ilustração e campos faltando** (e `revisado` diferente de true): acrescente os campos que faltam no frontmatter, `revisado: false`, e a seção `## Variações` se não existir (relacionadas ficam só no frontmatter). Preserve o texto já escrito. Se a ilustração mostrar um lado diferente do que diz o índice, não corrija o índice: aponte no resumo.
5. Atualize os índices do vault:
   - `Maluvya/Poses/Poses.md`: uma linha por pose, no formato já usado, acrescentando ` · rascunho do app` ou ` · no app` conforme `revisado`.
   - `Maluvya/Ilustracoes/Ilustracoes.md`: só se houver PNG fora do índice (acrescente a linha no formato do comentário do arquivo).
   - Atualize a contagem em `Maluvya/Maluvya.md` se ela mudou.
   - `Maluvya/Poses a revisar/`: não escreva nada lá à mão. Rode `npm run revisar`: ele cria um atalho para cada pose com ilustração e `revisado` diferente de true, e apaga os das já revisadas.
6. Rode `npm run sync -- --verificar` e mostre a saída. Se houver erro em pose revisada, explique o erro e pare.
7. Rode `npm run sync -- --previa "<scratchpad>/previa-adesivos"` para gerar a prévia dos adesivos (inclusive dos rascunhos, fora do app) e mostre 1 ou 2 imagens.
8. Rode `npm run sync` (só publica `revisado: true`; no fim, ele mesmo limpa a pasta `Poses a revisar`, apagando os atalhos das poses revisadas). Mostre quantas poses estão no app, o relatório da pasta e o `git diff --stat content/`.
9. Termine com a lista do que o Marcelo precisa revisar (são os atalhos em `Maluvya/Poses a revisar/`) e a frase: "Para publicar, revise a nota em `Maluvya/Poses/` (o atalho em `Poses a revisar` abre ela) e troque `revisado: false` por `revisado: true`; depois rode `npm run sync`."

## Modelo de nota nova

```markdown
---
tags:
  - maluvya
  - pose
data: <hoje, AAAA-MM-DD>
pasta: "[[Maluvya/Poses/Poses|Poses]]"
revisado: false
slug: <kebab-case do nome>
nome: <Nome em pt-BR>
sanscrito: <Sânscrito, omita a linha se não houver>
nome_ingles: <Inglês>
apelidos: []
musculos: [...]
regiao: [...]
tipo: [...]
posicao: em-pe | sentado | ajoelhado | deitado | apoio-nas-maos | na-cadeira
beneficios:
  - ...
contraindicacoes:
  - ...
imagem: <arquivo.png>
descricao_imagem: <o que a ilustração mostra, para leitor de tela, 1 frase>
relacionadas:
  - "[[Nome de outra nota de pose]]"
---

# <Nome> (<Sânscrito>)

![[Maluvya/Ilustracoes/<arquivo.png>]]

## Execução
1. ...

## Cuidados
...

## Variações
- ...

## Usada em
- (nenhum post ainda)
```

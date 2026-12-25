/**
 * Vault (Maluvya/Poses) -> content/generated.
 *
 *   npm run sync                 valida e gera poses.json, images.ts e os WebP, e atualiza
 *                                a pasta "Poses a revisar" do vault (poses-a-revisar.ts)
 *   npm run sync -- --verificar  só valida e mostra o relatório (não escreve nada)
 *   npm run sync -- --previa DIR gera os adesivos de TODAS as notas com ilustração (rascunhos
 *                                inclusive) em DIR, para revisão. Não toca em content/.
 *
 * Regra de ouro: só entra no app pose com `revisado: true` que passa no schema estrito.
 * Rascunhos são listados com o que falta, nunca publicados. Qualquer erro numa pose
 * revisada aborta o build sem tocar em content/generated.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { Catalogo, normalizar, PoseCorpo, PoseFrontmatter, type Pose } from '@maluvya/content';
import {
  GENERATED,
  GENERATED_IMAGES,
  IMAGES_TS,
  MANIFEST,
  POSES_JSON,
  TAMANHOS,
  TRADUCOES_JSON,
  VAULT_ILUSTRACOES,
  VERSAO_ADESIVO,
  VAULT_POSES,
} from './config.ts';
import { gerarAdesivo, sha256Arquivo } from './imagens.ts';
import { atualizarPosesARevisar, relatorio } from './poses-a-revisar.ts';
import { lerTraducoes } from './traducoes.ts';
import { basenameWikilink, lerNotasPoses, textoSemWikilinks, type NotaPose } from './vault.ts';

const verificar = process.argv.includes('--verificar');
const iPrevia = process.argv.indexOf('--previa');
const dirPrevia = iPrevia >= 0 ? process.argv[iPrevia + 1] : undefined;
if (iPrevia >= 0 && !dirPrevia) {
  console.error('Uso: npm run sync -- --previa <pasta>');
  process.exit(2);
}

async function gerarPrevia(notas: NotaPose[], dir: string) {
  await mkdir(dir, { recursive: true });
  for (const n of notas) {
    const imagem = typeof n.frontmatter.imagem === 'string' ? n.frontmatter.imagem : n.imagensEmbutidas[0];
    const origem = imagem && path.join(VAULT_ILUSTRACOES, imagem);
    if (!origem || !existsSync(origem)) continue;
    const base = typeof n.frontmatter.slug === 'string' ? n.frontmatter.slug : path.basename(imagem, '.png');
    for (const [variante, { lado, borda }] of Object.entries(TAMANHOS)) {
      const destino = path.join(dir, `${base}-${variante}.webp`);
      const buf = await gerarAdesivo(origem, lado, borda);
      await writeFile(destino, buf);
      console.log(`  prévia: ${destino}  (${(buf.length / 1024).toFixed(0)} KB)`);
    }
  }
}

interface Revisada {
  nota: NotaPose;
  fm: PoseFrontmatter;
  corpo: PoseCorpo;
}

function camposFaltando(fm: Record<string, unknown>): string[] {
  const r = PoseFrontmatter.safeParse({ ...fm, revisado: true });
  if (r.success) return [];
  return [...new Set(r.error.issues.map((i) => String(i.path[0] ?? '?')))];
}

const rel = (p: string) => path.relative(VAULT_POSES, p);

async function main() {
  if (!existsSync(VAULT_POSES)) {
    console.error(`Vault não encontrado em ${VAULT_POSES}. Defina MALUVYA_VAULT.`);
    process.exit(2);
  }

  const notas = await lerNotasPoses();
  const erros: string[] = [];
  const avisos: string[] = [];
  const rascunhos: { nota: string; faltam: string[] }[] = [];
  const revisadas: Revisada[] = [];

  for (const nota of notas) {
    if (nota.erroYaml) {
      erros.push(`${rel(nota.arquivo)}: YAML inválido: ${nota.erroYaml}`);
      continue;
    }
    if (nota.frontmatter.revisado !== true) {
      const faltam = camposFaltando(nota.frontmatter);
      const corpo = PoseCorpo.safeParse(nota.corpo);
      if (!corpo.success) faltam.push('## Execução');
      rascunhos.push({ nota: nota.nomeNota, faltam });
      continue;
    }

    const fm = PoseFrontmatter.safeParse(nota.frontmatter);
    const corpo = PoseCorpo.safeParse(nota.corpo);
    if (!fm.success) erros.push(`${rel(nota.arquivo)}:\n${z.prettifyError(fm.error)}`);
    if (!corpo.success) erros.push(`${rel(nota.arquivo)}:\n${z.prettifyError(corpo.error)}`);
    if (fm.success && !existsSync(path.join(VAULT_ILUSTRACOES, fm.data.imagem))) {
      erros.push(`${rel(nota.arquivo)}: imagem não encontrada em Ilustracoes/: ${fm.data.imagem}`);
    }
    if (fm.success && corpo.success) revisadas.push({ nota, fm: fm.data, corpo: corpo.data });
  }

  // Unicidade
  for (const campo of ['slug', 'imagem'] as const) {
    const vistos = new Map<string, string>();
    for (const r of revisadas) {
      const v = r.fm[campo];
      const outro = vistos.get(v);
      if (outro) erros.push(`${campo} repetido "${v}": ${outro} e ${r.nota.nomeNota}`);
      vistos.set(v, r.nota.nomeNota);
    }
  }

  // Resolução de wikilinks (só para poses publicadas)
  const slugPorNota = new Map(revisadas.map((r) => [normalizar(r.nota.nomeNota), r.fm.slug]));
  const resolver = (alvo: string | undefined) => (alvo ? slugPorNota.get(normalizar(basenameWikilink(alvo))) : undefined);

  const poses: Pose[] = revisadas.map(({ nota, fm, corpo }) => {
    const relacionadas: string[] = [];
    for (const link of fm.relacionadas) {
      const alvo = link.slice(2, -2).split('|')[0] ?? '';
      const slug = resolver(alvo);
      if (!slug) avisos.push(`${nota.nomeNota}: relacionada ignorada (não publicada ou inexistente): ${link}`);
      else if (slug !== fm.slug && !relacionadas.includes(slug)) relacionadas.push(slug);
    }
    const variacoes = corpo.variacoes.map((v) => {
      const slug = resolver(v.alvo);
      if (v.alvo && !slug) avisos.push(`${nota.nomeNota}: variação sem link no app (pose não publicada): ${v.alvo}`);
      return { texto: textoSemWikilinks(v.texto), ...(slug && slug !== fm.slug ? { slug } : {}) };
    });
    return {
      slug: fm.slug,
      nome: fm.nome,
      ...(fm.sanscrito ? { sanscrito: fm.sanscrito } : {}),
      musculos: fm.musculos,
      regiao: fm.regiao,
      tipo: fm.tipo,
      posicao: fm.posicao,
      beneficios: fm.beneficios.map(textoSemWikilinks),
      contraindicacoes: fm.contraindicacoes.map(textoSemWikilinks),
      ...(corpo.cuidados ? { cuidados: textoSemWikilinks(corpo.cuidados) } : {}),
      passos: corpo.passos.map(textoSemWikilinks),
      variacoes,
      relacionadas,
      descricaoImagem: fm.descricao_imagem ?? `Ilustração do personagem Maluvya na postura ${fm.nome}.`,
      termosBusca: normalizar([fm.nome, fm.sanscrito, fm.nome_ingles, ...(fm.apelidos ?? [])].filter(Boolean).join(' ')),
    };
  });
  poses.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const catalogo = Catalogo.safeParse({ versao: 1, poses });
  if (!catalogo.success) erros.push(`Catálogo inválido:\n${z.prettifyError(catalogo.error)}`);

  const { traducoes, avisos: avisosDaTraducao } = await lerTraducoes(poses);
  avisos.push(...avisosDaTraducao);

  // Relatório
  console.log(`\nNotas lidas: ${notas.length}  |  revisadas válidas: ${revisadas.length}  |  rascunhos: ${rascunhos.length}`);
  if (rascunhos.length) {
    console.log('\nRascunhos (não publicados):');
    for (const r of rascunhos)
      console.log(
        `  - ${r.nota}${r.faltam.length ? `  (faltam: ${r.faltam.join(', ')})` : '  (completo: marque revisado: true para publicar)'}`,
      );
  }
  if (avisos.length) {
    console.log('\nAvisos:');
    for (const a of avisos) console.log(`  - ${a}`);
  }
  if (erros.length) {
    console.error('\nErros (nada foi gerado):');
    for (const e of erros) console.error(`  ✖ ${e.replace(/\n/g, '\n    ')}`);
    process.exit(1);
  }
  if (dirPrevia) {
    console.log('\nPrévia dos adesivos (fora do app):');
    await gerarPrevia(notas, path.resolve(dirPrevia));
    return;
  }
  if (verificar) {
    console.log('\n--verificar: nada foi escrito.');
    return;
  }

  // Imagens. Nome `<slug>-<variante>.<sha8>.webp`, onde sha8 cobre tudo o que define o
  // conteúdo: o PNG de origem, o tamanho e a borda da variante e a VERSAO_ADESIVO. O conteúdo
  // nunca muda sob o mesmo nome, então o arquivo aceita cache imutável num CDN, e um arquivo
  // que já existe com esse nome está atualizado por definição (é o cache do sync).
  await mkdir(GENERATED_IMAGES, { recursive: true });
  const manifest: Record<string, string> = {};
  const esperados = new Set<string>(['manifest.json']);
  let geradas = 0;
  type Variante = keyof typeof TAMANHOS;
  const arquivos: Record<string, Record<Variante, string>> = {};
  for (const { fm } of revisadas) {
    const origem = path.join(VAULT_ILUSTRACOES, fm.imagem);
    const hash = await sha256Arquivo(origem);
    manifest[fm.slug] = hash;
    const nomes = {} as Record<Variante, string>;
    for (const variante of Object.keys(TAMANHOS) as Variante[]) {
      const { lado, borda } = TAMANHOS[variante];
      const impressao = createHash('sha256').update(`${hash}|${lado}|${borda}|v${VERSAO_ADESIVO}`).digest('hex').slice(0, 8);
      const nome = `${fm.slug}-${variante}.${impressao}.webp`;
      nomes[variante] = nome;
      esperados.add(nome);
      const destino = path.join(GENERATED_IMAGES, nome);
      if (existsSync(destino)) continue;
      await writeFile(destino, await gerarAdesivo(origem, lado, borda));
      geradas++;
    }
    arquivos[fm.slug] = nomes;
  }
  for (const arquivo of await readdir(GENERATED_IMAGES)) {
    if (!esperados.has(arquivo)) await rm(path.join(GENERATED_IMAGES, arquivo));
  }
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);

  await mkdir(GENERATED, { recursive: true });
  await writeFile(POSES_JSON, `${JSON.stringify({ versao: 1, poses }, null, 2)}\n`);
  await writeFile(TRADUCOES_JSON, `${JSON.stringify(traducoes, null, 2)}\n`);
  const linhas = poses.map((p) => {
    const a = arquivos[p.slug]!;
    return [
      `  '${p.slug}': {`,
      `    card: require('./images/${a.card}'),`,
      `    full: require('./images/${a.full}'),`,
      `    arquivo: { card: '${a.card}', full: '${a.full}' },`,
      '  },',
    ].join('\n');
  });
  await writeFile(
    IMAGES_TS,
    [
      '// GERADO por scripts/src/sync-poses.ts. Não edite à mão: rode `npm run sync`.',
      "import type { ImageRequireSource } from 'react-native';",
      '',
      'export interface ImagensPose {',
      '  /** Cópia dentro do bundle (offline). */',
      '  card: ImageRequireSource;',
      '  full: ImageRequireSource;',
      '  /** Nome do arquivo com hash, para montar a URL quando as imagens vierem de um servidor. */',
      '  arquivo: { card: string; full: string };',
      '}',
      '',
      '/* eslint-disable @typescript-eslint/no-require-imports */',
      'export const imagens: Record<string, ImagensPose> = {',
      ...linhas,
      '};',
      '',
    ].join('\n'),
  );

  console.log(
    `\nPublicadas no app: ${poses.length}  |  WebP gerados agora: ${geradas}  |  saída: ${path.relative(process.cwd(), GENERATED) || GENERATED}`,
  );

  // Depois de publicar: a pasta "Poses a revisar" fica só com o que falta revisar.
  console.log(relatorio(await atualizarPosesARevisar()));
}

await main();

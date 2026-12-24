/**
 * Compara Ilustracoes/, Poses/ e o que está publicado no app. Só lê, nunca escreve.
 *
 *   npm run auditar            relatório legível
 *   npm run auditar -- --json  JSON (usado pelo comando /sincronizar-poses)
 */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { normalizar, PoseFrontmatter } from '@maluvya/content';
import { POSES_JSON, VAULT_ILUSTRACOES } from './config.ts';
import { dhash, distanciaHamming } from './imagens.ts';
import { lerIndiceIlustracoes, lerNotasPoses, listarIlustracoes, sanscritoComparavel, type EntradaIndiceIlustracao } from './vault.ts';

/** Distância de dHash (0-64) abaixo da qual duas ilustrações são "parecidas". */
const LIMIAR_DHASH = 10;

interface PoseAuditada {
  nota: string;
  slug?: string;
  nome: string;
  sanscrito?: string;
  imagem?: string;
  origemImagem?: 'frontmatter' | 'embed';
  imagemExiste: boolean;
  revisado: boolean;
  noApp: boolean;
  camposFaltando: string[];
}

interface Duplicata {
  motivo: 'nome' | 'sanscrito' | 'imagem';
  itens: string[];
  detalhe?: string;
}

async function main() {
  const json = process.argv.includes('--json');
  const [notas, pngs, indice] = await Promise.all([lerNotasPoses(), listarIlustracoes(), lerIndiceIlustracoes()]);
  const publicadas = new Set<string>(
    existsSync(POSES_JSON)
      ? (JSON.parse(await readFile(POSES_JSON, 'utf8')) as { poses: { slug: string }[] }).poses.map((p) => p.slug)
      : [],
  );

  const poses: PoseAuditada[] = notas.map((n) => {
    const fm = n.frontmatter;
    const imagemFm = typeof fm.imagem === 'string' ? fm.imagem : undefined;
    const imagem = imagemFm ?? n.imagensEmbutidas[0];
    const r = PoseFrontmatter.safeParse({ ...fm, revisado: true });
    const slug = typeof fm.slug === 'string' ? fm.slug : undefined;
    return {
      nota: n.nomeNota,
      slug,
      nome: typeof fm.nome === 'string' ? fm.nome : n.nomeNota,
      sanscrito: typeof fm.sanscrito === 'string' ? fm.sanscrito : undefined,
      imagem,
      origemImagem: imagemFm ? 'frontmatter' : imagem ? 'embed' : undefined,
      imagemExiste: !!imagem && existsSync(path.join(VAULT_ILUSTRACOES, imagem)),
      revisado: fm.revisado === true,
      noApp: !!slug && publicadas.has(slug),
      camposFaltando: r.success ? [] : [...new Set(r.error.issues.map((i) => String(i.path[0] ?? '?')))],
    };
  });

  const usadas = new Set(poses.flatMap((p) => (p.imagem ? [p.imagem] : [])));
  const porArquivo = new Map(indice.map((e) => [e.arquivo, e]));
  const ilustracoesSemCard: (EntradaIndiceIlustracao | { arquivo: string; foraDoIndice: true })[] = pngs
    .filter((f) => !usadas.has(f))
    .map((f) => porArquivo.get(f) ?? { arquivo: f, foraDoIndice: true as const });
  const cardsSemIlustracao = poses.filter((p) => !p.imagemExiste).map((p) => ({ nota: p.nota, imagem: p.imagem ?? null }));
  const indiceSemArquivo = indice.filter((e) => !pngs.includes(e.arquivo)).map((e) => e.arquivo);
  const pngsForaDoIndice = pngs.filter((f) => !porArquivo.has(f));

  // Candidatos: notas + ilustrações sem card (pelo índice), para pegar duplicata antes de criar nota.
  const candidatos = [
    ...poses.map((p) => ({ id: `nota: ${p.nota}`, nome: p.nome, sanscrito: p.sanscrito })),
    ...ilustracoesSemCard.map((i) => ({
      id: `ilustração: ${i.arquivo}`,
      nome: 'nome' in i ? i.nome : '',
      sanscrito: 'sanscrito' in i ? i.sanscrito : undefined,
    })),
  ];
  const duplicatas: Duplicata[] = [];
  for (const [motivo, chave] of [
    ['nome', (c: (typeof candidatos)[number]) => (c.nome ? normalizar(c.nome) : undefined)],
    ['sanscrito', (c: (typeof candidatos)[number]) => sanscritoComparavel(c.sanscrito)],
  ] as const) {
    const grupos = new Map<string, string[]>();
    for (const c of candidatos) {
      const k = chave(c);
      if (k) grupos.set(k, [...(grupos.get(k) ?? []), c.id]);
    }
    for (const [k, itens] of grupos) if (itens.length > 1) duplicatas.push({ motivo, itens, detalhe: k });
  }
  const hashes = await Promise.all(pngs.map(async (f) => [f, await dhash(path.join(VAULT_ILUSTRACOES, f))] as const));
  for (let i = 0; i < hashes.length; i++) {
    for (let j = i + 1; j < hashes.length; j++) {
      const [fa, ha] = hashes[i]!;
      const [fb, hb] = hashes[j]!;
      const d = distanciaHamming(ha, hb);
      if (d <= LIMIAR_DHASH) duplicatas.push({ motivo: 'imagem', itens: [fa, fb], detalhe: `dHash ${d}/64` });
    }
  }

  const relatorio = {
    ilustracoes: pngs.length,
    notas: poses.length,
    publicadasNoApp: [...publicadas],
    ilustracoesSemCard,
    cardsSemIlustracao,
    duplicatas,
    indiceSemArquivo,
    pngsForaDoIndice,
    poses,
  };

  if (json) {
    console.log(JSON.stringify(relatorio, null, 2));
    return;
  }

  const lista = (titulo: string, itens: string[]) => {
    console.log(`\n${titulo} (${itens.length})`);
    for (const i of itens) console.log(`  - ${i}`);
  };
  console.log(`Ilustrações: ${pngs.length}  |  notas de pose: ${poses.length}  |  publicadas no app: ${publicadas.size}`);
  lista(
    'Ilustrações sem card',
    ilustracoesSemCard.map((i) => ('nome' in i ? `${i.arquivo}  (${i.nome})` : `${i.arquivo}  (fora do índice)`)),
  );
  lista(
    'Cards sem ilustração',
    cardsSemIlustracao.map((c) => `${c.nota}  (${c.imagem ?? 'sem imagem'})`),
  );
  lista(
    'Possíveis duplicatas',
    duplicatas.map((d) => `[${d.motivo}] ${d.itens.join('  <->  ')}${d.detalhe ? `  (${d.detalhe})` : ''}`),
  );
  lista('No índice mas sem arquivo', indiceSemArquivo);
  lista('PNG fora do índice', pngsForaDoIndice);
  lista(
    'Notas com campos faltando para o app',
    poses.filter((p) => p.camposFaltando.length).map((p) => `${p.nota}: ${p.camposFaltando.join(', ')}`),
  );
}

await main();

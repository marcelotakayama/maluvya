/**
 * Mantém a pasta `Maluvya/Poses a revisar/` do vault em dia.
 *
 *   npm run revisar   cria um atalho para cada pose com ilustração e `revisado` diferente de true
 *                     e apaga os atalhos das poses já revisadas (ou que sumiram).
 *
 * A nota de verdade continua só em `Maluvya/Poses/` (é a que o sync lê e a que se edita).
 * O atalho embute a nota inteira, com a ilustração, para revisar sem procurar. O `npm run sync`
 * chama isto no fim, depois de publicar: a pasta fica só com o que falta revisar.
 *
 * Só apaga arquivos que este script criou (frontmatter com `pose_a_revisar`).
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { VAULT_ILUSTRACOES, VAULT_REVISAR } from './config.ts';
import { lerNotasPoses, separarFrontmatter, type NotaPose } from './vault.ts';

const NOME_PASTA = path.basename(VAULT_REVISAR);
const INDICE = path.join(VAULT_REVISAR, `${NOME_PASTA}.md`);
const LINK_INDICE = `[[Maluvya/${NOME_PASTA}/${NOME_PASTA}|${NOME_PASTA}]]`;

const hoje = () => new Date().toLocaleDateString('sv-SE');
const arquivoAtalho = (nomeNota: string) => path.join(VAULT_REVISAR, `Revisar - ${nomeNota}.md`);

function imagemDa(n: NotaPose): string | undefined {
  return typeof n.frontmatter.imagem === 'string' ? n.frontmatter.imagem : n.imagensEmbutidas[0];
}

/** Pose que precisa de revisão: tem ilustração oficial no vault e ainda não está revisada. */
export function precisaRevisar(n: NotaPose, existeIlustracao: (png: string) => boolean): boolean {
  const img = imagemDa(n);
  return n.frontmatter.revisado !== true && !!img && existeIlustracao(img);
}

export function textoAtalho(nomeNota: string, data: string): string {
  const link = `[[Maluvya/Poses/${nomeNota}|${nomeNota}]]`;
  return [
    '---',
    'tags:',
    '  - maluvya',
    '  - revisar',
    `data: ${data}`,
    `pasta: "${LINK_INDICE}"`,
    `pose_a_revisar: "${nomeNota.replace(/"/g, '\\"')}"`,
    '---',
    '',
    `# Revisar: ${nomeNota}`,
    '',
    `Edite a nota ${link} (não este atalho) e troque \`revisado: false\` por \`revisado: true\`. Este atalho some no próximo \`npm run sync\`.`,
    '',
    `![[Maluvya/Poses/${nomeNota}]]`,
    '',
  ].join('\n');
}

function textoIndice(data: string): string {
  return [
    '---',
    'tags:',
    '  - maluvya',
    '  - índice',
    `data: ${data}`,
    '---',
    '',
    `# ${NOME_PASTA}`,
    '',
    'Um atalho para cada pose com ilustração que ainda não foi revisada para o app. A nota de verdade fica em [[Maluvya/Poses/Poses|Poses]]: edite lá e troque `revisado: false` por `revisado: true`. Os atalhos são criados e apagados sozinhos por `npm run revisar`, que o `npm run sync` também roda; não edite nada aqui. Volta para [[Maluvya/Maluvya|Maluvya]].',
    '',
  ].join('\n');
}

/** Nome da pose de um atalho criado por este script, ou undefined se o arquivo não for um. */
async function poseDoAtalho(arquivo: string): Promise<string | undefined> {
  const { yaml } = separarFrontmatter(await readFile(arquivo, 'utf8'));
  if (!yaml) return undefined;
  try {
    const fm: unknown = parseYaml(yaml);
    const v = fm && typeof fm === 'object' ? (fm as Record<string, unknown>).pose_a_revisar : undefined;
    return typeof v === 'string' ? v : undefined;
  } catch {
    return undefined;
  }
}

export async function atualizarPosesARevisar(): Promise<{ criados: string[]; removidos: string[]; pendentes: string[] }> {
  const notas = await lerNotasPoses();
  const existe = (png: string) => existsSync(path.join(VAULT_ILUSTRACOES, png));
  const pendentes = notas.filter((n) => precisaRevisar(n, existe)).map((n) => n.nomeNota);
  const querem = new Set(pendentes);

  await mkdir(VAULT_REVISAR, { recursive: true });
  if (!existsSync(INDICE)) await writeFile(INDICE, textoIndice(hoje()));

  const removidos: string[] = [];
  const temAtalho = new Set<string>();
  for (const e of await readdir(VAULT_REVISAR, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    const arquivo = path.join(VAULT_REVISAR, e.name);
    const pose = await poseDoAtalho(arquivo);
    if (pose === undefined) continue;
    if (querem.has(pose) && arquivo === arquivoAtalho(pose)) {
      temAtalho.add(pose);
    } else {
      await rm(arquivo);
      removidos.push(pose);
    }
  }

  const criados: string[] = [];
  for (const pose of pendentes) {
    if (temAtalho.has(pose)) continue;
    const arquivo = arquivoAtalho(pose);
    if (existsSync(arquivo)) continue; // arquivo de mesmo nome que não é nosso: não sobrescreve
    await writeFile(arquivo, textoAtalho(pose, hoje()));
    criados.push(pose);
  }
  return { criados, removidos, pendentes };
}

export function relatorio(r: { criados: string[]; removidos: string[]; pendentes: string[] }): string {
  const l = [`\n${NOME_PASTA}: ${r.pendentes.length} pose(s) esperando revisão.`];
  if (r.criados.length) l.push(`  atalhos criados: ${r.criados.join(', ')}`);
  if (r.removidos.length) l.push(`  atalhos removidos (revisadas): ${r.removidos.join(', ')}`);
  return l.join('\n');
}

if (path.resolve(process.argv[1] ?? '') === import.meta.filename) {
  console.log(relatorio(await atualizarPosesARevisar()));
}

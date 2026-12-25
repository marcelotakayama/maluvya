/**
 * Traduções das poses: `Maluvya/Poses traduzidas/<idioma>/<Nome> (<idioma>).md`, uma nota por pose e idioma,
 * com as mesmas seções da nota em português. Ligam-se à pose pelo `slug`.
 *
 * `origem` guarda a impressão do texto em português que foi traduzido. Se o português mudar, o sync
 * avisa que a tradução ficou velha. Tradução que falta ou que não bate com a pose não entra no app:
 * nela, o app mostra o português.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { IDIOMAS_TRADUZIDOS, normalizar, TraducaoFrontmatter, type Pose, type TraducaoPose } from '@maluvya/content';
import { VAULT_TRADUCOES } from './config.ts';
import { lerNota } from './vault.ts';

/** Muda quando muda qualquer texto em português que tem tradução. */
export const impressaoDaPose = (p: Pose) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        p.nome,
        p.beneficios,
        p.contraindicacoes,
        p.cuidados ?? '',
        p.passos,
        p.variacoes.map((v) => v.texto),
        p.descricaoImagem,
      ]),
    )
    .digest('hex')
    .slice(0, 8);

export type Traducoes = Record<(typeof IDIOMAS_TRADUZIDOS)[number], Record<string, TraducaoPose>>;

export async function lerTraducoes(poses: Pose[]) {
  const traducoes: Traducoes = { en: {}, es: {} };
  const avisos: string[] = [];
  for (const idioma of IDIOMAS_TRADUZIDOS) {
    const pasta = path.join(VAULT_TRADUCOES, idioma);
    const arquivos = existsSync(pasta) ? (await readdir(pasta)).filter((a) => a.endsWith('.md')).sort() : [];
    const porSlug = new Map(poses.map((p) => [p.slug, p]));
    for (const arquivo of arquivos) {
      const nota = await lerNota(path.join(pasta, arquivo));
      const quem = `${idioma}/${nota.nomeNota}`;
      const fm = TraducaoFrontmatter.safeParse(nota.frontmatter);
      if (nota.erroYaml || !fm.success) {
        avisos.push(`${quem}: tradução ignorada: ${nota.erroYaml ?? z.prettifyError(fm.error!)}`);
        continue;
      }
      const pose = porSlug.get(fm.data.slug);
      // Rascunho não vaza nem pela tradução.
      if (!pose) {
        avisos.push(`${quem}: tradução ignorada: a pose não está publicada`);
        continue;
      }
      const { passos, variacoes, cuidados } = nota.corpo;
      const conta = (a: { length: number }, b: { length: number }) => a.length === b.length;
      if (
        !conta(fm.data.beneficios, pose.beneficios) ||
        !conta(fm.data.contraindicacoes, pose.contraindicacoes) ||
        !conta(passos, pose.passos) ||
        !conta(variacoes, pose.variacoes) ||
        !cuidados !== !pose.cuidados
      ) {
        avisos.push(`${quem}: tradução ignorada: tem itens a mais ou a menos que o português`);
        continue;
      }
      if (fm.data.origem !== impressaoDaPose(pose)) avisos.push(`${quem}: o português mudou depois da tradução`);
      traducoes[idioma][pose.slug] = {
        nome: fm.data.nome,
        beneficios: fm.data.beneficios,
        contraindicacoes: fm.data.contraindicacoes,
        ...(cuidados ? { cuidados } : {}),
        passos,
        variacoes: variacoes.map((v) => v.texto),
        descricaoImagem: fm.data.descricao_imagem,
        termosBusca: normalizar([fm.data.nome, ...fm.data.apelidos].join(' ')),
      };
    }
    const faltam = poses.filter((p) => !traducoes[idioma][p.slug]).map((p) => p.nome);
    if (faltam.length) avisos.push(`${idioma}: sem tradução (${faltam.length}): ${faltam.join(', ')}`);
  }
  return { traducoes, avisos };
}

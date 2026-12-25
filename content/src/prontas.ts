import { emTodos } from './filtros.ts';
import { normalizar } from './normalizar.ts';
import type { Pose } from './schema.ts';
import { REGIAO_KEYS, REGIOES, type Regiao } from './vocabulario.ts';

/** O que a busca de sequências prontas precisa saber de cada uma. */
export type Pesquisavel = { nome: string; descricao: string; autor: string | null; itens: readonly { pose: string }[] };
type PoseDe = (slug: string) => Pose | undefined;

/** Regiões em destaque: as trabalhadas por pelo menos um terço das posturas. Uma só não define a sequência. */
export function regioesEmDestaque(itens: readonly { pose: string }[], poseDe: PoseDe): Regiao[] {
  const poses = itens.flatMap((i) => poseDe(i.pose) ?? []);
  return REGIAO_KEYS.filter((r) => poses.length > 0 && poses.filter((p) => p.regiao.includes(r)).length * 3 >= poses.length);
}

/** Busca por palavras (nome, descrição, autor, posturas e regiões) e por região, mantendo a ordem. */
export function filtrarProntas<T extends Pesquisavel>(
  lista: readonly T[],
  { texto, regiao }: { texto: string; regiao: Regiao | null },
  poseDe: PoseDe,
): T[] {
  const palavras = normalizar(texto).split(' ').filter(Boolean);
  return lista.filter((s) => {
    const regioes = regioesEmDestaque(s.itens, poseDe);
    if (regiao && !regioes.includes(regiao)) return false;
    const alvo = normalizar(
      [
        s.nome,
        s.descricao,
        s.autor ?? 'Maluvya',
        ...s.itens.map((i) => poseDe(i.pose)?.nome ?? ''),
        ...regioes.flatMap((r) => emTodos(REGIOES[r])),
      ].join(' '),
    );
    return palavras.every((p) => alvo.includes(p));
  });
}

import { filtrar, filtrosVazios, type Filtros } from './filtros.ts';
import { duracaoPrevista, type ItemPratica } from './pratica.ts';
import { regioesEmDestaque } from './prontas.ts';
import type { Pose } from './schema.ts';

/**
 * Tela de início: o que a pessoa quer hoje, e as respostas das perguntas do primeiro acesso.
 * As chaves são as da API (backend/src/dominio/contas/regras.ts; um teste confere).
 */
export const OBJETIVOS = {
  costas: { rotulo: 'Costas', filtro: { regiao: ['coluna', 'lombar'] } },
  quadril: { rotulo: 'Quadril', filtro: { regiao: ['quadril'] } },
  pernas: { rotulo: 'Pernas', filtro: { regiao: ['posterior-de-coxa', 'frente-da-coxa', 'parte-interna-da-coxa', 'pernas-e-tornozelos'] } },
  'pescoco-e-ombros': { rotulo: 'Pescoço e ombros', filtro: { regiao: ['pescoco', 'ombros'] } },
  'depois-do-treino': { rotulo: 'Depois do treino', filtro: { tipo: ['alongamento'] } },
  'na-cadeira': { rotulo: 'Na cadeira', filtro: { posicao: ['na-cadeira'] } },
} as const satisfies Record<string, { rotulo: string; filtro: Partial<Filtros> }>;

export type Objetivo = keyof typeof OBJETIVOS;
export const OBJETIVO_KEYS = Object.keys(OBJETIVOS) as Objetivo[];

export const LUGARES = { casa: 'Em casa', trabalho: 'No trabalho', academia: 'Na academia' } as const;
export type Lugar = keyof typeof LUGARES;

/** Minutos por prática. */
export const TEMPOS_DE_PRATICA = [5, 10, 20] as const;

/** O que a pessoa respondeu. O que falta não muda nada. */
export type Respostas = { objetivos?: readonly Objetivo[]; lugar?: Lugar | null; tempo?: number | null };

const DO_LUGAR: Partial<Record<Lugar, Objetivo>> = { trabalho: 'na-cadeira', academia: 'depois-do-treino' };

/** Os que a pessoa escolheu vêm primeiro; depois, o do lugar onde ela pratica; depois, o resto. */
export function objetivosEmOrdem({ objetivos = [], lugar }: Respostas): Objetivo[] {
  const doLugar = lugar ? DO_LUGAR[lugar] : undefined;
  return [...new Set([...OBJETIVO_KEYS.filter((o) => objetivos.includes(o)), ...(doLugar ? [doLugar] : []), ...OBJETIVO_KEYS])];
}

/** Filtro completo do objetivo, para a lista de posturas. */
export const filtroDoObjetivo = (objetivo: Objetivo): Filtros =>
  ({ ...filtrosVazios(), ...structuredClone(OBJETIVOS[objetivo].filtro) }) as Filtros;

export const posturasDoObjetivo = (poses: readonly Pose[], objetivo: Objetivo): Pose[] => filtrar(poses, filtroDoObjetivo(objetivo));

type Pronta = { itens: readonly ItemPratica[]; descanso: number | null };

/**
 * As sequências prontas de um objetivo: a região está em destaque, ou pelo menos metade das posturas
 * é do tipo (ou da posição). As que cabem no tempo da pessoa vêm primeiro; sem isso, a ordem não muda.
 */
export function prontasDoObjetivo<T extends Pronta>(
  prontas: readonly T[],
  objetivo: Objetivo,
  poseDe: (slug: string) => Pose | undefined,
  minutos: number | null = null,
): T[] {
  const filtro = filtroDoObjetivo(objetivo);
  const servem = prontas.filter(({ itens }) => {
    if (filtro.regiao.length) return regioesEmDestaque(itens, poseDe).some((r) => filtro.regiao.includes(r));
    const poses = itens.flatMap((i) => poseDe(i.pose) ?? []);
    return poses.length > 0 && filtrar(poses, filtro).length * 2 >= poses.length;
  });
  if (minutos === null) return servem;
  const cabe = (s: T) => {
    const previsto = duracaoPrevista(s.itens, s.descanso);
    return previsto !== null && previsto <= minutos * 60;
  };
  return [...servem.filter(cabe), ...servem.filter((s) => !cabe(s))];
}

/** Uma postura por dia, a mesma o dia inteiro, entre as do que a pessoa procura. `dia`: AAAA-MM-DD. */
export function posturaDoDia(poses: readonly Pose[], dia: string, objetivos: readonly Objetivo[] = []): Pose | undefined {
  const escolhidas = poses.filter((p) => objetivos.some((o) => filtrar([p], filtroDoObjetivo(o)).length > 0));
  const base = escolhidas.length ? escolhidas : poses;
  return base[Math.floor(Date.parse(`${dia}T00:00:00Z`) / 86_400_000) % base.length];
}

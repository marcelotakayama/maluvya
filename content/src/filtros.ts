import { normalizar } from './normalizar.ts';
import type { Pose } from './schema.ts';
import {
  DIFICULDADES,
  MUSCULOS,
  POSICOES,
  REGIOES,
  TIPOS,
  type Dificuldade,
  type Musculo,
  type Posicao,
  type Regiao,
  type Tipo,
} from './vocabulario.ts';

/**
 * Filtros da lista. Dentro de uma faceta os valores somam (OU); entre facetas,
 * restringem (E). "Iniciante + Quadril + Coluna" = iniciantes que trabalham
 * quadril ou coluna.
 */
export interface Filtros {
  dificuldade: Dificuldade[];
  regiao: Regiao[];
  tipo: Tipo[];
  posicao: Posicao[];
  musculo: Musculo[];
}

export type Faceta = keyof Filtros;

export const FACETAS = ['dificuldade', 'regiao', 'tipo', 'posicao', 'musculo'] as const satisfies readonly Faceta[];

export const ROTULOS: { [F in Faceta]: Record<Filtros[F][number], string> } = {
  dificuldade: DIFICULDADES,
  regiao: REGIOES,
  tipo: TIPOS,
  posicao: POSICOES,
  musculo: MUSCULOS,
};

export const filtrosVazios = (): Filtros => ({
  dificuldade: [],
  regiao: [],
  tipo: [],
  posicao: [],
  musculo: [],
});

export const totalDeFiltros = (f: Filtros): number => FACETAS.reduce((n, k) => n + f[k].length, 0);

/** Valores que a pose tem numa faceta (posição e dificuldade são únicos na pose). */
export function valoresDaPose<F extends Faceta>(pose: Pose, faceta: F): readonly string[] {
  switch (faceta) {
    case 'dificuldade':
      return [pose.dificuldade];
    case 'posicao':
      return [pose.posicao];
    case 'regiao':
      return pose.regiao;
    case 'tipo':
      return pose.tipo;
    case 'musculo':
      return pose.musculos;
    default:
      return [];
  }
}

function passaNaFaceta(pose: Pose, filtros: Filtros, faceta: Faceta): boolean {
  const pedidos: readonly string[] = filtros[faceta];
  if (pedidos.length === 0) return true;
  const tem = valoresDaPose(pose, faceta);
  return pedidos.some((v) => tem.includes(v));
}

/** Texto onde a busca livre procura: nomes, sânscrito, apelidos e os rótulos dos termos da pose. */
export function textoPesquisavel(pose: Pose): string {
  const rotulos = FACETAS.flatMap((f) =>
    valoresDaPose(pose, f).map((v) => (ROTULOS[f] as Record<string, string>)[v] ?? v),
  );
  return normalizar([pose.nome, pose.sanscrito ?? '', pose.termosBusca, ...rotulos].join(' '));
}

/** Cada palavra do texto livre precisa aparecer (prefixo de alguma palavra da pose). */
function passaNoTexto(pose: Pose, texto: string): boolean {
  const palavras = normalizar(texto).split(' ').filter(Boolean);
  if (palavras.length === 0) return true;
  const alvo = ` ${textoPesquisavel(pose)}`;
  return palavras.every((p) => alvo.includes(` ${p}`));
}

export function filtrar(poses: readonly Pose[], filtros: Filtros, texto = ''): Pose[] {
  return poses.filter(
    (p) => FACETAS.every((f) => passaNaFaceta(p, filtros, f)) && passaNoTexto(p, texto),
  );
}

/**
 * Quantas poses cada valor de uma faceta devolveria, mantendo as outras facetas
 * e o texto como estão. Serve para mostrar a contagem ao lado de cada opção e
 * apagar as que levariam a zero resultados.
 */
export function contarOpcoes(
  poses: readonly Pose[],
  filtros: Filtros,
  faceta: Faceta,
  texto = '',
): Map<string, number> {
  const semEsta = { ...filtros, [faceta]: [] };
  const base = filtrar(poses, semEsta, texto);
  const contagem = new Map<string, number>();
  for (const p of base) {
    for (const v of valoresDaPose(p, faceta)) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  }
  return contagem;
}

export function alternar<F extends Faceta>(filtros: Filtros, faceta: F, valor: Filtros[F][number]): Filtros {
  const atual = filtros[faceta] as string[];
  const proximo = atual.includes(valor) ? atual.filter((v) => v !== valor) : [...atual, valor];
  return { ...filtros, [faceta]: proximo };
}

export function juntar(a: Filtros, b: Filtros): Filtros {
  const r = filtrosVazios();
  for (const f of FACETAS) {
    (r[f] as string[]) = [...new Set([...(a[f] as string[]), ...(b[f] as string[])])];
  }
  return r;
}

// ---------------------------------------------------------------------------
// Search params: ?dificuldade=iniciante&regiao=quadril,coluna&q=torcao

export type ParamsDeFiltro = Partial<Record<Faceta | 'q', string | string[] | undefined>>;

function lista(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return (Array.isArray(v) ? v : [v]).flatMap((s) => s.split(',')).map((s) => s.trim()).filter(Boolean);
}

/** Lê os params da URL. Valores desconhecidos (link antigo, digitação) são descartados. */
export function filtrosDosParams(params: ParamsDeFiltro): { filtros: Filtros; q: string } {
  const filtros = filtrosVazios();
  for (const f of FACETAS) {
    const validos = ROTULOS[f] as Record<string, string>;
    (filtros[f] as string[]) = [...new Set(lista(params[f]).filter((v) => v in validos))];
  }
  const q = lista(params.q).join(' ');
  return { filtros, q };
}

/** Params para `router.setParams`: facetas vazias viram `undefined`, o que as remove da URL. */
export function paramsDosFiltros(filtros: Filtros, q: string): Record<Faceta | 'q', string | undefined> {
  const r = {} as Record<Faceta | 'q', string | undefined>;
  for (const f of FACETAS) r[f] = filtros[f].length > 0 ? filtros[f].join(',') : undefined;
  r.q = q.trim() ? q : undefined;
  return r;
}

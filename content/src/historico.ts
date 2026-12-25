/**
 * Histórico de práticas: calendário e semanas seguidas. Tudo puro, com os dias como texto
 * (AAAA-MM-DD, no calendário da pessoa): fuso e horário de verão não mexem na conta.
 */
const DIA_MS = 86_400_000;
const numero = (dia: string): number => Date.parse(`${dia}T00:00:00Z`) / DIA_MS;
const texto = (n: number): string => new Date(n * DIA_MS).toISOString().slice(0, 10);

/** O dia de `data` no fuso do aparelho. */
export const diaDe = (data: Date): string =>
  [data.getFullYear(), String(data.getMonth() + 1).padStart(2, '0'), String(data.getDate()).padStart(2, '0')].join('-');

/** Número da semana, de segunda a domingo (1/1/1970 foi uma quinta). */
const semana = (dia: string): number => Math.floor((numero(dia) + 3) / 7);

/**
 * Semanas seguidas com pelo menos uma prática, até a de hoje. A semana de hoje ainda sem prática
 * não quebra a conta: ela só não soma.
 */
export function semanasSeguidas(dias: readonly string[], hoje: string): number {
  const com = new Set(dias.map(semana));
  let s = semana(hoje);
  if (!com.has(s)) s -= 1;
  let n = 0;
  while (com.has(s - n)) n += 1;
  return n;
}

export type DiaDoCalendario = { dia: string; praticou: boolean; hoje: boolean };

/** Os 7 dias da semana de `hoje`, de segunda a domingo. */
export function semanaDe(dias: readonly string[], hoje: string): DiaDoCalendario[] {
  const segunda = semana(hoje) * 7 - 3;
  return Array.from({ length: 7 }, (_, i) => texto(segunda + i)).map((dia) => ({ dia, praticou: dias.includes(dia), hoje: dia === hoje }));
}

export type Mes = { ano: number; mes: number };

export const mesDe = (dia: string): Mes => ({ ano: Number(dia.slice(0, 4)), mes: Number(dia.slice(5, 7)) });

export const outroMes = ({ ano, mes }: Mes, passo: number): Mes => {
  const n = ano * 12 + mes - 1 + passo;
  return { ano: Math.floor(n / 12), mes: (n % 12) + 1 };
};

/** As semanas de um mês, de segunda a domingo; null = dia de outro mês. */
export function calendarioDoMes({ ano, mes }: Mes, dias: readonly string[], hoje: string): (DiaDoCalendario | null)[][] {
  const com = new Set(dias);
  const primeiro = Date.UTC(ano, mes - 1, 1) / DIA_MS;
  const quantos = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const antes = (primeiro + 3) % 7;
  const casas = [
    ...Array.from({ length: antes }, () => null),
    ...Array.from({ length: quantos }, (_, i) => {
      const dia = texto(primeiro + i);
      return { dia, praticou: com.has(dia), hoje: dia === hoje };
    }),
  ];
  while (casas.length % 7) casas.push(null);
  return Array.from({ length: casas.length / 7 }, (_, s) => casas.slice(s * 7, s * 7 + 7));
}

/** Passar as posturas sem parar em nenhuma não é praticar: menos de 10 s nelas não entra no histórico. */
export const contaComoPratica = (posturasMs: number): boolean => posturasMs >= 10_000;

type ComDias<P> = { dias: string[]; recentes: P[] };

/** O histórico com as práticas que ainda não chegaram à API, sem repetir nenhuma. */
export function juntarPraticas<P extends { id: string; dia: string }>(historico: ComDias<P>, novas: readonly P[]): ComDias<P> {
  const faltam = novas.filter((n) => !historico.recentes.some((r) => r.id === n.id));
  if (!faltam.length) return historico;
  return {
    dias: [...new Set([...historico.dias, ...faltam.map((p) => p.dia)])].sort().reverse(),
    recentes: [...[...faltam].reverse(), ...historico.recentes].sort((a, b) => b.dia.localeCompare(a.dia)),
  };
}

/** Tira uma prática. O dia só sai do calendário se não sobrar outra nele. */
export function tirarPratica<P extends { id: string; dia: string }>(historico: ComDias<P>, id: string): ComDias<P> {
  const tirada = historico.recentes.find((p) => p.id === id);
  if (!tirada) return historico;
  const recentes = historico.recentes.filter((p) => p.id !== id);
  const sobrou = recentes.some((p) => p.dia === tirada.dia);
  return { dias: sobrou ? historico.dias : historico.dias.filter((d) => d !== tirada.dia), recentes };
}

import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasPraticas, MAX_POR_DIA, RECENTES, type Pratica, type ResumoAvaliacoes } from '../../dominio/praticas/regras.ts';
import { exigirPapel, type DepsPapeis } from '../papeis/index.ts';
import type { DepsPraticas } from './portas.ts';

export type * from './portas.ts';
export type { Ajudou, Pratica, ResumoAvaliacoes } from '../../dominio/praticas/regras.ts';

export type Historico = { dias: string[]; recentes: Pratica[] };

export async function lerHistorico(deps: DepsPraticas, usuarioId: string): Promise<ResultadoRegra<Historico>> {
  const [dias, recentes] = await Promise.all([deps.praticas.dias(usuarioId), deps.praticas.recentes(usuarioId, RECENTES)]);
  return ok({ dias, recentes });
}

/**
 * Guarda uma prática, a não ser que a pessoa tenha desligado o histórico. Desligado não é erro: o aparelho pode estar
 * mandando agora o que fez sem internet. Devolve se guardou.
 */
export async function registrarPratica(
  deps: DepsPraticas,
  usuarioId: string,
  entrada: unknown,
  agora = new Date(),
): Promise<ResultadoRegra<boolean>> {
  const v = validar(esquemasPraticas.registrar(agora), entrada);
  if (!v.ok) return v;
  return deps.praticas.emFila(usuarioId, async (repo) => {
    if (!(await repo.ligado(usuarioId)) || (await repo.noDia(usuarioId, v.valor.dia)) >= MAX_POR_DIA) return ok(false);
    await repo.guardar(usuarioId, v.valor);
    return ok(true);
  });
}

/** "Esta prática ajudou?": uma resposta por prática, que a pessoa pode trocar. */
export async function avaliarPratica(deps: DepsPraticas, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemasPraticas.avaliar, entrada);
  if (!v.ok) return v;
  const achou = await deps.praticas.avaliar(usuarioId, v.valor.id, v.valor.ajudou);
  return achou ? ok(null) : falha({ codigo: 'inexistente' });
}

/** O que as pessoas responderam, somado, sem dizer quem. Só admin. */
export async function resumoAvaliacoes(deps: DepsPraticas & DepsPapeis, atorId: string): Promise<ResultadoRegra<ResumoAvaliacoes>> {
  const g = await exigirPapel(deps, atorId, 'admin');
  return g.ok ? ok(await deps.praticas.resumoAvaliacoes()) : g;
}

export async function excluirPratica(deps: DepsPraticas, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemasPraticas.excluir, entrada);
  if (!v.ok) return v;
  await deps.praticas.excluir(usuarioId, v.valor.id);
  return ok(null);
}

/** Apaga o histórico inteiro, ligado ou não. Na fila, para não sobrar uma prática que chegava. */
export async function limparHistorico(deps: DepsPraticas, usuarioId: string): Promise<ResultadoRegra<null>> {
  await deps.praticas.emFila(usuarioId, (repo) => repo.limpar(usuarioId));
  return ok(null);
}

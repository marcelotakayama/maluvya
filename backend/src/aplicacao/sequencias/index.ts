import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasSequencias, MAX_SEQUENCIAS } from '../../dominio/sequencias/regras.ts';
import type { DepsSequencias, Sequencia } from './portas.ts';

export type * from './portas.ts';
export type { DadosSequencia, ItemSequencia } from '../../dominio/sequencias/regras.ts';

export const listarSequencias = (deps: DepsSequencias, usuarioId: string): Promise<Sequencia[]> => deps.sequencias.listar(usuarioId);

/**
 * Cria ou altera, conforme o id (criado pelo app) já existir. Repetir o mesmo pedido dá no
 * mesmo; salvar uma sequência apagada em outro aparelho a traz de volta, sem perder a edição.
 */
export async function salvarSequencia(deps: DepsSequencias, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Sequencia>> {
  const v = validar(esquemasSequencias.salvar, entrada);
  if (!v.ok) return v;
  return deps.sequencias.emFila(usuarioId, async (repo) => {
    const alterada = await repo.alterar(usuarioId, v.valor);
    if (alterada) return ok(alterada);
    if ((await repo.quantas(usuarioId)) >= MAX_SEQUENCIAS) return falha({ codigo: 'limite_sequencias' });
    // null aqui: o id é de outra pessoa. A resposta não conta isso.
    const criada = await repo.criar(usuarioId, v.valor);
    return criada ? ok(criada) : falha({ codigo: 'dados_invalidos' });
  });
}

/** Excluir o que já não existe também dá certo. */
export async function excluirSequencia(deps: DepsSequencias, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemasSequencias.excluir, entrada);
  if (!v.ok) return v;
  await deps.sequencias.excluir(usuarioId, v.valor.id);
  return ok(null);
}

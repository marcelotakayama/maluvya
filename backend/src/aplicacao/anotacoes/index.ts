import { esquemaAnotacao, MAX_ANOTACOES, type Anotacao } from '../../dominio/anotacoes/regras.ts';
import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import type { DepsAnotacoes } from './portas.ts';

export type * from './portas.ts';
export type { Anotacao } from '../../dominio/anotacoes/regras.ts';

export const listarAnotacoes = async (deps: DepsAnotacoes, usuarioId: string): Promise<ResultadoRegra<Anotacao[]>> =>
  ok(await deps.anotacoes.listar(usuarioId));

/** Escreve, troca ou (com o texto vazio) apaga a anotação de uma postura. */
export async function salvarAnotacao(deps: DepsAnotacoes, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemaAnotacao, entrada);
  if (!v.ok) return v;
  const { pose, texto } = v.valor;
  return deps.anotacoes.emFila(usuarioId, async (repo) => {
    if (!texto) {
      await repo.apagar(usuarioId, pose);
      return ok(null);
    }
    if ((await repo.outras(usuarioId, pose)) >= MAX_ANOTACOES) return falha({ codigo: 'limite_anotacoes' });
    await repo.guardar(usuarioId, { pose, texto });
    return ok(null);
  });
}

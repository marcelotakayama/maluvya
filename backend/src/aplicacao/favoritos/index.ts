import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemaFavorito, MAX_FAVORITOS } from '../../dominio/favoritos/regras.ts';
import type { DepsFavoritos, Favoritos } from './portas.ts';

export type * from './portas.ts';
export type { Alvo } from '../../dominio/favoritos/regras.ts';

export const listarFavoritos = (deps: DepsFavoritos, usuarioId: string): Promise<Favoritos> => deps.favoritos.listar(usuarioId);

/** Deixa a postura ou a sequência pronta como pedido: favorita ou não. Repetir dá no mesmo. */
export async function salvarFavorito(deps: DepsFavoritos, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemaFavorito, entrada);
  if (!v.ok) return v;
  const { favorito, ...alvo } = v.valor;
  if (!favorito) {
    // Vale também para a que saiu do ar: dá para tirar dos favoritos.
    await deps.favoritos.desmarcar(usuarioId, alvo);
    return ok(null);
  }
  if (alvo.tipo === 'pronta' && !(await deps.favoritos.prontaNoAr(alvo.id))) return falha({ codigo: 'inexistente' });
  return deps.favoritos.emFila(usuarioId, async (repo) => {
    if ((await repo.quantos(usuarioId)) >= MAX_FAVORITOS) return falha({ codigo: 'limite_favoritos' });
    await repo.marcar(usuarioId, alvo);
    return ok(null);
  });
}

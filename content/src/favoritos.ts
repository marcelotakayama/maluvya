/** O que a pessoa marcou, do mais novo para o mais antigo: slugs de posturas e ids de sequências prontas. */
export type Marcados = { posturas: string[]; prontas: string[] };
export type MudancaFavorito = { tipo: 'postura' | 'pronta'; id: string; favorito: boolean };

const LISTA = { postura: 'posturas', pronta: 'prontas' } as const;

export const ehFavorito = (m: Marcados, tipo: MudancaFavorito['tipo'], id: string): boolean => m[LISTA[tipo]].includes(id);

/** Aplica as mudanças em ordem. O recém-marcado vai para o topo; o que já estava como pedido não sai do lugar. */
export function mudarFavoritos(m: Marcados, mudancas: readonly MudancaFavorito[]): Marcados {
  return mudancas.reduce((atual, { tipo, id, favorito }) => {
    if (ehFavorito(atual, tipo, id) === favorito) return atual;
    const lista = atual[LISTA[tipo]];
    return { ...atual, [LISTA[tipo]]: favorito ? [id, ...lista] : lista.filter((x) => x !== id) };
  }, m);
}

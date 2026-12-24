// Favoritos de quem está logado: posturas da biblioteca e sequências prontas.

export type RotaFavoritos = '/favoritos' | '/favoritos/salvar';

/** `postura`: o slug dela. `pronta`: o id da sequência. */
export type TipoFavorito = 'postura' | 'pronta';

/** Do marcado há menos tempo para o mais antigo. Uma sequência pode estar fora do ar. */
export type Favoritos = { posturas: string[]; prontas: string[] };

export type RespostaFavoritos = { favoritos: Favoritos };

/** `favorito`: como deve ficar. Repetir o pedido dá no mesmo. */
export type PedidoFavorito = { tipo: TipoFavorito; id: string; favorito: boolean };

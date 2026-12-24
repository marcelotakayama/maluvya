import type { Alvo } from '../../dominio/favoritos/regras.ts';

export type Favoritos = { posturas: string[]; prontas: string[] };

/** Porta para os favoritos (implementada no Postgres). Leitura e escrita como o dono: a RLS confere. */
export type RepoFavoritos = {
  /** Do marcado há menos tempo para o mais antigo. */
  listar(usuarioId: string): Promise<Favoritos>;
  quantos(usuarioId: string): Promise<number>;
  /** A sequência pronta existe e está no ar? */
  prontaNoAr(id: string): Promise<boolean>;
  /** Marcar o que já está marcado não muda nada. */
  marcar(usuarioId: string, alvo: Alvo): Promise<void>;
  desmarcar(usuarioId: string, alvo: Alvo): Promise<void>;
};

export type DepsFavoritos = { favoritos: RepoFavoritos };

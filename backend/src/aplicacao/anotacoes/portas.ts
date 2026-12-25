import type { Anotacao } from '../../dominio/anotacoes/regras.ts';

/** Porta para as anotações (implementada no Postgres). Tudo roda como o dono: a RLS confere. */
export type RepoAnotacoes = {
  /** Roda `fn` com os pedidos da mesma pessoa em fila: rajada em paralelo não fura o limite. */
  emFila<T>(usuarioId: string, fn: (repo: RepoAnotacoes) => Promise<T>): Promise<T>;
  listar(usuarioId: string): Promise<Anotacao[]>;
  /** Quantas a pessoa tem, sem contar a da postura pedida. */
  outras(usuarioId: string, pose: string): Promise<number>;
  guardar(usuarioId: string, anotacao: Anotacao): Promise<void>;
  apagar(usuarioId: string, pose: string): Promise<void>;
};

export type DepsAnotacoes = { anotacoes: RepoAnotacoes };

import type { DadosSequencia } from '../../dominio/sequencias/regras.ts';

export type Sequencia = DadosSequencia & { atualizadaEm: string };

/** Porta para as sequências (implementada no Postgres). Tudo roda como o dono: a RLS confere. */
export type RepoSequencias = {
  /** Roda `fn` com os pedidos da mesma pessoa em fila: rajada em paralelo não fura os limites. */
  emFila<T>(usuarioId: string, fn: (repo: RepoSequencias) => Promise<T>): Promise<T>;
  /** Da alterada há menos tempo para a mais antiga. */
  listar(usuarioId: string): Promise<Sequencia[]>;
  /** Altera uma sequência do usuário; null se ele não tem essa. */
  alterar(usuarioId: string, dados: DadosSequencia): Promise<Sequencia | null>;
  /** Cria; null se o id já existe. */
  criar(usuarioId: string, dados: DadosSequencia): Promise<Sequencia | null>;
  quantas(usuarioId: string): Promise<number>;
  excluir(usuarioId: string, id: string): Promise<void>;
};

export type DepsSequencias = { sequencias: RepoSequencias };

import type { DadosSequencia } from '../../dominio/sequencias/regras.ts';

/** `link`: código de quem compartilhou; null = só a pessoa vê. */
export type Sequencia = DadosSequencia & { atualizadaEm: string; link: string | null };

/** O que vê quem abre o link. `autorPerfil`: perfil público do professor, se ele tem um. */
export type Compartilhada = Omit<DadosSequencia, 'id'> & { autor: string; autorPerfil: string | null };

/** Porta para as sequências (implementada no Postgres). O que não é do link roda como o dono: a RLS confere. */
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
  /** Liga o link e devolve o código (o mesmo, se já estava ligado); null se a sequência não é da pessoa. */
  ligarLink(usuarioId: string, id: string): Promise<string | null>;
  desligarLink(usuarioId: string, id: string): Promise<void>;
  /** A sequência de um link, enquanto o autor for professor. */
  peloLink(codigo: string): Promise<Compartilhada | null>;
};

export type DepsSequencias = { sequencias: RepoSequencias };

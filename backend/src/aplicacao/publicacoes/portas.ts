import type { StatusPublicacao } from '../../dominio/publicacoes/regras.ts';
import type { DadosSequencia } from '../../dominio/sequencias/regras.ts';

export type DadosPublicacao = DadosSequencia & { descricao: string };

/** Sequência no ar. `autor`: nome do professor na versão aprovada; null = oficial do Maluvya. */
export type Pronta = DadosPublicacao & {
  autor: string | null;
  /** Perfil público do professor, se ele tem um. */
  autorPerfil: string | null;
  publicadaEm: string;
};

export type Publicacao = DadosPublicacao & {
  autor: string | null;
  status: StatusPublicacao;
  versao: number;
  mensagem: string | null;
  noAr: boolean;
  enviadaEm: string;
};

/** Porta para as sequências prontas (Postgres). Quem pode o quê é decidido no caso de uso. */
export type RepoPublicacoes = {
  /** Roda `fn` com os pedidos da mesma pessoa em fila: rajada em paralelo não fura os limites. */
  emFila<T>(usuarioId: string, fn: (repo: RepoPublicacoes) => Promise<T>): Promise<T>;
  prontas(): Promise<Pronta[]>;
  /** As do autor e, se pedido, as oficiais. */
  minhas(autorId: string, comOficiais: boolean): Promise<Publicacao[]>;
  paraRevisao(status: StatusPublicacao | undefined): Promise<Publicacao[]>;
  /** De quem é (null = oficial). undefined = não existe. */
  donoDe(id: string): Promise<string | null | undefined>;
  quantas(autorId: string): Promise<number>;
  emAnalise(): Promise<number>;
  /** Nome atual do perfil. */
  nomeDe(autorId: string): Promise<string>;
  /**
   * Cria ou substitui a versão de trabalho, assinada com `autorNome`. Com `noAr`, ela já passa a valer
   * para todos. null = o id é de outro autor.
   */
  enviar(
    dados: DadosPublicacao,
    quem: { autorId: string | null; autorNome: string | null; porId: string; noAr: boolean },
  ): Promise<Publicacao | null>;
  /** Decide sobre `versao`, só se ela ainda for a atual e estiver em análise; senão null. */
  decidir(d: { id: string; versao: number; aprovar: boolean; mensagem: string | null; porId: string }): Promise<Publicacao | null>;
  /** Tira do ar; null se não estava. */
  retirar(id: string, mensagem: string, porId: string): Promise<Publicacao | null>;
  excluir(id: string): Promise<void>;
};

export type DepsPublicacoes = { publicacoes: RepoPublicacoes };

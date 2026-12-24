import type { StatusPublicacao } from '../../dominio/publicacoes/regras.ts';
import type { DadosSequencia } from '../../dominio/sequencias/regras.ts';

export type DadosPublicacao = DadosSequencia & { descricao: string };

/** Sequência no ar. `autor`: nome do professor; null = oficial do Maluvya. */
export type Pronta = DadosPublicacao & { autor: string | null; publicadaEm: string };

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
  prontas(): Promise<Pronta[]>;
  /** As do autor e, se pedido, as oficiais. */
  minhas(autorId: string, comOficiais: boolean): Promise<Publicacao[]>;
  paraRevisao(status: StatusPublicacao | undefined): Promise<Publicacao[]>;
  /** De quem é (null = oficial). undefined = não existe. */
  donoDe(id: string): Promise<string | null | undefined>;
  quantas(autorId: string): Promise<number>;
  emAnalise(): Promise<number>;
  /** Cria ou substitui a versão de trabalho. Com `noAr`, ela já passa a valer para todos. */
  enviar(dados: DadosPublicacao, quem: { autorId: string | null; porId: string; noAr: boolean }): Promise<Publicacao>;
  /** Decide sobre `versao`, só se ela ainda for a atual e estiver em análise; senão null. */
  decidir(d: { id: string; versao: number; aprovar: boolean; mensagem: string | null; porId: string }): Promise<Publicacao | null>;
  /** Tira do ar; null se não estava. */
  retirar(id: string, mensagem: string, porId: string): Promise<Publicacao | null>;
  excluir(id: string): Promise<void>;
};

export type DepsPublicacoes = { publicacoes: RepoPublicacoes };

import type { Ajudou, Pratica, ResumoAvaliacoes } from '../../dominio/praticas/regras.ts';

/** Porta para o histórico (implementada no Postgres). Tudo roda como o dono: a RLS confere. */
export type RepoPraticas = {
  /** Roda `fn` com os pedidos da mesma pessoa em fila: rajada em paralelo não fura o limite. */
  emFila<T>(usuarioId: string, fn: (repo: RepoPraticas) => Promise<T>): Promise<T>;
  /** A pessoa ligou o histórico? */
  ligado(usuarioId: string): Promise<boolean>;
  /** Todos os dias com prática, do mais novo para o mais antigo. */
  dias(usuarioId: string): Promise<string[]>;
  recentes(usuarioId: string, quantas: number): Promise<Pratica[]>;
  noDia(usuarioId: string, dia: string): Promise<number>;
  /** Repetir o mesmo id não muda nada. */
  guardar(usuarioId: string, pratica: Pratica): Promise<void>;
  /** false: não há essa prática no histórico da pessoa. */
  avaliar(usuarioId: string, id: string, ajudou: Ajudou): Promise<boolean>;
  /** Soma de todas as pessoas, para o painel. */
  resumoAvaliacoes(): Promise<ResumoAvaliacoes>;
  excluir(usuarioId: string, id: string): Promise<void>;
  limpar(usuarioId: string): Promise<void>;
};

export type DepsPraticas = { praticas: RepoPraticas };

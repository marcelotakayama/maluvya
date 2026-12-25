// Sequências prontas.
import type { ItemSequencia } from './sequencias.ts';

export type RotaPublicacoes = '/publicacoes' | '/publicacoes/minhas' | '/publicacoes/enviar' | '/publicacoes/excluir';

/** Uma sequência pronta, no ar. `autor`: nome do professor na versão aprovada; null = Maluvya. */
export type Pronta = {
  id: string;
  nome: string;
  descricao: string;
  itens: ItemSequencia[];
  descanso: number | null;
  autor: string | null;
  /** Perfil público do professor, se ele tem um. */
  autorPerfil: string | null;
  publicadaEm: string;
};

export type RespostaProntas = { prontas: Pronta[] };

export type StatusPublicacao = 'em_analise' | 'publicada' | 'rejeitada' | 'retirada';

/** Uma publicação como o autor e os admins veem: a última versão enviada e a situação dela. */
export type Publicacao = {
  id: string;
  nome: string;
  descricao: string;
  itens: ItemSequencia[];
  descanso: number | null;
  autor: string | null;
  status: StatusPublicacao;
  versao: number;
  /** O que o admin escreveu ao rejeitar ou retirar. */
  mensagem: string | null;
  /** Há uma versão aprovada no ar (pode ser anterior a esta). */
  noAr: boolean;
  enviadaEm: string;
};

export type PedidoPublicar = { id: string; nome: string; descricao: string; itens: ItemSequencia[]; descanso: number | null };

export type PedidoDecidir = { id: string; versao: number; aprovar: boolean; mensagem?: string };

export type PedidoRetirar = { id: string; mensagem: string };

export type RespostaPublicacao = { publicacao: Publicacao };

export type RespostaPublicacoes = { publicacoes: Publicacao[] };

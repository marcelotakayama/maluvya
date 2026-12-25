// Histórico de práticas: vale para todos, menos para quem desligou (preferência `historico: false`).

export type RotaPraticas = '/praticas' | '/praticas/registrar' | '/praticas/avaliar' | '/praticas/excluir' | '/praticas/limpar';

export type TipoPratica = 'sequencia' | 'pronta' | 'compartilhada' | 'postura';

/** `alvo`: id da sequência, código do link ou slug da postura. `dia`: AAAA-MM-DD, no calendário de quem praticou. */
export type Pratica = {
  id: string;
  tipo: TipoPratica;
  alvo: string;
  nome: string;
  dia: string;
  segundos: number;
  posturas: number;
  /** Só no envio, se a pessoa já respondeu. */
  ajudou?: Ajudou;
};

export type Ajudou = 'sim' | 'um_pouco' | 'nao';

/** "Esta prática ajudou?" */
export type PedidoAvaliar = { id: string; ajudou: Ajudou };

/** Respostas dos últimos 90 dias, somadas. `itens`: o que pelo menos 3 pessoas responderam; `nome` só nas sequências prontas. */
export type RespostaAvaliacoes = Record<Ajudou, number> & {
  itens: (Record<Ajudou, number> & { tipo: 'postura' | 'pronta'; alvo: string; nome: string | null })[];
};

/** `dias`: todos os dias com prática, do mais novo para o mais antigo. `recentes`: as últimas 50 práticas. */
export type RespostaPraticas = { dias: string[]; recentes: Pratica[] };

/** `guardada` false: o histórico está desligado (ou o dia já tem práticas demais) e nada foi gravado. */
export type RespostaPratica = { guardada: boolean };

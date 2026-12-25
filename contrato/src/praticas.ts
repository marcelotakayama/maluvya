// Histórico de práticas: vale para todos, menos para quem desligou (preferência `historico: false`).

export type RotaPraticas = '/praticas' | '/praticas/registrar' | '/praticas/excluir' | '/praticas/limpar';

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
};

/** `dias`: todos os dias com prática, do mais novo para o mais antigo. `recentes`: as últimas 50 práticas. */
export type RespostaPraticas = { dias: string[]; recentes: Pratica[] };

/** `guardada` false: o histórico está desligado (ou o dia já tem práticas demais) e nada foi gravado. */
export type RespostaPratica = { guardada: boolean };

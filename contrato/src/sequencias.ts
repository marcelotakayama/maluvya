// Sequências de quem está logado.

export type RotaSequencias = '/sequencias' | '/sequencias/salvar' | '/sequencias/excluir';

/**
 * Uma postura na sequência. `duracao` em segundos; null = sem tempo (a pessoa avança sozinha).
 * `lados`: feita dos dois lados, com esse tempo em cada um.
 */
export type ItemSequencia = { pose: string; duracao: number | null; lados?: boolean };

/** `id`: UUID criado pelo app. `descanso`: segundos entre as posturas; null = sem descanso. */
export type PedidoSequencia = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null };

export type Sequencia = PedidoSequencia & { atualizadaEm: string };

export type PedidoExcluirSequencia = { id: string };

export type RespostaSequencia = { sequencia: Sequencia };

export type RespostaSequencias = { sequencias: Sequencia[] };

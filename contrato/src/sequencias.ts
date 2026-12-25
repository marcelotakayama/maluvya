// Sequências de quem está logado.

export type RotaSequencias =
  '/sequencias' | '/sequencias/salvar' | '/sequencias/excluir' | '/sequencias/link' | '/sequencias/compartilhada';

/**
 * Uma postura na sequência. `duracao` em segundos; null = sem tempo (a pessoa avança sozinha).
 * `lados`: feita dos dois lados, com esse tempo em cada um.
 */
export type ItemSequencia = { pose: string; duracao: number | null; lados?: boolean };

/** `id`: UUID criado pelo app. `descanso`: segundos entre as posturas; null = sem descanso. */
export type PedidoSequencia = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null };

/** `link`: código de quem compartilhou a sequência; null = só a pessoa vê. */
export type Sequencia = PedidoSequencia & { atualizadaEm: string; link: string | null };

export type PedidoExcluirSequencia = { id: string };

export type RespostaSequencia = { sequencia: Sequencia };

export type RespostaSequencias = { sequencias: Sequencia[] };

/** Liga ou desliga o link (só professor e admin ligam). Ligar de novo dá um código novo. */
export type PedidoLink = { id: string; ativo: boolean };

export type RespostaLink = { link: string | null };

/** O que vê quem abre o link. `autorPerfil`: perfil público do professor, se ele tem um. */
export type Compartilhada = {
  nome: string;
  itens: ItemSequencia[];
  descanso: number | null;
  autor: string;
  autorPerfil: string | null;
};

export type RespostaCompartilhada = { sequencia: Compartilhada };

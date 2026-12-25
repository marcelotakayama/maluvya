import type { Anotacao, Favoritos, Pratica, Pronta, RespostaPraticas, Sequencia } from '@maluvya/contrato';

export type Copias = {
  sequencias: Sequencia[];
  favoritos: Favoritos;
  prontas: Pronta[];
  praticas: RespostaPraticas;
  /** Práticas que a API ainda não recebeu. */
  praticasPendentes: Pratica[];
  anotacoes: Anotacao[];
};

/** Web: sem cópia no aparelho (sem servidor não há nem sessão). A do celular está em copiaLocal.native.ts. */
export const lerCopia = async <N extends keyof Copias>(_nome: N, _email: string): Promise<Copias[N] | null> => null;
export const gravarCopia = async <N extends keyof Copias>(_nome: N, _email: string, _dados: Copias[N]): Promise<void> => {};
export const apagarCopias = (): void => {};

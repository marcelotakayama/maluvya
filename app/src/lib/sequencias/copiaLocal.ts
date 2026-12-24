import type { Sequencia } from '@maluvya/contrato';

/** Web: sem cópia no aparelho (sem servidor não há nem sessão). A do celular está em copiaLocal.native.ts. */
export const lerCopia = async (_email: string): Promise<Sequencia[] | null> => null;
export const gravarCopia = async (_email: string, _sequencias: Sequencia[]): Promise<void> => {};
export const apagarCopia = (): void => {};

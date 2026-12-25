import type { Horario } from '@maluvya/content';

/** O que o lembrete abre. */
export type AlvoDoLembrete = { tipo: 'sequencia' | 'pronta'; id: string };
export type Lembrete = { nome: string; dias: number[]; horario: Horario };

/** Avisos agendados no próprio aparelho (lembretes.native.ts). O navegador não agenda: na web não há lembrete. */
export const temLembretes = false;
export const lerLembrete = async (_alvo: AlvoDoLembrete): Promise<Lembrete | null> => null;
/** false: a pessoa não deixou o app mandar avisos. */
export const salvarLembrete = async (_alvo: AlvoDoLembrete, _lembrete: Lembrete): Promise<boolean> => false;
export const apagarLembrete = async (_alvo: AlvoDoLembrete): Promise<void> => {};
export const apagarLembretes = async (): Promise<void> => {};

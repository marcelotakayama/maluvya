import { z } from 'zod';
import { falha, ok } from '../compartilhado/resultado.ts';
import type { ResultadoRegra } from '../compartilhado/erros.ts';

/**
 * Papéis, do menor para o maior. A hierarquia é cumulativa: o professor pode tudo o que
 * o aluno pode, e o admin, tudo o que o professor pode.
 */
export const PAPEIS = ['aluno', 'professor', 'admin'] as const;

export type Papel = (typeof PAPEIS)[number];

/** Papel de todo cadastro novo. */
export const PAPEL_PADRAO: Papel = 'aluno';

export const ehPapel = (v: unknown): v is Papel => typeof v === 'string' && (PAPEIS as readonly string[]).includes(v);

/** true se `papel` alcança `minimo` na hierarquia. */
export const temPapel = (papel: Papel, minimo: Papel): boolean => PAPEIS.indexOf(papel) >= PAPEIS.indexOf(minimo);

/**
 * Quem pode trocar o papel de quem: só o admin, e nunca o próprio. Assim o último admin
 * não se rebaixa por engano e o sistema nunca fica sem admin.
 */
export function podeTrocar(quem: { id: string; papel: Papel }, alvoId: string): ResultadoRegra<null> {
  if (!temPapel(quem.papel, 'admin')) return falha({ codigo: 'sem_permissao' });
  if (quem.id === alvoId) return falha({ codigo: 'proprio_papel' });
  return ok(null);
}

/** Usuários por página na administração. */
export const POR_PAGINA = 20;

export const esquemasPapeis = {
  trocar: z.object({
    usuarioId: z.uuid({ error: 'Usuário inválido.' }),
    papel: z.enum(PAPEIS, { error: 'Escolha aluno, professor ou admin.' }),
  }),
  listar: z.object({
    busca: z.string({ error: 'Busca inválida.' }).trim().max(254, 'Busca longa demais.').default(''),
    pagina: z.coerce
      .number({ error: 'Página inválida.' })
      .int('Página inválida.')
      .min(1, 'Página inválida.')
      .max(10_000, 'Página inválida.')
      .default(1),
  }),
};

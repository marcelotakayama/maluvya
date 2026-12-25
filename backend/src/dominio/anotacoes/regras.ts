import { z } from 'zod';
import { slugDePostura } from '../sequencias/regras.ts';

/** Posturas com anotação por conta. O teto só evita abuso. */
export const MAX_ANOTACOES = 500;

/** Uma anotação por postura. Texto vazio apaga. */
export const esquemaAnotacao = z.object({
  pose: slugDePostura,
  texto: z.string({ error: 'Escreva a anotação.' }).trim().max(500, 'Use até 500 caracteres.'),
});
export type Anotacao = z.infer<typeof esquemaAnotacao>;

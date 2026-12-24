import { z } from 'zod';
import { slugDePostura } from '../sequencias/regras.ts';

/** Favoritos por conta. O teto só evita abuso. */
export const MAX_FAVORITOS = 500;

/** Uma postura (pelo slug) ou uma sequência pronta (pelo id). */
export type Alvo = { tipo: 'postura' | 'pronta'; id: string };

const favorito = z.boolean({ error: 'Diga se é favorito ou não.' });

export const esquemaFavorito = z.discriminatedUnion(
  'tipo',
  [
    z.object({ tipo: z.literal('postura'), id: slugDePostura, favorito }),
    z.object({ tipo: z.literal('pronta'), id: z.uuid({ error: 'Sequência inválida.' }), favorito }),
  ],
  { error: 'Tipo de favorito inválido.' },
);

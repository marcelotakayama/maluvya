import { z } from 'zod';

/** Posturas numa sequência. Na prática, "quantas quiser"; o teto só evita abuso. */
export const MAX_ITENS = 200;
/** Sequências por conta. */
export const MAX_SEQUENCIAS = 200;
/** Tempo de uma postura ou do descanso, em segundos. */
export const TEMPO_MIN = 5;
export const TEMPO_MAX = 1800;

/** `duracao` null = sem tempo: a pessoa avança sozinha. `lados`: feita dos dois lados, com o tempo em cada um. */
export type ItemSequencia = { pose: string; duracao: number | null; lados?: boolean };

/** `descanso`: segundos entre uma postura e a próxima; null = sem descanso. */
export type DadosSequencia = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null };

const TEMPO_INVALIDO = 'Use um tempo entre 5 segundos e 30 minutos.';
const tempo = z
  .number({ error: TEMPO_INVALIDO })
  .int(TEMPO_INVALIDO)
  .min(TEMPO_MIN, TEMPO_INVALIDO)
  .max(TEMPO_MAX, TEMPO_INVALIDO)
  .nullable();

/** O catálogo de posturas vive no app; aqui só se confere o formato do slug. */
export const slugDePostura = z
  .string({ error: 'Postura inválida.' })
  .max(100, 'Postura inválida.')
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Postura inválida.');

const item = z.object({ pose: slugDePostura, duracao: tempo, lados: z.boolean({ error: 'Postura inválida.' }).optional() });

export const esquemasSequencias = {
  salvar: z.object({
    id: z.uuid({ error: 'Sequência inválida.' }),
    nome: z
      .string({ error: 'Dê um nome para a sequência.' })
      .trim()
      .min(1, 'Dê um nome para a sequência.')
      .max(80, 'Use até 80 caracteres.'),
    itens: z
      .array(item, { error: 'Adicione pelo menos uma postura.' })
      .min(1, 'Adicione pelo menos uma postura.')
      .max(MAX_ITENS, `Use até ${MAX_ITENS} posturas por sequência.`),
    descanso: tempo,
  }),
  excluir: z.object({ id: z.uuid({ error: 'Sequência inválida.' }) }),
  link: z.object({ id: z.uuid({ error: 'Sequência inválida.' }), ativo: z.boolean({ error: 'Ligue ou desligue o link.' }) }),
  compartilhada: z.object({ codigo: z.uuid({ error: 'Link inválido.' }) }),
};

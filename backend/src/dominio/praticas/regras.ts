import { z } from 'zod';

/** Práticas guardadas por dia: teto só contra abuso. */
export const MAX_POR_DIA = 50;
/** Quantas práticas aparecem na lista (os dias do calendário vêm todos). */
export const RECENTES = 50;
/** Prática feita sem internet chega depois, até este prazo. */
export const DIAS_DE_ATRASO = 30;

const DIA_MS = 86_400_000;
const DIA_INVALIDO = 'Dia inválido.';
const NUMERO_INVALIDO = 'Prática inválida.';
/** Resposta a "esta prática ajudou?". */
export const AJUDOU = ['sim', 'um_pouco', 'nao'] as const;
const ajudou = z.enum(AJUDOU, { error: 'Escolha uma das opções.' });

const inteiro = (max: number) => z.int({ error: NUMERO_INVALIDO }).min(1, NUMERO_INVALIDO).max(max, NUMERO_INVALIDO);

/**
 * O dia é o do calendário da pessoa: pode estar um à frente do nosso (fuso) e até
 * `DIAS_DE_ATRASO` atrás (feita sem internet).
 */
export function diaAceito(dia: string, agora: Date): boolean {
  const pedido = Date.parse(`${dia}T00:00:00Z`);
  const hoje = Math.floor(agora.getTime() / DIA_MS) * DIA_MS;
  return pedido >= hoje - DIAS_DE_ATRASO * DIA_MS && pedido <= hoje + DIA_MS;
}

export const esquemasPraticas = {
  registrar: (agora: Date) =>
    z.object({
      id: z.uuid({ error: NUMERO_INVALIDO }),
      tipo: z.enum(['sequencia', 'pronta', 'compartilhada', 'postura'], { error: NUMERO_INVALIDO }),
      alvo: z.string({ error: NUMERO_INVALIDO }).trim().min(1, NUMERO_INVALIDO).max(100, NUMERO_INVALIDO),
      nome: z.string({ error: NUMERO_INVALIDO }).trim().min(1, NUMERO_INVALIDO).max(80, NUMERO_INVALIDO),
      dia: z.iso.date({ error: DIA_INVALIDO }).refine((d) => diaAceito(d, agora), DIA_INVALIDO),
      segundos: inteiro(86_400),
      posturas: inteiro(200),
      // Vem junto quando a prática foi feita e respondida sem internet.
      ajudou: ajudou.optional(),
    }),
  avaliar: z.object({ id: z.uuid({ error: NUMERO_INVALIDO }), ajudou }),
  excluir: z.object({ id: z.uuid({ error: NUMERO_INVALIDO }) }),
};

export type Pratica = z.infer<ReturnType<(typeof esquemasPraticas)['registrar']>>;
export type Ajudou = (typeof AJUDOU)[number];

/** Respostas dos últimos 90 dias. `itens`: posturas e sequências prontas respondidas por pelo menos 3 pessoas. */
export type ResumoAvaliacoes = Record<Ajudou, number> & {
  itens: (Record<Ajudou, number> & { tipo: 'postura' | 'pronta'; alvo: string; nome: string | null })[];
};

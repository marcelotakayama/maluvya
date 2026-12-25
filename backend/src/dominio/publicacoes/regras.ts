import { z } from 'zod';
import { esquemasSequencias } from '../sequencias/regras.ts';

/** Situação da última versão enviada (a que está no ar pode ser uma anterior). */
export const STATUS_PUBLICACAO = ['em_analise', 'publicada', 'rejeitada', 'retirada'] as const;
export type StatusPublicacao = (typeof STATUS_PUBLICACAO)[number];

/** Publicações por professor: teto só contra abuso. */
export const MAX_PUBLICACOES = 100;

/** Só as oficiais assinam "Maluvya": um professor com esse nome passaria por elas. */
export const pareceOficial = (nome: string): boolean =>
  nome
    .normalize('NFKD')
    .replace(/[^\p{L}]/gu, '')
    .toLowerCase()
    .includes('maluvya');

const id = z.uuid({ error: 'Sequência inválida.' });
const SEM_DESCRICAO = 'Conte em uma ou duas frases para que serve a sequência.';
const motivo = z.string({ error: 'Escreva o motivo.' }).trim().max(1000, 'Use até 1000 caracteres.');
const MOTIVO_CURTO = 'Explique o motivo, para o professor saber o que ajustar.';

export const esquemasPublicacoes = {
  enviar: esquemasSequencias.salvar.extend({
    descricao: z.string({ error: SEM_DESCRICAO }).trim().min(10, SEM_DESCRICAO).max(500, 'Use até 500 caracteres.'),
  }),
  excluir: z.object({ id }),
  revisao: z.object({ status: z.enum(STATUS_PUBLICACAO, { error: 'Situação inválida.' }).optional() }),
  decidir: z
    .object({
      id,
      versao: z.int({ error: 'Versão inválida.' }).min(1, 'Versão inválida.'),
      aprovar: z.boolean({ error: 'Aprove ou rejeite.' }),
      mensagem: motivo.default(''),
    })
    .refine((d) => d.aprovar || d.mensagem.length >= 5, { path: ['mensagem'], error: MOTIVO_CURTO }),
  retirar: z.object({ id, mensagem: motivo.min(5, MOTIVO_CURTO) }),
};

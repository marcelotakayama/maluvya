import type { RespostaCompartilhada, RespostaLink, RespostaOk, RespostaSequencia, RespostaSequencias } from '@maluvya/contrato';
import * as sequencias from '../../../aplicacao/sequencias/index.ts';
import { ok } from '../../../dominio/compartilhado/resultado.ts';
import { comConsulta, comEnvio } from './rota.ts';

/** Uma sequência com 200 posturas passa dos 8 KB dos formulários. */
const MAX_CORPO = 64 * 1024;

export const listar = comConsulta(
  async (deps, usuarioId) => ok(await sequencias.listarSequencias(deps, usuarioId)),
  (lista) => ({ sequencias: lista }) satisfies RespostaSequencias,
);
export const salvar = comEnvio(sequencias.salvarSequencia, (sequencia) => ({ sequencia }) satisfies RespostaSequencia, MAX_CORPO);
export const excluir = comEnvio(sequencias.excluirSequencia, () => ({ ok: true }) satisfies RespostaOk);
export const link = comEnvio(sequencias.mudarLink, (codigo) => ({ link: codigo }) satisfies RespostaLink);
/** GET /sequencias/compartilhada?codigo= */
export const compartilhada = comConsulta(sequencias.abrirLink, (sequencia) => ({ sequencia }) satisfies RespostaCompartilhada);

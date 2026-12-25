import type { RespostaAvaliacoes, RespostaOk, RespostaPratica, RespostaPraticas } from '@maluvya/contrato';
import * as praticas from '../../../aplicacao/praticas/index.ts';
import { comConsulta, comEnvio } from './rota.ts';

const OK: RespostaOk = { ok: true };

export const listar = comConsulta(praticas.lerHistorico, (h) => h satisfies RespostaPraticas);
export const registrar = comEnvio(
  (deps, usuarioId, entrada) => praticas.registrarPratica(deps, usuarioId, entrada),
  (guardada) => ({ guardada }) satisfies RespostaPratica,
);
export const avaliar = comEnvio(praticas.avaliarPratica, () => OK);
/** GET /admin/avaliacoes */
export const avaliacoes = comConsulta(praticas.resumoAvaliacoes, (r) => r satisfies RespostaAvaliacoes);
export const excluir = comEnvio(praticas.excluirPratica, () => OK);
export const limpar = comEnvio(praticas.limparHistorico, () => OK);

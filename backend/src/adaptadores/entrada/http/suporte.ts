import type {
  RespostaAnexo,
  RespostaAtendimento,
  RespostaChamado,
  RespostaChamadoAdmin,
  RespostaChamados,
  RespostaFiltros,
  RespostaOk,
} from '@maluvya/contrato';
import * as suporte from '../../../aplicacao/suporte/index.ts';
import type { ChamadoDaPessoa, ChamadoNoAtendimento } from '../../../aplicacao/suporte/index.ts';
import { comConsulta, comEnvio } from './rota.ts';

/** 4000 caracteres com acento e emoji passam dos 8 KB dos formulários. */
const MAX_CORPO = 32 * 1024;

const chamado = (c: ChamadoDaPessoa) => ({ chamado: c }) satisfies RespostaChamado;
const doAdmin = (c: ChamadoNoAtendimento) => ({ chamado: c }) satisfies RespostaChamadoAdmin;
const feito = () => ({ ok: true }) satisfies RespostaOk;

// Da pessoa
export const meus = comConsulta(suporte.listarChamados, (chamados) => ({ chamados }) satisfies RespostaChamados);
export const meu = comConsulta(suporte.lerChamado, chamado);
export const anexar = comEnvio(suporte.prepararAnexo, (a) => a satisfies RespostaAnexo);
export const abrir = comEnvio(suporte.abrirChamado, chamado, MAX_CORPO);
export const responder = comEnvio(suporte.responderChamado, chamado, MAX_CORPO);
export const resolver = comEnvio(suporte.resolverChamado, chamado);

// Do atendimento
export const atendimento = comConsulta(suporte.listarAtendimento, (p) => p satisfies RespostaAtendimento);
export const chamadoAdmin = comConsulta(suporte.lerNoAtendimento, doAdmin);
export const atender = comEnvio(suporte.atenderChamado, doAdmin, MAX_CORPO);
export const alterar = comEnvio(suporte.alterarChamado, doAdmin);
export const bloquear = comEnvio(suporte.bloquearPessoa, feito);
export const filtros = comConsulta(suporte.listarFiltros, (f) => ({ filtros: f }) satisfies RespostaFiltros);
export const salvarFiltro = comEnvio(suporte.salvarFiltro, feito);
export const excluirFiltro = comEnvio(suporte.excluirFiltro, feito);

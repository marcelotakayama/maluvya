import type { RespostaOk, RespostaProntas, RespostaPublicacao, RespostaPublicacoes } from '@maluvya/contrato';
import * as publicacoes from '../../../aplicacao/publicacoes/index.ts';
import type { Publicacao } from '../../../aplicacao/publicacoes/index.ts';
import { comConsulta, comEnvio } from './contas.ts';

/** Uma sequência com 200 posturas passa dos 8 KB dos formulários. */
const MAX_CORPO = 64 * 1024;

const uma = (publicacao: Publicacao) => ({ publicacao }) satisfies RespostaPublicacao;
const varias = (lista: Publicacao[]) => ({ publicacoes: lista }) satisfies RespostaPublicacoes;

export const prontas = comConsulta(publicacoes.listarProntas, (lista) => ({ prontas: lista }) satisfies RespostaProntas);
export const minhas = comConsulta(publicacoes.minhasPublicacoes, varias);
export const enviar = comEnvio(publicacoes.enviarPublicacao, uma, MAX_CORPO);
export const excluir = comEnvio(publicacoes.excluirPublicacao, () => ({ ok: true }) satisfies RespostaOk);
export const revisao = comConsulta(publicacoes.listarParaRevisao, varias);
export const decidir = comEnvio(publicacoes.decidirPublicacao, uma);
export const retirar = comEnvio(publicacoes.retirarPublicacao, uma);

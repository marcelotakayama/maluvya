import type { RespostaAnotacoes, RespostaOk } from '@maluvya/contrato';
import * as anotacoes from '../../../aplicacao/anotacoes/index.ts';
import { comConsulta, comEnvio } from './rota.ts';

export const listar = comConsulta(anotacoes.listarAnotacoes, (lista) => ({ anotacoes: lista }) satisfies RespostaAnotacoes);
export const salvar = comEnvio(anotacoes.salvarAnotacao, () => ({ ok: true }) satisfies RespostaOk);

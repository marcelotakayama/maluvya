import type { RespostaFavoritos, RespostaOk } from '@maluvya/contrato';
import * as favoritos from '../../../aplicacao/favoritos/index.ts';
import { ok } from '../../../dominio/compartilhado/resultado.ts';
import { comConsulta, comEnvio } from './rota.ts';

export const listar = comConsulta(
  async (deps, usuarioId) => ok(await favoritos.listarFavoritos(deps, usuarioId)),
  (lista) => ({ favoritos: lista }) satisfies RespostaFavoritos,
);
export const salvar = comEnvio(favoritos.salvarFavorito, () => ({ ok: true }) satisfies RespostaOk);

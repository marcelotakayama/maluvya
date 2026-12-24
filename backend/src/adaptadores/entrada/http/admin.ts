import type { RespostaPapelTrocado, RespostaPendencias, RespostaResumo, RespostaUsuarios } from '@maluvya/contrato';
import * as papeis from '../../../aplicacao/papeis/index.ts';
import { pendentes as publicacoesPendentes } from '../../../aplicacao/publicacoes/index.ts';
import { pendentes as chamadosPendentes } from '../../../aplicacao/suporte/index.ts';
import { ok } from '../../../dominio/compartilhado/resultado.ts';
import { comConsulta, comEnvio } from './rota.ts';

/** GET /admin/resumo */
export const resumo = comConsulta(papeis.resumo, (r) => r satisfies RespostaResumo);
/** GET /admin/usuarios?busca=&pagina= */
export const usuarios = comConsulta(papeis.listarUsuarios, (r) => r satisfies RespostaUsuarios);
/** POST /admin/usuarios/papel { usuarioId, papel } */
export const trocarPapel = comEnvio(papeis.trocarPapel, (r) => r satisfies RespostaPapelTrocado);

/** GET /admin/pendencias: o que espera um admin, para os avisos do painel. */
export const pendencias = comConsulta(
  async (deps, usuarioId) => {
    const g = await papeis.exigirPapel(deps, usuarioId, 'admin');
    if (!g.ok) return g;
    const [chamados, publicacoes] = await Promise.all([chamadosPendentes(deps), publicacoesPendentes(deps)]);
    return ok({ ...chamados, publicacoes });
  },
  (v) => v satisfies RespostaPendencias,
);

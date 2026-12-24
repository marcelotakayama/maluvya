import type { RespostaPapelTrocado, RespostaPendencias, RespostaResumo, RespostaUsuarios } from '@maluvya/contrato';
import * as papeis from '../../../aplicacao/papeis/index.ts';
import { pendentes as publicacoesPendentes } from '../../../aplicacao/publicacoes/index.ts';
import { pendentes as chamadosPendentes } from '../../../aplicacao/suporte/index.ts';
import { ok } from '../../../dominio/compartilhado/resultado.ts';
import { comConsulta, comCorpo, quemPede, responderFalha, type Contexto } from './contas.ts';

/** GET /admin/resumo */
export async function resumo(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const { usuario, cookies } = q.valor;
  const r = await papeis.resumo(c.deps, usuario.id);
  return r.ok ? c.responder(200, r.valor satisfies RespostaResumo, cookies) : responderFalha(c, r.erro, cookies);
}

/** GET /admin/usuarios?busca=&pagina= */
export async function usuarios(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const { usuario, cookies } = q.valor;
  const busca = new URL(c.req.url).searchParams;
  const entrada = Object.fromEntries(['busca', 'pagina'].filter((k) => busca.has(k)).map((k) => [k, busca.get(k)]));
  const r = await papeis.listarUsuarios(c.deps, usuario.id, entrada);
  return r.ok ? c.responder(200, r.valor satisfies RespostaUsuarios, cookies) : responderFalha(c, r.erro, cookies);
}

/** POST /admin/usuarios/papel { usuarioId, papel } */
export async function trocarPapel(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const { usuario, cookies } = q.valor;
  const r = await comCorpo(c, (e) => papeis.trocarPapel(c.deps, usuario.id, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, r.valor satisfies RespostaPapelTrocado, cookies) : responderFalha(c, r.erro, cookies);
}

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

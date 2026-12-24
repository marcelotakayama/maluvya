import type { RespostaOk, RespostaSequencia, RespostaSequencias } from '@maluvya/contrato';
import * as sequencias from '../../../aplicacao/sequencias/index.ts';
import { comCorpo, quemPede, responderFalha, type Contexto } from './contas.ts';

/** Uma sequência com 200 posturas passa dos 8 KB dos formulários. */
const MAX_CORPO_SEQUENCIA = 64 * 1024;

export async function listar(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const lista = await sequencias.listarSequencias(c.deps, q.valor.usuario.id);
  return c.responder(200, { sequencias: lista } satisfies RespostaSequencias, q.valor.cookies);
}

export async function salvar(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const { usuario, cookies } = q.valor;
  const r = await comCorpo(c, (e) => sequencias.salvarSequencia(c.deps, usuario.id, e), MAX_CORPO_SEQUENCIA);
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, { sequencia: r.valor } satisfies RespostaSequencia, cookies) : responderFalha(c, r.erro, cookies);
}

export async function excluir(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const { usuario, cookies } = q.valor;
  const r = await comCorpo(c, (e) => sequencias.excluirSequencia(c.deps, usuario.id, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, { ok: true } satisfies RespostaOk, cookies) : responderFalha(c, r.erro, cookies);
}

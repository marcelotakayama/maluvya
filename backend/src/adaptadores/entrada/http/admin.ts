import type { RespostaPapelTrocado, RespostaResumo, RespostaUsuarios } from '@maluvya/contrato';
import * as contas from '../../../aplicacao/contas/index.ts';
import * as papeis from '../../../aplicacao/papeis/index.ts';
import { bearer, comCorpo, responderFalha, type Contexto } from './contas.ts';
import { COOKIE_ACESSO, COOKIE_RENOVACAO, cookiesDaSessao, lerCookies } from './cookies.ts';

/** Quem pede. Na web, se o token de acesso venceu, a sessão renova e os cookies novos vão junto. */
type Ator = { id: string; cookies: string[] };

async function quemPede(c: Contexto): Promise<Ator | null> {
  if (c.modo === 'nativo') {
    const acesso = bearer(c.req);
    if (!acesso) return null;
    const r = await contas.sessaoAtual(c.deps, { acesso });
    return r.ok ? { id: r.valor.usuario.id, cookies: [] } : null;
  }
  const ck = lerCookies(c.req.headers.get('cookie'));
  const r = await contas.sessaoAtual(c.deps, { acesso: ck[COOKIE_ACESSO], renovacao: ck[COOKIE_RENOVACAO] });
  if (!r.ok) return null;
  return { id: r.valor.usuario.id, cookies: r.valor.renovada ? cookiesDaSessao(r.valor.renovada, c.caminhoCookie) : [] };
}

const NAO_AUTENTICADO = { codigo: 'nao_autenticado' } as const;

/** GET /admin/resumo */
export async function resumo(c: Contexto): Promise<Response> {
  const ator = await quemPede(c);
  if (!ator) return responderFalha(c, NAO_AUTENTICADO);
  const r = await papeis.resumo(c.deps, ator.id);
  return r.ok ? c.responder(200, r.valor satisfies RespostaResumo, ator.cookies) : responderFalha(c, r.erro, ator.cookies);
}

/** GET /admin/usuarios?busca=&pagina= */
export async function usuarios(c: Contexto): Promise<Response> {
  const ator = await quemPede(c);
  if (!ator) return responderFalha(c, NAO_AUTENTICADO);
  const q = new URL(c.req.url).searchParams;
  const entrada = Object.fromEntries(['busca', 'pagina'].filter((k) => q.has(k)).map((k) => [k, q.get(k)]));
  const r = await papeis.listarUsuarios(c.deps, ator.id, entrada);
  return r.ok ? c.responder(200, r.valor satisfies RespostaUsuarios, ator.cookies) : responderFalha(c, r.erro, ator.cookies);
}

/** POST /admin/usuarios/papel { usuarioId, papel } */
export async function trocarPapel(c: Contexto): Promise<Response> {
  const ator = await quemPede(c);
  if (!ator) return responderFalha(c, NAO_AUTENTICADO);
  const r = await comCorpo(c, (e) => papeis.trocarPapel(c.deps, ator.id, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, r.valor satisfies RespostaPapelTrocado, ator.cookies) : responderFalha(c, r.erro, ator.cookies);
}

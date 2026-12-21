import type { RespostaOk, RespostaRenovar, RespostaSessao, Tokens } from '@maluvya/contrato';
import * as contas from '../../../aplicacao/contas/index.ts';
import type { ContaLogada, DepsContas, FalhaConta, Sessao } from '../../../aplicacao/contas/index.ts';
import type { DepsPapeis } from '../../../aplicacao/papeis/index.ts';
import { COOKIE_ACESSO, COOKIE_RENOVACAO, cookiesApagados, cookiesDaSessao, lerCookies } from './cookies.ts';
import { lerJson } from './corpo.ts';
import { corpoDoErro, statusDoErro } from './resposta.ts';

/**
 * Web: sessão em cookie HttpOnly, o token nunca aparece no corpo.
 * Nativo (sem Origin): tokens no corpo, guardados pelo app no SecureStore e
 * mandados de volta no cabeçalho `Authorization: Bearer`. Cookies são ignorados.
 */
export type Modo = 'web' | 'nativo';

/** Tudo o que as rotas usam: contas e papéis. */
export type DepsApi = DepsContas & DepsPapeis;

export type Contexto = {
  req: Request;
  modo: Modo;
  deps: DepsApi;
  caminhoCookie: string;
  responder: (status: number, corpo: unknown, cookies?: string[]) => Response;
};

const OK: RespostaOk = { ok: true };
const DESLOGADO: RespostaSessao = { logado: false };

export const responderFalha = (c: Contexto, f: FalhaConta, cookies: string[] = []) =>
  c.responder(statusDoErro(f.codigo), corpoDoErro(f), cookies);

/** Lê o JSON e chama o caso de uso; corpo ruim vira `dados_invalidos` (400 ou 413). */
export async function comCorpo<T>(c: Contexto, fazer: (entrada: unknown) => Promise<T>): Promise<T | Response> {
  const corpo = await lerJson(c.req);
  if (!corpo.ok) return c.responder(corpo.erro === 'grande' ? 413 : 400, { erro: 'dados_invalidos' });
  return await fazer(corpo.valor);
}

const tokensDaSessao = (s: Sessao): Tokens => ({ acesso: s.acesso, renovacao: s.renovacao, expiraEm: s.expiraEm });

export const bearer = (req: Request): string | null => req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

function responderLogado(c: Contexto, conta: ContaLogada): Response {
  const corpo = { logado: true, email: conta.sessao.usuario.email, perfil: conta.perfil } satisfies RespostaSessao;
  return c.modo === 'web'
    ? c.responder(200, corpo, cookiesDaSessao(conta.sessao, c.caminhoCookie))
    : c.responder(200, { ...corpo, sessao: tokensDaSessao(conta.sessao) } satisfies RespostaSessao);
}

export async function cadastro(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.cadastrar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, OK) : responderFalha(c, r.erro);
}

export async function reenviar(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.reenviar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, OK) : responderFalha(c, r.erro);
}

export async function verificar(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.verificar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? responderLogado(c, r.valor) : responderFalha(c, r.erro);
}

export async function entrar(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.entrar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? responderLogado(c, r.valor) : responderFalha(c, r.erro);
}

/** Só nativo: troca o token de renovação por uma sessão nova. */
export async function renovar(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.renovar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, { sessao: tokensDaSessao(r.valor) } satisfies RespostaRenovar) : responderFalha(c, r.erro);
}

export async function sessao(c: Contexto): Promise<Response> {
  if (c.modo === 'nativo') {
    const acesso = bearer(c.req);
    if (!acesso) return c.responder(200, DESLOGADO);
    const r = await contas.sessaoAtual(c.deps, { acesso });
    if (!r.ok) return responderFalha(c, r.erro);
    return c.responder(200, { logado: true, email: r.valor.usuario.email, perfil: r.valor.perfil } satisfies RespostaSessao);
  }
  const ck = lerCookies(c.req.headers.get('cookie'));
  const r = await contas.sessaoAtual(c.deps, { acesso: ck[COOKIE_ACESSO], renovacao: ck[COOKIE_RENOVACAO] });
  if (!r.ok) {
    const tinhaCookie = Boolean(ck[COOKIE_ACESSO] || ck[COOKIE_RENOVACAO]);
    return c.responder(200, DESLOGADO, tinhaCookie ? cookiesApagados(c.caminhoCookie) : []);
  }
  const novos = r.valor.renovada ? cookiesDaSessao(r.valor.renovada, c.caminhoCookie) : [];
  return c.responder(200, { logado: true, email: r.valor.usuario.email, perfil: r.valor.perfil } satisfies RespostaSessao, novos);
}

export async function sair(c: Contexto): Promise<Response> {
  if (c.modo === 'nativo') {
    await contas.sair(c.deps, bearer(c.req));
    return c.responder(200, OK);
  }
  const ck = lerCookies(c.req.headers.get('cookie'));
  const atual = await contas.sessaoAtual(c.deps, { acesso: ck[COOKIE_ACESSO], renovacao: ck[COOKIE_RENOVACAO] });
  await contas.sair(c.deps, atual.ok ? atual.valor.acesso : null);
  return c.responder(200, { ok: true }, cookiesApagados(c.caminhoCookie));
}

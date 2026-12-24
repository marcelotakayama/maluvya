import type { RespostaDados, RespostaOk, RespostaRenovar, RespostaSessao, Tokens } from '@maluvya/contrato';
import * as contas from '../../../aplicacao/contas/index.ts';
import type { ContaLogada, DadosDaConta, DepsContas, FalhaConta, ResultadoConta, Sessao, Usuario } from '../../../aplicacao/contas/index.ts';
import type { DepsPapeis } from '../../../aplicacao/papeis/index.ts';
import type { DepsPublicacoes } from '../../../aplicacao/publicacoes/index.ts';
import type { DepsSequencias } from '../../../aplicacao/sequencias/index.ts';
import type { DepsSuporte } from '../../../aplicacao/suporte/index.ts';
import { falha, ok } from '../../../dominio/compartilhado/resultado.ts';
import { COOKIE_ACESSO, COOKIE_RENOVACAO, cookiesApagados, cookiesDaSessao, lerCookies } from './cookies.ts';
import { lerJson } from './corpo.ts';
import { corpoDoErro, statusDoErro } from './resposta.ts';

/**
 * Web: sessão em cookie HttpOnly, o token nunca aparece no corpo.
 * Nativo (sem Origin): tokens no corpo, guardados pelo app no SecureStore e
 * mandados de volta no cabeçalho `Authorization: Bearer`. Cookies são ignorados.
 */
export type Modo = 'web' | 'nativo';

/** Tudo o que as rotas usam: os contextos e o que é da própria porta. */
export type DepsApi = DepsContas &
  DepsPapeis &
  DepsSequencias &
  DepsPublicacoes &
  DepsSuporte & {
    /** Porta de Auth que repassa o IP de quem pediu. Ausente = usa `auth`. */
    authDoIp?: (ip: string) => DepsContas['auth'];
    /** O banco responde? (rota /saude) */
    bancoNoAr: () => Promise<boolean>;
  };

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
export async function comCorpo<T>(c: Contexto, fazer: (entrada: unknown) => Promise<T>, max?: number): Promise<T | Response> {
  const corpo = await lerJson(c.req, max);
  if (!corpo.ok) return c.responder(corpo.erro === 'grande' ? 413 : 400, { erro: 'dados_invalidos' });
  return await fazer(corpo.valor);
}

const tokensDaSessao = (s: Sessao): Tokens => ({ acesso: s.acesso, renovacao: s.renovacao, expiraEm: s.expiraEm });

export const bearer = (req: Request): string | null => req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

const corpoLogado = (email: string, d: DadosDaConta) =>
  ({ logado: true, email, perfil: d.perfil, aceitePendente: d.aceitePendente }) satisfies RespostaSessao;

/** Quem pede. Na web, se o token de acesso venceu, a sessão renova e os cookies novos vão junto. */
export type Ator = { usuario: Usuario; cookies: string[] };

export async function quemPede(c: Contexto): Promise<ResultadoConta<Ator>> {
  const ck = c.modo === 'web' ? lerCookies(c.req.headers.get('cookie')) : {};
  const tokens = c.modo === 'web' ? { acesso: ck[COOKIE_ACESSO], renovacao: ck[COOKIE_RENOVACAO] } : { acesso: bearer(c.req) };
  const r = await contas.sessaoAtual(c.deps, tokens);
  if (!r.ok) return falha(r.erro);
  return ok({ usuario: r.valor.usuario, cookies: r.valor.renovada ? cookiesDaSessao(r.valor.renovada, c.caminhoCookie) : [] });
}

function responderLogado(c: Contexto, conta: ContaLogada): Response {
  const corpo = corpoLogado(conta.sessao.usuario.email, conta);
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
  if (c.modo === 'nativo' && !bearer(c.req)) return c.responder(200, DESLOGADO);
  const q = await quemPede(c);
  if (q.ok) {
    return c.responder(200, corpoLogado(q.valor.usuario.email, await contas.dadosDaConta(c.deps, q.valor.usuario.id)), q.valor.cookies);
  }
  // Nativo: 401 manda o app renovar. Auth fora do ar: erro, sem mexer nos cookies.
  if (c.modo === 'nativo' || q.erro.codigo !== 'nao_autenticado') return responderFalha(c, q.erro);
  const ck = lerCookies(c.req.headers.get('cookie'));
  const tinhaCookie = Boolean(ck[COOKIE_ACESSO] || ck[COOKIE_RENOVACAO]);
  return c.responder(200, DESLOGADO, tinhaCookie ? cookiesApagados(c.caminhoCookie) : []);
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

export async function recuperar(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.recuperar(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? c.responder(200, OK) : responderFalha(c, r.erro);
}

export async function redefinir(c: Contexto): Promise<Response> {
  const r = await comCorpo(c, (e) => contas.redefinir(c.deps, e));
  if (r instanceof Response) return r;
  return r.ok ? responderLogado(c, r.valor) : responderFalha(c, r.erro);
}

/**
 * Rota com sessão e corpo: confere quem pede, chama o caso de uso e monta a resposta. Se a
 * sessão renovou no caminho, os cookies novos vão junto mesmo quando a regra recusa.
 */
const comSessao =
  <T>(
    fazer: (deps: DepsApi, usuario: Usuario, entrada: unknown) => Promise<ResultadoConta<T>>,
    responder: (c: Contexto, ator: Ator, valor: T) => Response,
    max?: number,
  ) =>
  async (c: Contexto): Promise<Response> => {
    const q = await quemPede(c);
    if (!q.ok) return responderFalha(c, q.erro);
    const r = await comCorpo(c, (e) => fazer(c.deps, q.valor.usuario, e), max);
    if (r instanceof Response) return r;
    return r.ok ? responder(c, q.valor, r.valor) : responderFalha(c, r.erro, q.valor.cookies);
  };

/** Rota com sessão e sem corpo (GET): os parâmetros da URL são a entrada. */
export const comConsulta =
  <T>(fazer: (deps: DepsApi, usuarioId: string, entrada: Record<string, string>) => Promise<ResultadoConta<T>>, corpo: (valor: T) => unknown) =>
  async (c: Contexto): Promise<Response> => {
    const q = await quemPede(c);
    if (!q.ok) return responderFalha(c, q.erro);
    const { usuario, cookies } = q.valor;
    const r = await fazer(c.deps, usuario.id, Object.fromEntries(new URL(c.req.url).searchParams));
    return r.ok ? c.responder(200, corpo(r.valor), cookies) : responderFalha(c, r.erro, cookies);
  };

/** Rota com sessão e corpo que só devolve dados (as outras usam `comSessao`, que também troca a sessão). */
export const comEnvio = <T>(
  fazer: (deps: DepsApi, usuarioId: string, entrada: unknown) => Promise<ResultadoConta<T>>,
  corpo: (valor: T) => unknown,
  max?: number,
) => comSessao((deps, usuario, entrada) => fazer(deps, usuario.id, entrada), (c, ator, valor) => c.responder(200, corpo(valor), ator.cookies), max);

const comSessaoNova = (c: Contexto, _ator: Ator, conta: ContaLogada) => responderLogado(c, conta);
const comDados = (c: Contexto, ator: Ator, d: DadosDaConta) => c.responder(200, corpoLogado(ator.usuario.email, d), ator.cookies);

export const trocarSenha = comSessao(contas.trocarSenha, comSessaoNova);
export const trocarEmail = comSessao(contas.trocarEmail, (c, ator) => c.responder(200, OK, ator.cookies));
export const confirmarEmail = comSessao(contas.confirmarEmail, comSessaoNova);
export const atualizarPerfil = comSessao(contas.atualizarPerfil, comDados);
export const aceitarDocumentos = comSessao(contas.aceitarDocumentos, comDados);
export const excluirConta = comSessao(contas.excluirConta, (c) =>
  c.responder(200, OK, c.modo === 'web' ? cookiesApagados(c.caminhoCookie) : []),
);

/** GET /contas/dados */
export async function dados(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const r = await contas.exportarDados(c.deps, q.valor.usuario);
  if (!r.ok) return responderFalha(c, r.erro, q.valor.cookies);
  return c.responder(200, { exportadoEm: new Date().toISOString(), dados: r.valor } satisfies RespostaDados, q.valor.cookies);
}

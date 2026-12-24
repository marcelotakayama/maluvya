import type { FalhaConta, ResultadoConta } from '../../../aplicacao/contas/index.ts';
import { lerJson } from './corpo.ts';
import { corpoDoErro, statusDoErro } from './resposta.ts';
import { quemPede, type Ator, type Contexto, type DepsLogado } from './sessao.ts';

// Moldes de rota: ler o pedido, conferir quem pede, chamar o caso de uso e responder.

export const responderFalha = (c: Contexto, f: FalhaConta, cookies: string[] = []) =>
  c.responder(statusDoErro(f.codigo), corpoDoErro(f), cookies);

/** Lê o JSON e chama o caso de uso; corpo ruim vira `dados_invalidos` (400 ou 413), com os `cookies` da sessão. */
export async function comCorpo<T>(
  c: Contexto,
  fazer: (entrada: unknown) => Promise<T>,
  max?: number,
  cookies: string[] = [],
): Promise<T | Response> {
  const corpo = await lerJson(c.req, max);
  if (!corpo.ok) return c.responder(corpo.erro === 'grande' ? 413 : 400, { erro: 'dados_invalidos' }, cookies);
  return await fazer(corpo.valor);
}

/**
 * Rota com sessão e corpo. Se a sessão renovou no caminho, os cookies novos vão junto mesmo
 * quando o corpo não serve ou a regra recusa: o token de renovação antigo já foi gasto.
 */
export const comSessao =
  <T>(
    fazer: (ator: Ator, entrada: unknown) => Promise<ResultadoConta<T>>,
    responder: (c: Contexto, ator: Ator, valor: T) => Response,
    max?: number,
  ) =>
  async (c: Contexto): Promise<Response> => {
    const q = await quemPede(c);
    if (!q.ok) return responderFalha(c, q.erro);
    const r = await comCorpo(c, (e) => fazer(q.valor, e), max, q.valor.cookies);
    if (r instanceof Response) return r;
    return r.ok ? responder(c, q.valor, r.valor) : responderFalha(c, r.erro, q.valor.cookies);
  };

type CasoDeUso<E, T> = (deps: DepsLogado, usuarioId: string, entrada: E) => Promise<ResultadoConta<T>>;

/** Rota com sessão e sem corpo (GET): os parâmetros da URL são a entrada. */
export const comConsulta =
  <T>(fazer: CasoDeUso<Record<string, string>, T>, corpo: (valor: T) => unknown) =>
  async (c: Contexto): Promise<Response> => {
    const q = await quemPede(c);
    if (!q.ok) return responderFalha(c, q.erro);
    const { usuario, deps, cookies } = q.valor;
    const r = await fazer(deps, usuario.id, Object.fromEntries(new URL(c.req.url).searchParams));
    return r.ok ? c.responder(200, corpo(r.valor), cookies) : responderFalha(c, r.erro, cookies);
  };

/** Rota com sessão e corpo que só devolve dados (as que trocam a sessão usam `comSessao`). */
export const comEnvio = <T>(fazer: CasoDeUso<unknown, T>, corpo: (valor: T) => unknown, max?: number) =>
  comSessao(
    (ator, entrada) => fazer(ator.deps, ator.usuario.id, entrada),
    (c, ator, valor) => c.responder(200, corpo(valor), ator.cookies),
    max,
  );

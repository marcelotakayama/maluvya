import * as contas from '../../../aplicacao/contas/index.ts';
import type { DepsContas, ResultadoConta, Usuario } from '../../../aplicacao/contas/index.ts';
import type { DepsAuditoria } from '../../../aplicacao/auditoria/portas.ts';
import type { DepsAnotacoes } from '../../../aplicacao/anotacoes/index.ts';
import type { DepsPapeis } from '../../../aplicacao/papeis/index.ts';
import type { DepsPerfis } from '../../../aplicacao/perfis/index.ts';
import type { DepsPraticas } from '../../../aplicacao/praticas/index.ts';
import type { DepsPublicacoes } from '../../../aplicacao/publicacoes/index.ts';
import type { DepsFavoritos } from '../../../aplicacao/favoritos/index.ts';
import type { DepsSequencias } from '../../../aplicacao/sequencias/index.ts';
import type { DepsSuporte } from '../../../aplicacao/suporte/index.ts';
import { falha, ok } from '../../../dominio/compartilhado/resultado.ts';
import { situacaoDoFator } from '../../../dominio/contas/regras.ts';
import { cookiesDaSessao, lerCookies, nomesDosCookies, type ConfigCookies } from './cookies.ts';

/**
 * Web: sessão em cookie HttpOnly, o token nunca aparece no corpo.
 * Nativo (sem Origin): tokens no corpo, guardados pelo app no SecureStore e
 * mandados de volta no cabeçalho `Authorization: Bearer`. Cookies são ignorados.
 */
export type Modo = 'web' | 'nativo';

/** Tudo o que as rotas usam: os contextos e o que é da própria porta. */
export type DepsApi = Omit<DepsContas, 'ip'> &
  Omit<DepsPapeis, 'segundoFator'> &
  DepsAuditoria &
  DepsSequencias &
  DepsFavoritos &
  DepsAnotacoes &
  DepsPublicacoes &
  DepsPraticas &
  DepsPerfis &
  DepsSuporte & {
    /** Porta de Auth que repassa o IP de quem pediu. Ausente = usa `auth`. */
    authDoIp?: (ip: string) => DepsContas['auth'];
    /** O banco responde? (rota /saude) */
    bancoNoAr: () => Promise<boolean>;
    /** Cabe mais um pedido deste IP? Vale para todas as rotas. */
    cabeNoLimiteGeral: (ip: string) => boolean;
  };

/** As dependências de um pedido, com a rede de onde ele veio. Só o roteador monta. */
export type DepsPedido = DepsApi & Pick<DepsContas, 'ip'>;

/** As dependências mais o que a sessão de quem pede prova. Só `quemPede` monta. */
export type DepsLogado = DepsPedido & DepsPapeis;

export type Contexto = {
  req: Request;
  modo: Modo;
  deps: DepsPedido;
  cookies: ConfigCookies;
  responder: (status: number, corpo: unknown, cookies?: string[]) => Response;
};

export const bearer = (req: Request): string | null => req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

/** Quem pede. Na web, se o token de acesso venceu, a sessão renova e os cookies novos vão junto. */
export type Ator = { usuario: Usuario; acesso: string; deps: DepsLogado; cookies: string[] };

/** Os tokens do pedido: dos cookies na web, do cabeçalho no nativo. */
export function lerTokens(c: Contexto): { acesso?: string | null; renovacao?: string | null } {
  if (c.modo === 'nativo') return { acesso: bearer(c.req) };
  const ck = lerCookies(c.req.headers.get('cookie'));
  const nomes = nomesDosCookies(c.cookies);
  return { acesso: ck[nomes.acesso], renovacao: ck[nomes.renovacao] };
}

export async function quemPede(c: Contexto): Promise<ResultadoConta<Ator>> {
  const r = await contas.sessaoAtual(c.deps, lerTokens(c));
  if (!r.ok) return falha(r.erro);
  const { usuario, acesso, renovada } = r.valor;
  return ok({
    usuario,
    acesso,
    deps: { ...c.deps, segundoFator: situacaoDoFator(usuario) === 'confirmado' },
    cookies: renovada ? cookiesDaSessao(renovada, c.cookies) : [],
  });
}

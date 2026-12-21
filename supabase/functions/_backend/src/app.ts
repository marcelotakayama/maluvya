import { lerConfig } from './config.ts';
import { criarRepoPerfis } from './contas/repo.ts';
import type { DepsContas } from './contas/tipos.ts';
import { criarRoteador } from './http/roteador.ts';
import { criarAuthGotrue } from './infra/auth-gotrue.ts';
import type { Banco } from './infra/banco.ts';
import { criarVerificadorHibp } from './infra/senhas-hibp.ts';
import { criarLimites } from './limites/index.ts';
import { criarRepoLimites } from './limites/repo.ts';

/**
 * Monta a API com as dependências reais. É o único lugar que conhece todas as peças;
 * a Edge Function só passa o ambiente, a conexão com o banco e o fetch.
 */
export function criarApi(
  env: Record<string, string | undefined>,
  externos: { sql: Banco; fetch: typeof fetch },
): (req: Request) => Promise<Response> {
  const config = lerConfig(env);
  const deps: DepsContas = {
    auth: criarAuthGotrue({ url: config.supabaseUrl, chave: config.chavePublica, fetch: externos.fetch }),
    perfis: criarRepoPerfis(externos.sql),
    limites: criarLimites(criarRepoLimites(externos.sql), config.janelaLimite),
    senhas: criarVerificadorHibp(externos.fetch),
    limiteEmail: config.limiteEmail,
  };
  return criarRoteador(deps, config);
}

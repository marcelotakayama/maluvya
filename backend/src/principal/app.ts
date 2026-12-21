import { criarRoteador } from '../adaptadores/entrada/http/roteador.ts';
import { criarAuthGotrue } from '../adaptadores/saida/gotrue.ts';
import { criarVerificadorHibp } from '../adaptadores/saida/hibp.ts';
import type { Banco } from '../adaptadores/saida/postgres/banco.ts';
import { criarRepoPapeis } from '../adaptadores/saida/postgres/repo-papeis.ts';
import { criarRepoLimites } from '../adaptadores/saida/postgres/repo-limites.ts';
import { criarRepoPerfis } from '../adaptadores/saida/postgres/repo-perfis.ts';
import type { DepsApi } from '../adaptadores/entrada/http/contas.ts';
import { criarLimites } from '../aplicacao/limites/index.ts';
import type { Config } from './config.ts';

/**
 * Raiz de composição: o único lugar que conhece todas as peças e liga cada porta ao
 * seu adaptador. Recebe de fora só o que é efeito do mundo (banco e fetch).
 */
export function criarApi(config: Config, externos: { sql: Banco; fetch: typeof fetch }): (req: Request) => Promise<Response> {
  const deps: DepsApi = {
    auth: criarAuthGotrue({ url: config.supabaseUrl, chave: config.chavePublica, fetch: externos.fetch }),
    perfis: criarRepoPerfis(externos.sql),
    limites: criarLimites(criarRepoLimites(externos.sql), config.janelaLimite),
    senhas: criarVerificadorHibp(externos.fetch),
    limiteEmail: config.limiteEmail,
    papeis: criarRepoPapeis(externos.sql),
  };
  return criarRoteador(deps, config);
}

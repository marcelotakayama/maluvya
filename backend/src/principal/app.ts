import { criarRoteador } from '../adaptadores/entrada/http/roteador.ts';
import { criarAuthGotrue } from '../adaptadores/saida/gotrue.ts';
import { criarVerificadorHibp } from '../adaptadores/saida/hibp.ts';
import { bancoNoAr, type Banco } from '../adaptadores/saida/postgres/banco.ts';
import { criarRepoPapeis } from '../adaptadores/saida/postgres/repo-papeis.ts';
import { criarRepoLimites } from '../adaptadores/saida/postgres/repo-limites.ts';
import { criarRepoPerfis } from '../adaptadores/saida/postgres/repo-perfis.ts';
import { criarRepoSequencias } from '../adaptadores/saida/postgres/repo-sequencias.ts';
import { criarRepoFavoritos } from '../adaptadores/saida/postgres/repo-favoritos.ts';
import { criarRepoAnotacoes } from '../adaptadores/saida/postgres/repo-anotacoes.ts';
import { criarRepoPublicacoes } from '../adaptadores/saida/postgres/repo-publicacoes.ts';
import { criarRepoSuporte } from '../adaptadores/saida/postgres/repo-suporte.ts';
import { criarArmazem } from '../adaptadores/saida/storage.ts';
import type { DepsApi } from '../adaptadores/entrada/http/sessao.ts';
import { criarRepoPraticas } from '../adaptadores/saida/postgres/repo-praticas.ts';
import { criarRepoPerfisPublicos } from '../adaptadores/saida/postgres/repo-perfis-publicos.ts';
import { criarRepoAuditoria } from '../adaptadores/saida/postgres/repo-auditoria.ts';
import { criarLimiteGeral } from '../aplicacao/limites/geral.ts';
import { reaproveitar } from '../aplicacao/reaproveitar.ts';
import { criarLimites } from '../aplicacao/limites/index.ts';
import { limparArquivos } from '../aplicacao/suporte/index.ts';
import type { Config } from './config.ts';

type Externos = { sql: Banco; fetch: typeof fetch };

/** Só a chave secreta chega aos arquivos: sem ela, os anexos ficam desligados. */
const armazemDe = (c: Config, { fetch }: Externos) =>
  c.chaveSecreta ? criarArmazem({ url: c.supabaseUrl, urlPublica: c.arquivosUrl, chave: c.chaveSecreta, fetch }) : null;

/** Tarefa de fundo: apaga do Storage os arquivos de anexos que saíram do banco. */
export const criarLimpeza = (config: Config, externos: Externos) => (): Promise<void> =>
  limparArquivos({ suporte: criarRepoSuporte(externos.sql), armazem: armazemDe(config, externos) });

/**
 * Raiz de composição: o único lugar que conhece todas as peças e liga cada porta ao
 * seu adaptador. Recebe de fora só o que é efeito do mundo (banco e fetch).
 */
export function criarApi(config: Config, externos: Externos): (req: Request) => Promise<Response> {
  const auth = { url: config.supabaseUrl, chave: config.chaveSecreta ?? config.chavePublica, fetch: externos.fetch };
  const deps: DepsApi = {
    auth: criarAuthGotrue(auth),
    // O Auth só aceita o IP repassado de quem usa a chave secreta.
    authDoIp: config.chaveSecreta ? (ip) => criarAuthGotrue({ ...auth, ip }) : undefined,
    cabeNoLimiteGeral: criarLimiteGeral(config.limiteGeral, 60_000),
    auditoria: criarRepoAuditoria(externos.sql),
    // /saude é pública e sem limite: muitos pedidos juntos viram uma consulta a cada 2 segundos.
    bancoNoAr: reaproveitar(() => bancoNoAr(externos.sql), 2000),
    perfis: criarRepoPerfis(externos.sql),
    limites: criarLimites(criarRepoLimites(externos.sql), config.janelaLimite),
    senhas: criarVerificadorHibp(externos.fetch),
    limiteEmail: config.limiteEmail,
    limiteConta: config.limiteConta,
    tempoDeEnvio: config.tempoDeEnvio,
    papeis: criarRepoPapeis(externos.sql),
    sequencias: criarRepoSequencias(externos.sql),
    favoritos: criarRepoFavoritos(externos.sql),
    anotacoes: criarRepoAnotacoes(externos.sql),
    praticas: criarRepoPraticas(externos.sql),
    perfisPublicos: criarRepoPerfisPublicos(externos.sql),
    publicacoes: criarRepoPublicacoes(externos.sql),
    suporte: criarRepoSuporte(externos.sql),
    armazem: armazemDe(config, externos),
  };
  return criarRoteador(deps, config);
}

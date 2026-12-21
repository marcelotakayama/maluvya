import { CABECALHO_IP_REMOTO } from '../adaptadores/entrada/http/servidor.ts';
import type { ConfigHttp } from '../adaptadores/entrada/http/roteador.ts';

/** Configuração do serviço, lida das variáveis de ambiente uma vez, na subida. */
export type Config = ConfigHttp & {
  /** Porta HTTP (0 = qualquer livre, usado nos testes). */
  porta: number;
  /** Conexão com o Postgres. */
  dbUrl: string;
  supabaseUrl: string;
  /** Chave publicável do Supabase (pública por natureza; vai no cabeçalho `apikey` do Auth). */
  chavePublica: string;
  /** Tentativas erradas de senha ou código por e-mail, por janela. */
  limiteEmail: number;
  /** Janela dos limites, em segundos. */
  janelaLimite: number;
};

type Env = Record<string, string | undefined>;

const positivo = (texto: string | undefined, padrao: number): number => {
  const n = Number(texto ?? '');
  return Number.isInteger(n) && n > 0 ? n : padrao;
};

function porta(texto: string | undefined): number {
  const n = Number(texto ?? '');
  return texto !== undefined && texto !== '' && Number.isInteger(n) && n >= 0 && n <= 65535 ? n : 4000;
}

function obrigatoria(env: Env, ...nomes: string[]): string {
  for (const nome of nomes) if (env[nome]) return env[nome];
  throw new Error(`config: falta ${nomes.join(' ou ')}`);
}

/** Falta de configuração obrigatória derruba o serviço na subida, nunca no meio de um pedido. */
export function lerConfig(env: Env): Config {
  return {
    porta: porta(env.PORT),
    dbUrl: obrigatoria(env, 'MALUVYA_DB_URL', 'DATABASE_URL'),
    supabaseUrl: obrigatoria(env, 'SUPABASE_URL').replace(/\/$/, ''),
    chavePublica: obrigatoria(env, 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'),
    origens: (env.MALUVYA_ORIGENS ?? 'http://localhost:8081')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    // A API tem endereço próprio; `/` faz o cookie valer para todas as rotas (contas, admin...).
    caminhoCookie: env.MALUVYA_CAMINHO_COOKIE ?? '/',
    cabecalhoIp: (env.MALUVYA_CABECALHO_IP ?? CABECALHO_IP_REMOTO).toLowerCase(),
    limiteIp: positivo(env.MALUVYA_LIMITE_IP, 60),
    limiteEmail: positivo(env.MALUVYA_LIMITE_EMAIL, 5),
    janelaLimite: positivo(env.MALUVYA_JANELA_LIMITE, 15 * 60),
  };
}

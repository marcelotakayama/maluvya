/** Configuração da API, lida das variáveis de ambiente uma vez, na subida. */
export type Config = {
  supabaseUrl: string;
  /** Chave publicável do Supabase (pública por natureza; vai no cabeçalho `apikey` do Auth). */
  chavePublica: string;
  /** Origens da web que podem usar a sessão por cookie. Produção: https://app.<dominio>. */
  origens: string[];
  /** Caminho público da função, para limitar os cookies a ela. */
  caminhoCookie: string;
  /** Pedidos por IP, por janela, nas rotas que falam com o Auth sem sessão. */
  limiteIp: number;
  /** Tentativas erradas de senha ou código por e-mail, por janela. */
  limiteEmail: number;
  /** Janela dos limites, em segundos. */
  janelaLimite: number;
};

type Env = Record<string, string | undefined>;

const numero = (texto: string | undefined, padrao: number): number => {
  const n = Number(texto ?? '');
  return Number.isInteger(n) && n > 0 ? n : padrao;
};

/** Falta de configuração obrigatória derruba a função na subida, nunca no meio de um pedido. */
export function lerConfig(env: Env): Config {
  const supabaseUrl = (env.SUPABASE_URL ?? '').replace(/\/$/, '');
  const chavePublica = env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY || '';
  if (!supabaseUrl) throw new Error('config: falta SUPABASE_URL');
  if (!chavePublica) throw new Error('config: falta SUPABASE_ANON_KEY ou SUPABASE_PUBLISHABLE_KEY');
  return {
    supabaseUrl,
    chavePublica,
    origens: (env.MALUVYA_ORIGENS ?? 'http://localhost:8081')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    caminhoCookie: env.MALUVYA_CAMINHO_COOKIE ?? '/functions/v1/api',
    limiteIp: numero(env.MALUVYA_LIMITE_IP, 60),
    limiteEmail: numero(env.MALUVYA_LIMITE_EMAIL, 5),
    janelaLimite: numero(env.MALUVYA_JANELA_LIMITE, 15 * 60),
  };
}

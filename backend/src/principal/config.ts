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
  /**
   * Chave secreta do Supabase (`sb_secret_...`), só no servidor. Com ela, a API repassa ao Auth o
   * IP de cada pessoa; sem ela, todos dividem os limites por IP do Auth.
   */
  chaveSecreta: string | undefined;
  /** Endereço do Supabase visto pelo celular da pessoa, para enviar e abrir anexos. Só muda em dev. */
  arquivosUrl: string;
  /** Certificado raiz (PEM) do Postgres; undefined = conexão sem conferir o certificado. */
  dbCa: string | undefined;
  /** Webhook que recebe um aviso quando a API responde erro 5xx. */
  alertaUrl: string | undefined;
  /** Pedidos por IP, por minuto, somando todas as rotas. */
  limiteGeral: number;
  /** Tentativas erradas de senha ou código por conta e rede, por janela. */
  limiteEmail: number;
  /** As mesmas tentativas, por conta, somando todas as redes. */
  limiteConta: number;
  /** Duração mínima, em ms, das respostas que mandam e-mail. */
  tempoDeEnvio: number;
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

const ehHttps = (url: string): boolean => url.startsWith('https://') && URL.canParse(url);

/**
 * Erros de configuração que em dev são normais e em produção abririam um buraco ou parariam o
 * serviço. Diz todos de uma vez, sem mostrar nenhum valor (pode ser segredo).
 */
function conferirProducao(env: Env, c: Config): void {
  const erros: string[] = [];
  if (!env.MALUVYA_ORIGENS || c.origens.length === 0 || !c.origens.every(ehHttps))
    erros.push('MALUVYA_ORIGENS precisa listar só endereços https://');
  if (!ehHttps(c.supabaseUrl)) erros.push('SUPABASE_URL precisa ser https://');
  if (!ehHttps(c.arquivosUrl)) erros.push('MALUVYA_ARQUIVOS_URL precisa ser https:// (ou ficar vazia)');
  if (!c.chaveSecreta?.startsWith('sb_secret_')) erros.push('SUPABASE_SECRET_KEY precisa ser a chave sb_secret_... do projeto');
  if (!env.MALUVYA_CABECALHO_IP) erros.push('MALUVYA_CABECALHO_IP precisa ser o cabeçalho de IP da hospedagem (ex.: fly-client-ip)');
  if (!c.dbCa) erros.push('MALUVYA_DB_CA precisa ter o certificado do banco (Supabase > Database > SSL)');
  if (c.caminhoCookie !== '/') erros.push('MALUVYA_CAMINHO_COOKIE precisa ser / (ou ficar vazio): o cookie __Host- só vale assim');
  if (erros.length) throw new Error(`config de produção:\n- ${erros.join('\n- ')}`);
}

/** Falta de configuração obrigatória derruba o serviço na subida, nunca no meio de um pedido. */
export function lerConfig(env: Env): Config {
  const config: Config = {
    porta: porta(env.PORT),
    dbUrl: obrigatoria(env, 'MALUVYA_DB_URL', 'DATABASE_URL'),
    supabaseUrl: obrigatoria(env, 'SUPABASE_URL').replace(/\/$/, ''),
    chavePublica: obrigatoria(env, 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'),
    chaveSecreta: env.SUPABASE_SECRET_KEY || undefined,
    arquivosUrl: (env.MALUVYA_ARQUIVOS_URL || obrigatoria(env, 'SUPABASE_URL')).replace(/\/$/, ''),
    // Em variável de uma linha só, as quebras vêm como \n literal.
    dbCa: env.MALUVYA_DB_CA?.replaceAll('\\n', '\n') || undefined,
    origens: (env.MALUVYA_ORIGENS ?? 'http://localhost:8081')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    // A API tem endereço próprio; `/` faz o cookie valer para todas as rotas (contas, admin...).
    caminhoCookie: env.MALUVYA_CAMINHO_COOKIE ?? '/',
    cookieHost: env.NODE_ENV === 'production',
    cabecalhoIp: (env.MALUVYA_CABECALHO_IP ?? CABECALHO_IP_REMOTO).toLowerCase(),
    limiteIp: positivo(env.MALUVYA_LIMITE_IP, 60),
    alertaUrl: env.MALUVYA_ALERTA_URL || undefined,
    limiteGeral: positivo(env.MALUVYA_LIMITE_GERAL, 300),
    limiteEmail: positivo(env.MALUVYA_LIMITE_EMAIL, 5),
    limiteConta: positivo(env.MALUVYA_LIMITE_CONTA, 50),
    tempoDeEnvio: positivo(env.MALUVYA_TEMPO_DE_ENVIO, 1500),
    janelaLimite: positivo(env.MALUVYA_JANELA_LIMITE, 15 * 60),
  };
  if (env.NODE_ENV === 'production') conferirProducao(env, config);
  return config;
}

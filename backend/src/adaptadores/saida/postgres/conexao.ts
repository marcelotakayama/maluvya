import type postgres from 'postgres';

/**
 * Opções do pool. Com o certificado raiz, a conexão é cifrada e confere com quem fala. Na porta
 * 6543 (pooler do Supabase em modo transação), consultas preparadas não funcionam.
 */
export function opcoesDoBanco(url: string, ca: string | undefined, max: number): postgres.Options<Record<string, never>> {
  return {
    max,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: ignorarAviso,
    prepare: new URL(url).port !== '6543',
    ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
  };
}

/** Avisos do Postgres (NOTICE) não vão para o log. */
export const ignorarAviso = (): void => {};

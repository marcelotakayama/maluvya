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

/** Fora desta máquina, sem o certificado raiz a senha do banco e os dados iriam sem cifra. */
export function exigirCertificado(url: string, ca: string | undefined): void {
  if (!ca && !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
    throw new Error('banco fora desta máquina: defina MALUVYA_DB_CA com o certificado (Supabase > Database > SSL)');
  }
}

/** Avisos do Postgres (NOTICE) não vão para o log. */
export const ignorarAviso = (): void => {};

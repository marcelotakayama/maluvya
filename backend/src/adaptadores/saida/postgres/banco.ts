import type postgres from 'postgres';

/** Conexão do pool ou uma transação já aberta (os testes rodam tudo dentro de uma). */
export type Banco = postgres.Sql | postgres.TransactionSql;

/** true se o banco responde a uma consulta em até `prazoMs`. */
export async function bancoNoAr(sql: Banco, prazoMs = 3000): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const prazo = new Promise<boolean>((resolver) => {
    timer = setTimeout(() => resolver(false), prazoMs);
  });
  try {
    return await Promise.race([sql`select 1`.then(() => true), prazo]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const filas = new Map<string, Promise<void>>();

/**
 * Roda `fn` numa transação, um pedido por vez para cada `chave` (a trava do Postgres vale entre
 * instâncias). Quem espera nesta instância espera sem conexão: uma rajada de uma pessoa não ocupa o
 * pool inteiro. Não chame de dentro da própria fila.
 */
export async function emFila<T>(sql: Banco, chave: string, fn: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  const anterior = filas.get(chave) ?? Promise.resolve();
  const minha = anterior.then(() =>
    (sql as postgres.Sql).begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtextextended(${chave}, 0))`;
      return fn(tx);
    }),
  );
  const acabou = () => {};
  const fim = minha.then(acabou, acabou);
  filas.set(chave, fim);
  try {
    return (await minha) as T;
  } finally {
    if (filas.get(chave) === fim) filas.delete(chave);
  }
}

/** Papel do Postgres (não confundir com o papel do usuário no app). */
export type PapelBanco = 'authenticated' | 'service_role';

/**
 * Roda `fn` numa transação com o papel do Postgres trocado, como o PostgREST faz:
 * a API conecta como `postgres`, mas cada consulta roda como `authenticated` (com
 * `auth.uid()` = usuarioId) ou `service_role`. Assim a RLS continua valendo como
 * segunda linha de defesa, mesmo que uma regra do backend falhe.
 *
 * Dentro de uma transação já aberta vira um savepoint; o papel é devolvido no fim
 * (um `set_config(..., true)` sobreviveria ao savepoint até o fim da transação externa).
 */
export async function comoPapel<T>(
  sql: Banco,
  papel: PapelBanco,
  usuarioId: string | null,
  fn: (tx: postgres.TransactionSql) => Promise<T>,
): Promise<T> {
  const claims = JSON.stringify(usuarioId ? { sub: usuarioId, role: papel } : { role: papel });
  return (await (sql as postgres.Sql).begin(async (tx) => {
    await tx`select set_config('role', ${papel}, true), set_config('request.jwt.claims', ${claims}, true)`;
    const r = await fn(tx);
    await tx`select set_config('request.jwt.claims', '', true)`;
    await tx`reset role`;
    return r;
  })) as T;
}

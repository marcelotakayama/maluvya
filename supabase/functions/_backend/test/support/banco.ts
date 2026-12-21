// Sandbox de banco, como o Ecto.Adapters.SQL.Sandbox: cada teste roda numa transação
// desfeita no fim, então os testes não deixam rastro e podem rodar em paralelo.
// Precisa do Supabase local no ar (`npm run db:start`).
import { after, it } from 'node:test';
import postgres from 'postgres';

export const URL_BANCO = process.env.MALUVYA_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

let pool: postgres.Sql | null = null;
// Registrado ao importar (nível do arquivo): fecha o pool depois do último teste do arquivo.
after(() => pool?.end());

/** Pool compartilhado pelo arquivo de teste, fechado no fim. */
export function conectar(): postgres.Sql {
  if (!pool) {
    pool = postgres(URL_BANCO, { max: 4, onnotice: () => {}, connect_timeout: 5 });
  }
  return pool;
}

/** Roda `fn` numa transação que sempre é desfeita. */
export async function naTransacao(fn: (tx: postgres.TransactionSql) => Promise<void>): Promise<void> {
  await conectar().begin(async (tx) => {
    await fn(tx);
    await tx.rollback();
  });
}

/** `it` com sandbox: o teste recebe a transação (o "DataCase" daqui). */
export const itComBanco = (nome: string, fn: (tx: postgres.TransactionSql) => Promise<void>) =>
  it(nome, () => naTransacao(fn));

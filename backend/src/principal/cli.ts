import postgres from 'postgres';
import type { SaidaCli } from '../adaptadores/entrada/cli/papel.ts';
import { opcoesDoBanco } from '../adaptadores/saida/postgres/conexao.ts';
import { criarRepoPapeis } from '../adaptadores/saida/postgres/repo-papeis.ts';
import type { DepsPapeis } from '../aplicacao/papeis/index.ts';

/** Roda um comando com o banco aberto e sai com o código dele. Coberto pelo ponta a ponta (e2e/). */
export async function rodarComando(comando: (args: string[], deps: Pick<DepsPapeis, 'papeis'>) => Promise<SaidaCli>): Promise<void> {
  const url = process.env.MALUVYA_DB_URL ?? process.env.DATABASE_URL;
  if (!url) {
    process.stderr.write('Defina MALUVYA_DB_URL (backend/.env).\n');
    process.exit(1);
  }
  const sql = postgres(url, opcoesDoBanco(url, process.env.MALUVYA_DB_CA?.replaceAll('\\n', '\n'), 1));
  try {
    const r = await comando(process.argv.slice(2), { papeis: criarRepoPapeis(sql) });
    (r.codigo === 0 ? process.stdout : process.stderr).write(`${r.mensagem}\n`);
    process.exitCode = r.codigo;
  } finally {
    await sql.end();
  }
}

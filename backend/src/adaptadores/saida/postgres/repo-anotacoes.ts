import type postgres from 'postgres';
import type { Anotacao, RepoAnotacoes } from '../../../aplicacao/anotacoes/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

/** Anotações no Postgres, sempre como o dono (`authenticated`): a RLS barra as dos outros. */
export function criarRepoAnotacoes(sql: Banco): RepoAnotacoes {
  const comoDono = <T>(usuarioId: string, fn: (tx: postgres.TransactionSql) => Promise<T>) =>
    comoPapel(sql, 'authenticated', usuarioId, fn);
  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:anotacoes:${usuarioId}`, (tx) => fn(criarRepoAnotacoes(tx))),
    async listar(usuarioId) {
      const linhas = await comoDono(
        usuarioId,
        (tx) => tx<Anotacao[]>`select pose, texto from public.anotacoes where usuario_id = ${usuarioId} order by pose`,
      );
      return [...linhas];
    },
    async outras(usuarioId, pose) {
      const [l] = await comoDono(
        usuarioId,
        (tx) => tx<{ n: number }[]>`
          select count(*)::int as n from public.anotacoes where usuario_id = ${usuarioId} and pose <> ${pose}`,
      );
      return l!.n;
    },
    async guardar(usuarioId, { pose, texto }) {
      await comoDono(
        usuarioId,
        (tx) => tx`
          insert into public.anotacoes (usuario_id, pose, texto) values (${usuarioId}, ${pose}, ${texto})
          on conflict (usuario_id, pose) do update set texto = excluded.texto`,
      );
    },
    async apagar(usuarioId, pose) {
      await comoDono(usuarioId, (tx) => tx`delete from public.anotacoes where usuario_id = ${usuarioId} and pose = ${pose}`);
    },
  };
}

import type postgres from 'postgres';
import type { RepoFavoritos } from '../../../aplicacao/favoritos/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

type Linha = { pose: string | null; pronta_id: string | null };

/** Favoritos no Postgres, sempre como o dono (`authenticated`): a RLS barra os dos outros. */
export function criarRepoFavoritos(sql: Banco): RepoFavoritos {
  const comoDono = <T>(usuarioId: string, fn: (tx: postgres.TransactionSql) => Promise<T>) =>
    comoPapel(sql, 'authenticated', usuarioId, fn);
  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:favoritos:${usuarioId}`, (tx) => fn(criarRepoFavoritos(tx))),
    async listar(usuarioId) {
      const linhas = await comoDono(
        usuarioId,
        (tx) => tx<Linha[]>`select pose, pronta_id from public.favoritos where usuario_id = ${usuarioId} order by id desc`,
      );
      return { posturas: linhas.flatMap((l) => l.pose ?? []), prontas: linhas.flatMap((l) => l.pronta_id ?? []) };
    },
    async quantos(usuarioId) {
      const [l] = await comoDono(
        usuarioId,
        (tx) => tx<{ n: number }[]>`select count(*)::int as n from public.favoritos where usuario_id = ${usuarioId}`,
      );
      return l!.n;
    },
    async prontaNoAr(id) {
      // Só a `service_role` lê as publicações.
      const linhas = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx`select 1 from public.publicacoes where id = ${id} and publicada is not null`,
      );
      return linhas.length > 0;
    },
    async marcar(usuarioId, { tipo, id }) {
      await comoDono(
        usuarioId,
        (tx) => tx`
          insert into public.favoritos (usuario_id, pose, pronta_id)
          values (${usuarioId}, ${tipo === 'postura' ? id : null}, ${tipo === 'pronta' ? id : null})
          on conflict do nothing`,
      );
    },
    async desmarcar(usuarioId, { tipo, id }) {
      await comoDono(
        usuarioId,
        (tx) => tx`
          delete from public.favoritos
          where usuario_id = ${usuarioId} and ${tipo === 'postura' ? tx`pose = ${id}` : tx`pronta_id = ${id}`}`,
      );
    },
  };
}

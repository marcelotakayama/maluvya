import type postgres from 'postgres';
import type { Pratica, RepoPraticas } from '../../../aplicacao/praticas/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

/** Histórico no Postgres, sempre como o dono (`authenticated`): a RLS barra o dos outros. */
export function criarRepoPraticas(sql: Banco): RepoPraticas {
  const comoDono = <T>(usuarioId: string, fn: (tx: postgres.TransactionSql) => Promise<T>) =>
    comoPapel(sql, 'authenticated', usuarioId, fn);
  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:praticas:${usuarioId}`, (tx) => fn(criarRepoPraticas(tx))),
    async ligado(usuarioId) {
      const [l] = await comoDono(
        usuarioId,
        (tx) => tx<{ sim: boolean }[]>`
          select coalesce((preferencias ->> 'historico')::boolean, false) as sim from public.perfis where id = ${usuarioId}`,
      );
      return l?.sim === true;
    },
    async dias(usuarioId) {
      const linhas = await comoDono(
        usuarioId,
        (tx) => tx<{ dia: string }[]>`
          select distinct dia::text as dia from public.praticas where usuario_id = ${usuarioId} order by dia desc`,
      );
      return linhas.map((l) => l.dia);
    },
    async recentes(usuarioId, quantas) {
      const linhas = await comoDono(
        usuarioId,
        (tx) => tx<Pratica[]>`
          select id, tipo, alvo, nome, dia::text as dia, segundos, posturas from public.praticas
          where usuario_id = ${usuarioId} order by praticas.dia desc, criado_em desc, id limit ${quantas}`,
      );
      return [...linhas];
    },
    async noDia(usuarioId, dia) {
      const [l] = await comoDono(
        usuarioId,
        (tx) => tx<{ n: number }[]>`
          select count(*)::int as n from public.praticas where usuario_id = ${usuarioId} and dia = ${dia}::text::date`,
      );
      return l!.n;
    },
    async guardar(usuarioId, p) {
      await comoDono(
        usuarioId,
        (tx) => tx`
          insert into public.praticas (id, usuario_id, tipo, alvo, nome, dia, segundos, posturas)
          values (${p.id}, ${usuarioId}, ${p.tipo}, ${p.alvo}, ${p.nome}, ${p.dia}::text::date, ${p.segundos}, ${p.posturas})
          on conflict do nothing`,
      );
    },
    async excluir(usuarioId, id) {
      await comoDono(usuarioId, (tx) => tx`delete from public.praticas where id = ${id} and usuario_id = ${usuarioId}`);
    },
    async limpar(usuarioId) {
      await comoDono(usuarioId, (tx) => tx`delete from public.praticas where usuario_id = ${usuarioId}`);
    },
  };
}

import type { DadosSequencia, ItemSequencia, RepoSequencias, Sequencia } from '../../../aplicacao/sequencias/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

type Linha = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null; atualizado_em: Date };

const paraSequencia = (l: Linha): Sequencia => ({
  id: l.id,
  nome: l.nome,
  itens: l.itens,
  descanso: l.descanso,
  atualizadaEm: l.atualizado_em.toISOString(),
});

/** Sequências no Postgres, sempre como o dono (`authenticated`): a RLS barra as dos outros. */
export function criarRepoSequencias(sql: Banco): RepoSequencias {
  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:sequencias:${usuarioId}`, (tx) => fn(criarRepoSequencias(tx))),
    async listar(usuarioId) {
      const linhas = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          select id, nome, itens, descanso, atualizado_em from public.sequencias
          where usuario_id = ${usuarioId} order by atualizado_em desc, id`,
      );
      return linhas.map(paraSequencia);
    },
    async alterar(usuarioId, d: DadosSequencia) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          update public.sequencias set nome = ${d.nome}, itens = ${tx.json(d.itens)}, descanso = ${d.descanso}
          where id = ${d.id} and usuario_id = ${usuarioId}
          returning id, nome, itens, descanso, atualizado_em`,
      );
      return l ? paraSequencia(l) : null;
    },
    async criar(usuarioId, d: DadosSequencia) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          insert into public.sequencias (id, usuario_id, nome, itens, descanso)
          values (${d.id}, ${usuarioId}, ${d.nome}, ${tx.json(d.itens)}, ${d.descanso})
          on conflict do nothing
          returning id, nome, itens, descanso, atualizado_em`,
      );
      return l ? paraSequencia(l) : null;
    },
    async quantas(usuarioId) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<{ n: number }[]>`select count(*)::int as n from public.sequencias where usuario_id = ${usuarioId}`,
      );
      return l!.n;
    },
    async excluir(usuarioId, id) {
      await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx`delete from public.sequencias where id = ${id} and usuario_id = ${usuarioId}`,
      );
    },
  };
}

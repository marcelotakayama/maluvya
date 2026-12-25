import type postgres from 'postgres';
import type { Compartilhada, DadosSequencia, ItemSequencia, RepoSequencias, Sequencia } from '../../../aplicacao/sequencias/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

type Linha = { id: string; nome: string; itens: ItemSequencia[]; descanso: number | null; atualizado_em: Date; link: string | null };

const paraSequencia = (l: Linha): Sequencia => ({
  id: l.id,
  nome: l.nome,
  itens: l.itens,
  descanso: l.descanso,
  atualizadaEm: l.atualizado_em.toISOString(),
  link: l.link,
});

/** Sequências no Postgres, como o dono (`authenticated`): a RLS barra as dos outros. O link é da `service_role`. */
export function criarRepoSequencias(sql: Banco): RepoSequencias {
  const colunas = (tx: postgres.TransactionSql) => tx`
    s.id, s.nome, s.itens, s.descanso, s.atualizado_em,
    (select l.codigo from public.links_sequencia l where l.sequencia_id = s.id) as link`;
  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:sequencias:${usuarioId}`, (tx) => fn(criarRepoSequencias(tx))),
    async listar(usuarioId) {
      const linhas = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          select ${colunas(tx)} from public.sequencias s
          where s.usuario_id = ${usuarioId} order by s.atualizado_em desc, s.id`,
      );
      return linhas.map(paraSequencia);
    },
    async alterar(usuarioId, d: DadosSequencia) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          update public.sequencias s set nome = ${d.nome}, itens = ${tx.json(d.itens)}, descanso = ${d.descanso}
          where s.id = ${d.id} and s.usuario_id = ${usuarioId}
          returning ${colunas(tx)}`,
      );
      return l ? paraSequencia(l) : null;
    },
    async criar(usuarioId, d: DadosSequencia) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Linha[]>`
          insert into public.sequencias as s (id, usuario_id, nome, itens, descanso)
          values (${d.id}, ${usuarioId}, ${d.nome}, ${tx.json(d.itens)}, ${d.descanso})
          on conflict do nothing
          returning ${colunas(tx)}`,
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
    async ligarLink(usuarioId, id) {
      const [l] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<{ codigo: string }[]>`
          insert into public.links_sequencia (sequencia_id)
          select id from public.sequencias where id = ${id} and usuario_id = ${usuarioId}
          on conflict (sequencia_id) do update set codigo = links_sequencia.codigo
          returning codigo`,
      );
      return l?.codigo ?? null;
    },
    async desligarLink(usuarioId, id) {
      await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx`
          delete from public.links_sequencia l using public.sequencias s
          where l.sequencia_id = ${id} and s.id = l.sequencia_id and s.usuario_id = ${usuarioId}`,
      );
    },
    async peloLink(codigo) {
      const [l] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<Compartilhada[]>`
          select s.nome, s.itens, s.descanso, p.nome as autor, q.id as "autorPerfil"
          from public.links_sequencia l
          join public.sequencias s on s.id = l.sequencia_id
          join public.perfis p on p.id = s.usuario_id and p.papel in ('professor', 'admin')
          left join public.perfis_publicos q on q.usuario_id = s.usuario_id and q.visivel and q.oculto_em is null
          where l.codigo = ${codigo}`,
      );
      return l ?? null;
    },
  };
}

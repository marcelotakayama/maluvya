import type postgres from 'postgres';
import type { DadosPublicacao, Pronta, Publicacao, RepoPublicacoes } from '../../../aplicacao/publicacoes/index.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

type Linha = Omit<Publicacao, 'noAr' | 'enviadaEm'> & { no_ar: boolean; enviada_em: Date };
type LinhaPronta = {
  id: string;
  publicada: Omit<DadosPublicacao, 'id'> & { autor?: string | null };
  publicada_em: Date;
  autor_perfil: string | null;
};

const paraPublicacao = ({ no_ar, enviada_em, ...l }: Linha): Publicacao => ({ ...l, noAr: no_ar, enviadaEm: enviada_em.toISOString() });

/** Tudo como `service_role`: a tabela não tem grant para ninguém mais (ver a migration). */
export function criarRepoPublicacoes(sql: Banco): RepoPublicacoes {
  const como = <T>(fn: (tx: postgres.TransactionSql) => Promise<T>) => comoPapel(sql, 'service_role', null, fn);
  const colunas = (tx: postgres.TransactionSql) => tx`
    p.id, p.nome, p.descricao, p.itens, p.descanso, p.status, p.versao, p.mensagem, p.enviada_em,
    p.publicada is not null as no_ar, p.autor_nome as autor`;
  const uma = async (linhas: Promise<Linha[]>) => {
    const [l] = await linhas;
    return l ? paraPublicacao(l) : null;
  };

  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:publicacoes:${usuarioId}`, (tx) => fn(criarRepoPublicacoes(tx))),
    async nomeDe(autorId) {
      const [l] = await como((tx) => tx<{ nome: string }[]>`select nome from public.perfis where id = ${autorId}`);
      return l!.nome;
    },
    async prontas() {
      const linhas = await como(
        (tx) => tx<LinhaPronta[]>`
        select p.id, p.publicada, p.publicada_em, q.id as autor_perfil from public.publicacoes p
        left join public.perfis_publicos q on q.usuario_id = p.autor_id and q.visivel and q.oculto_em is null
        where p.publicada is not null order by p.publicada_em desc, p.id limit 500`,
      );
      return linhas.map((l): Pronta => ({
        id: l.id,
        ...l.publicada,
        autor: l.publicada.autor ?? null,
        autorPerfil: l.autor_perfil,
        publicadaEm: l.publicada_em.toISOString(),
      }));
    },
    async minhas(autorId, comOficiais) {
      const linhas = await como(
        (tx) => tx<Linha[]>`
        select ${colunas(tx)} from public.publicacoes p
        where p.autor_id = ${autorId} or (${comOficiais} and p.autor_id is null) order by p.enviada_em desc, p.id`,
      );
      return linhas.map(paraPublicacao);
    },
    async paraRevisao(status) {
      // Na fila, quem espera há mais tempo vem primeiro.
      const linhas = await como(
        (tx) => tx<Linha[]>`
        select ${colunas(tx)} from public.publicacoes p
        where ${status ?? null}::text is null or p.status = ${status ?? null}
        order by p.status <> 'em_analise', case when p.status = 'em_analise' then p.enviada_em end, p.enviada_em desc, p.id limit 500`,
      );
      return linhas.map(paraPublicacao);
    },
    async donoDe(id) {
      const [l] = await como((tx) => tx<{ autor_id: string | null }[]>`select autor_id from public.publicacoes where id = ${id}`);
      return l?.autor_id;
    },
    async quantas(autorId) {
      const [l] = await como((tx) => tx<{ n: number }[]>`select count(*)::int as n from public.publicacoes where autor_id = ${autorId}`);
      return l!.n;
    },
    async emAnalise() {
      const [l] = await como((tx) => tx<{ n: number }[]>`select count(*)::int as n from public.publicacoes where status = 'em_analise'`);
      return l!.n;
    },
    async enviar({ id, nome, descricao, itens, descanso }, { autorId, autorNome, porId, noAr }) {
      const status = noAr ? 'publicada' : 'em_analise';
      const publicada = { nome, descricao, itens, descanso, autor: autorNome };
      return uma(
        como(
          (tx) => tx<Linha[]>`
        with p as (
          insert into public.publicacoes as v
            (id, autor_id, autor_nome, nome, descricao, itens, descanso, status, publicada, publicada_em, revisada_por, revisada_em)
          values (${id}, ${autorId}, ${autorNome}, ${nome}, ${descricao}, ${tx.json(itens)}, ${descanso}, ${status},
            ${noAr ? tx.json(publicada) : null}, ${noAr ? tx`now()` : null}, ${noAr ? porId : null}, ${noAr ? tx`now()` : null})
          on conflict (id) do update set
            autor_nome = excluded.autor_nome, nome = excluded.nome, descricao = excluded.descricao, itens = excluded.itens, descanso = excluded.descanso,
            status = excluded.status, versao = excluded.versao, mensagem = null, enviada_em = now(),
            publicada = coalesce(excluded.publicada, v.publicada), publicada_em = coalesce(excluded.publicada_em, v.publicada_em),
            revisada_por = excluded.revisada_por, revisada_em = excluded.revisada_em
          where v.autor_id is not distinct from excluded.autor_id
          returning *
        )
        select ${colunas(tx)} from p`,
        ),
      );
    },
    decidir: ({ id, versao, aprovar, mensagem, porId }) =>
      uma(
        como(
          (tx) => tx<Linha[]>`
        with p as (
          update public.publicacoes v set
            status = ${aprovar ? 'publicada' : 'rejeitada'}, mensagem = ${mensagem}, revisada_por = ${porId}, revisada_em = now(),
            publicada = case when ${aprovar} then jsonb_build_object(
              'nome', v.nome, 'descricao', v.descricao, 'itens', v.itens, 'descanso', v.descanso, 'autor', v.autor_nome) else v.publicada end,
            publicada_em = case when ${aprovar} then now() else v.publicada_em end
          where v.id = ${id} and v.versao = ${versao} and v.status = 'em_analise'
          returning *
        )
        select ${colunas(tx)} from p`,
        ),
      ),
    retirar: (id, mensagem, porId) =>
      uma(
        como(
          (tx) => tx<Linha[]>`
        with p as (
          update public.publicacoes set status = 'retirada', publicada = null, publicada_em = null,
            mensagem = ${mensagem}, revisada_por = ${porId}, revisada_em = now()
          where id = ${id} and publicada is not null
          returning *
        )
        select ${colunas(tx)} from p`,
        ),
      ),
    async excluir(id) {
      await como((tx) => tx`delete from public.publicacoes where id = ${id}`);
    },
  };
}

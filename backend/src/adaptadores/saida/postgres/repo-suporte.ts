import type postgres from 'postgres';
import type {
  AnexoGuardado,
  Chamado,
  ChamadoAdmin,
  ChamadoAdminAberto,
  FiltroSalvo,
  Mensagem,
  RepoSuporte,
} from '../../../aplicacao/suporte/index.ts';
import { STATUS_CHAMADO, type StatusChamado, type Situacao } from '../../../dominio/suporte/regras.ts';
import { comoPapel, emFila, type Banco } from './banco.ts';

type Tx = postgres.TransactionSql;
type Datas = { criado_em: Date; atualizado_em: Date };
type LinhaChamado = Omit<Chamado, 'criadoEm' | 'atualizadoEm' | 'numero'> & Datas & { numero: string };
type LinhaAdmin = Omit<ChamadoAdmin, 'criadoEm' | 'atualizadoEm' | 'numero'> & Datas & { numero: string };

const comDatas = <L extends Datas & { numero: string }>({ criado_em, atualizado_em, numero, ...l }: L) => ({
  ...l,
  numero: Number(numero),
  criadoEm: criado_em.toISOString(),
  atualizadoEm: atualizado_em.toISOString(),
});

const anexosDe = (tx: Tx) => tx`
  coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'tipo', a.tipo, 'tamanho', a.tamanho, 'caminho', a.caminho) order by a.nome, a.id)
    from public.anexos a where a.mensagem_id = m.id), '[]'::jsonb) as anexos`;

/** Mais que as 2 horas em que o Storage aceita um endereço de envio já entregue. */
const VIDA_DO_ENVIO = '3 hours';

/** O que a pessoa lê passa pela RLS (`authenticated`); escrita e atendimento, pela `service_role`. */
export function criarRepoSuporte(sql: Banco): RepoSuporte {
  const servico = <T>(fn: (tx: Tx) => Promise<T>) => comoPapel(sql, 'service_role', null, fn);
  const contar = async (consulta: (tx: Tx) => Promise<{ n: number }[]>) => (await servico(consulta))[0]!.n;

  const colunasAdmin = (tx: Tx) => tx`
    c.id, c.numero, c.categoria, c.assunto, c.status, c.prioridade, c.suspeito, c.sinais, c.criado_em, c.atualizado_em,
    p.nome, p.papel, public.email_de(p.id) as email, (select nome from public.perfis where id = c.responsavel_id) as responsavel`;

  return {
    emFila: (usuarioId, fn) => emFila(sql, `maluvya:suporte:${usuarioId}`, (tx) => fn(criarRepoSuporte(tx))),

    async listar(usuarioId) {
      const linhas = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<LinhaChamado[]>`
        select id, numero, categoria, assunto, status, novidade, criado_em, atualizado_em from public.chamados
        where usuario_id = ${usuarioId} order by atualizado_em desc, numero desc`,
      );
      return linhas.map(comDatas);
    },
    async ler(usuarioId, id) {
      return comoPapel(sql, 'authenticated', usuarioId, async (tx) => {
        const [c] = await tx<LinhaChamado[]>`
          select id, numero, categoria, assunto, status, novidade, criado_em, atualizado_em from public.chamados
          where id = ${id} and usuario_id = ${usuarioId}`;
        if (!c) return null;
        const mensagens = await tx<(Omit<Mensagem, 'em' | 'doAtendimento'> & { criado_em: Date; do_atendimento: boolean })[]>`
          select m.id, m.do_atendimento, m.texto, m.criado_em, ${anexosDe(tx)} from public.mensagens_chamado m
          where m.chamado_id = ${id} and not m.interna order by m.criado_em, m.id`;
        return {
          ...comDatas(c),
          mensagens: mensagens.map(({ criado_em, do_atendimento, ...m }) => ({
            ...m,
            doAtendimento: do_atendimento,
            em: criado_em.toISOString(),
          })),
        };
      });
    },
    async marcarVisto(id) {
      await servico((tx) => tx`update public.chamados set novidade = false where id = ${id}`);
    },
    async donoDe(id) {
      const [l] = await servico((tx) => tx<{ usuario_id: string }[]>`select usuario_id from public.chamados where id = ${id}`);
      return l?.usuario_id ?? null;
    },
    async situacao(usuarioId, impressao) {
      const [s] = await servico(
        (tx) => tx<Situacao[]>`
        select
          exists (select 1 from public.suporte_bloqueios b where b.usuario_id = u.id and b.ate > now()) as bloqueado,
          count(c.id) filter (where c.status in ('aberto', 'em_atendimento', 'aguardando'))::int as "emAndamento",
          count(c.id) filter (where c.criado_em > now() - interval '24 hours')::int as "ultimas24h",
          count(c.id) filter (where c.impressao = ${impressao} and c.status in ('aberto', 'em_atendimento', 'aguardando')) > 0 as repetido,
          (select count(distinct o.usuario_id)::int from public.chamados o
            where o.impressao = ${impressao} and o.usuario_id <> u.id and o.criado_em > now() - interval '7 days') as "iguaisDeOutros",
          count(c.id) filter (where c.status = 'spam' and c.criado_em > now() - interval '90 days')::int as spam,
          (extract(epoch from now() - u.criado_em) / 3600)::float8 as "horasDeConta"
        from public.perfis u left join public.chamados c on c.usuario_id = u.id
        where u.id = ${usuarioId} group by u.id`,
      );
      return { ...s! };
    },
    mensagensNaHora: (usuarioId) =>
      contar(
        (tx) => tx`select count(*)::int as n from public.mensagens_chamado
        where autor_id = ${usuarioId} and not do_atendimento and criado_em > now() - interval '1 hour'`,
      ),

    async criar(c) {
      await servico(
        (tx) => tx`
        insert into public.chamados (id, usuario_id, categoria, assunto, contexto, impressao, sinais, suspeito)
        values (${c.id}, ${c.usuarioId}, ${c.categoria}, ${c.assunto}, ${c.contexto}, ${c.impressao}, ${c.sinais}, ${c.suspeito})`,
      );
    },
    acrescentar: (m) =>
      servico(async (tx) => {
        const [nova] = await tx`
          insert into public.mensagens_chamado (id, chamado_id, autor_id, do_atendimento, interna, texto, criado_em)
          values (${m.id}, ${m.chamadoId}, ${m.autorId}, ${m.doAtendimento}, ${m.interna}, ${m.texto}, clock_timestamp())
          on conflict do nothing returning id`;
        if (nova && m.anexos.length) {
          await tx`update public.anexos set mensagem_id = ${m.id} where id in ${tx(m.anexos)} and usuario_id = ${m.autorId} and mensagem_id is null`;
        }
        return Boolean(nova);
      }),
    async alterar(id, m) {
      await servico(
        (tx) => tx`
        update public.chamados set
          status = coalesce(${m.status ?? null}, status),
          categoria = coalesce(${m.categoria ?? null}, categoria),
          prioridade = coalesce(${m.prioridade ?? null}, prioridade),
          suspeito = coalesce(${m.suspeito ?? null}::boolean, suspeito),
          novidade = coalesce(${m.novidade ?? null}::boolean, novidade),
          responsavel_id = case when ${m.responsavelId !== undefined} then ${m.responsavelId ?? null}::uuid else coalesce(responsavel_id, ${m.assumeId ?? null}::uuid) end,
          atualizado_em = case when ${m.mexeu === true} then clock_timestamp() else atualizado_em end
        where id = ${id}`,
      );
    },

    anexosNoDia: (usuarioId) =>
      contar(
        (tx) =>
          tx`select count(*)::int as n from public.anexos where usuario_id = ${usuarioId} and criado_em > now() - interval '24 hours'`,
      ),
    async guardarAnexo(usuarioId, a) {
      await servico(
        (tx) => tx`
        insert into public.anexos (id, usuario_id, caminho, nome, tipo, tamanho)
        values (${a.id}, ${usuarioId}, ${a.caminho}, ${a.nome}, ${a.tipo}, ${a.tamanho})`,
      );
    },
    async anexosLivres(usuarioId, ids) {
      const linhas = await servico(
        (tx) => tx<(Omit<AnexoGuardado, 'tamanho'> & { tamanho: string })[]>`
        select id, nome, tipo, tamanho, caminho from public.anexos
        where id in ${tx(ids)} and usuario_id = ${usuarioId} and mensagem_id is null order by nome, id`,
      );
      return linhas.map((a) => ({ ...a, tamanho: Number(a.tamanho) }));
    },
    async arquivosParaApagar(limite) {
      const linhas = await servico(
        (tx) => tx<{ caminho: string }[]>`
        select caminho from public.arquivos_a_apagar
        where apagado_em is null or criado_em < now() - ${VIDA_DO_ENVIO}::interval order by criado_em limit ${limite}`,
      );
      return linhas.map((l) => l.caminho);
    },
    async arquivosApagados(caminhos) {
      await servico(async (tx) => {
        await tx`delete from public.arquivos_a_apagar where caminho in ${tx(caminhos)} and criado_em < now() - ${VIDA_DO_ENVIO}::interval`;
        await tx`update public.arquivos_a_apagar set apagado_em = now() where caminho in ${tx(caminhos)}`;
      });
    },

    async pendentes() {
      const [l] = await servico(
        (tx) => tx<{ chamados: number; suspeitos: number }[]>`
        select count(*) filter (where status in ('aberto', 'em_atendimento'))::int as chamados,
          count(*) filter (where suspeito and status in ('aberto', 'em_atendimento', 'aguardando'))::int as suspeitos
        from public.chamados`,
      );
      return { ...l! };
    },
    async atendimento(adminId, f, limite, deslocamento) {
      const ordem = (tx: Tx) =>
        f.ordem === 'antigos'
          ? tx`c.atualizado_em, c.numero`
          : f.ordem === 'prioridade'
            ? tx`array_position(array['urgente', 'alta', 'normal', 'baixa'], c.prioridade), c.atualizado_em, c.numero`
            : tx`c.atualizado_em desc, c.numero desc`;
      const linhas = await servico(
        (tx) => tx<LinhaAdmin[]>`
        select ${colunasAdmin(tx)}
        from public.chamados c join public.perfis p on p.id = c.usuario_id
        where true
          ${f.status.length ? tx`and c.status in ${tx(f.status)}` : tx``}
          ${f.categoria.length ? tx`and c.categoria in ${tx(f.categoria)}` : tx``}
          ${f.prioridade.length ? tx`and c.prioridade in ${tx(f.prioridade)}` : tx``}
          ${f.responsavel === 'eu' ? tx`and c.responsavel_id = ${adminId}` : f.responsavel === 'ninguem' ? tx`and c.responsavel_id is null` : tx``}
          ${f.suspeitos ? tx`and c.suspeito` : tx``}
          ${f.busca ? tx`and position(lower(${f.busca.replace(/^#/, '')}) in lower(concat_ws(' ', c.numero, c.assunto, p.nome, public.email_de(p.id)))) > 0` : tx``}
        order by ${ordem(tx)} limit ${limite} offset ${deslocamento}`,
      );
      return linhas.map(comDatas);
    },
    async contagem() {
      const linhas = await servico(
        (tx) => tx<{ status: StatusChamado; n: number }[]>`select status, count(*)::int as n from public.chamados group by status`,
      );
      const porStatus = new Map(linhas.map((l) => [l.status, l.n]));
      return Object.fromEntries(STATUS_CHAMADO.map((s) => [s, porStatus.get(s) ?? 0])) as Record<StatusChamado, number>;
    },
    async lerComoAdmin(id) {
      return servico(async (tx) => {
        const [linha] = await tx<(LinhaAdmin & { contexto: string; pessoa: ChamadoAdminAberto['pessoa'] })[]>`
          select ${colunasAdmin(tx)}, c.contexto, jsonb_build_object(
            'id', p.id, 'desde', p.criado_em,
            'chamados', (select count(*) from public.chamados where usuario_id = p.id),
            'spam', (select count(*) from public.chamados where usuario_id = p.id and status = 'spam' and criado_em > now() - interval '90 days'),
            'bloqueadaAte', (select ate from public.suporte_bloqueios where usuario_id = p.id and ate > now())) as pessoa
          from public.chamados c join public.perfis p on p.id = c.usuario_id
          where c.id = ${id}`;
        if (!linha) return null;
        const mensagens = await tx<
          (Omit<ChamadoAdminAberto['mensagens'][number], 'em' | 'doAtendimento'> & { criado_em: Date; do_atendimento: boolean })[]
        >`
          select m.id, m.do_atendimento, m.interna, m.texto, m.criado_em,
            (select nome from public.perfis where id = m.autor_id) as autor, ${anexosDe(tx)}
          from public.mensagens_chamado m where m.chamado_id = ${id} order by m.criado_em, m.id`;
        return {
          ...comDatas(linha),
          mensagens: mensagens.map(({ criado_em, do_atendimento, ...m }) => ({
            ...m,
            doAtendimento: do_atendimento,
            em: criado_em.toISOString(),
          })),
        };
      });
    },
    async bloquear(usuarioId, dias, porId) {
      await servico((tx) =>
        dias === 0
          ? tx`delete from public.suporte_bloqueios where usuario_id = ${usuarioId}`
          : tx`insert into public.suporte_bloqueios (usuario_id, ate, por) values (${usuarioId}, now() + make_interval(days => ${dias}), ${porId})
              on conflict (usuario_id) do update set ate = excluded.ate, por = excluded.por, criado_em = now()`,
      );
    },
    async filtros(adminId) {
      return [
        ...(await servico(
          (tx) =>
            tx<FiltroSalvo[]>`select id, nome, filtros from public.filtros_atendimento where admin_id = ${adminId} order by criado_em, id`,
        )),
      ];
    },
    async salvarFiltro(adminId, f) {
      const linhas = await servico(
        (tx) => tx`
        insert into public.filtros_atendimento as v (id, admin_id, nome, filtros) values (${f.id}, ${adminId}, ${f.nome}, ${tx.json(f.filtros)})
        on conflict (id) do update set nome = excluded.nome, filtros = excluded.filtros where v.admin_id = excluded.admin_id returning id`,
      );
      return linhas.length > 0;
    },
    async excluirFiltro(adminId, id) {
      await servico((tx) => tx`delete from public.filtros_atendimento where id = ${id} and admin_id = ${adminId}`);
    },
  };
}

import type { MeuPerfil, PerfilPublico, RepoPerfisPublicos } from '../../../aplicacao/perfis/index.ts';
import { comoPapel, type Banco } from './banco.ts';

/** O próprio perfil é lido e gravado como o dono (a RLS confere); o dos outros, como `service_role`. */
export const criarRepoPerfisPublicos = (sql: Banco): RepoPerfisPublicos => ({
  async meu(usuarioId) {
    const [l] = await comoPapel(
      sql,
      'authenticated',
      usuarioId,
      (tx) => tx<MeuPerfil[]>`
        select id, nome, apresentacao, visivel, oculto_em is not null as oculto from public.perfis_publicos where usuario_id = ${usuarioId}`,
    );
    return l ?? null;
  },
  async salvar(usuarioId, { nome, apresentacao, visivel }) {
    const [l] = await comoPapel(
      sql,
      'authenticated',
      usuarioId,
      (tx) => tx<MeuPerfil[]>`
        insert into public.perfis_publicos (usuario_id, nome, apresentacao, visivel)
        values (${usuarioId}, ${nome}, ${apresentacao}, ${visivel})
        on conflict (usuario_id) do update set nome = excluded.nome, apresentacao = excluded.apresentacao, visivel = excluded.visivel
        returning id, nome, apresentacao, visivel, oculto_em is not null as oculto`,
    );
    return l!;
  },
  async ler(id) {
    const [l] = await comoPapel(
      sql,
      'service_role',
      null,
      (tx) => tx<PerfilPublico[]>`
        select q.id, q.nome, q.apresentacao, p.papel, q.oculto_em is not null as oculto
        from public.perfis_publicos q join public.perfis p on p.id = q.usuario_id
        where q.id = ${id} and q.visivel`,
    );
    return l ?? null;
  },
  async ocultar(id, oculto) {
    const linhas = await comoPapel(
      sql,
      'service_role',
      null,
      (tx) => tx`update public.perfis_publicos set oculto_em = ${oculto ? tx`now()` : null} where id = ${id} returning id`,
    );
    return linhas.length > 0;
  },
});

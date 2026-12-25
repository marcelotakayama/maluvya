import type { RepoPapeis, ResumoUsuarios, UsuarioListado } from '../../../aplicacao/papeis/portas.ts';
import type { Papel } from '../../../dominio/papeis/regras.ts';
import { comoPapel, type Banco } from './banco.ts';

type Linha = { id: string; email: string; nome: string; papel: Papel; criado_em: Date; confirmado: boolean };

type LinhaResumo = { total: string; alunos: string; professores: string; admins: string; novos_7_dias: string; pendentes: string };

const paraUsuario = (l: Linha): UsuarioListado => ({
  id: l.id,
  email: l.email,
  nome: l.nome,
  papel: l.papel,
  criadoEm: l.criado_em.toISOString(),
  confirmado: l.confirmado,
});

/**
 * Papéis no Postgres. O próprio papel é lido como o usuário (a RLS confere o dono); listar,
 * buscar e trocar rodam como `service_role` pelas funções da migration, que são as únicas
 * que leem auth.users e gravam a coluna `papel`.
 */
export function criarRepoPapeis(sql: Banco): RepoPapeis {
  return {
    async papelDe(usuarioId) {
      const [l] = await comoPapel(sql, 'authenticated', usuarioId, (tx) => tx<{ papel: Papel }[]>`select public.papel_atual() as papel`);
      return l?.papel ?? null;
    },
    async listar(busca, limite, deslocamento) {
      const linhas = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<Linha[]>`select * from public.listar_usuarios(${busca}, ${limite}, ${deslocamento})`,
      );
      return linhas.map(paraUsuario);
    },
    async porEmail(email) {
      const [l] = await comoPapel(sql, 'service_role', null, (tx) => tx<Linha[]>`select * from public.usuario_por_email(${email})`);
      return l ? paraUsuario(l) : null;
    },
    async resumo(): Promise<ResumoUsuarios> {
      const [l] = await comoPapel(sql, 'service_role', null, (tx) => tx<LinhaResumo[]>`select * from public.resumo_usuarios()`);
      // count() vem como bigint (texto no driver); uma linha sempre volta.
      const n = (v: string | undefined) => Number(v ?? 0);
      return {
        total: n(l?.total),
        aluno: n(l?.alunos),
        professor: n(l?.professores),
        admin: n(l?.admins),
        novos7Dias: n(l?.novos_7_dias),
        pendentes: n(l?.pendentes),
      };
    },
    async removerDuasEtapas(email) {
      const [l] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<{ achou: boolean }[]>`select public.remover_duas_etapas(${email}) as achou`,
      );
      return l!.achou;
    },
    async trocar(por, alvoId, papel) {
      try {
        const [l] = await comoPapel(
          sql,
          'service_role',
          null,
          (tx) => tx<{ anterior: Papel | null }[]>`select public.trocar_papel(${por}, ${alvoId}, ${papel}) as anterior`,
        );
        return l!.anterior;
      } catch (e) {
        const { message } = e as Error;
        if (message === 'ultimo_admin' || message === 'sem_permissao') return message;
        throw e;
      }
    },
  };
}

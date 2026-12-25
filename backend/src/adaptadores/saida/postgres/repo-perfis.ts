import type { RepoPerfis } from '../../../aplicacao/contas/portas.ts';
import type { Consentimento, Perfil, ResultadoExclusao } from '../../../dominio/contas/tipos.ts';
import { comoPapel, type Banco } from './banco.ts';

/**
 * Perfis lidos e gravados como o próprio usuário (papel `authenticated`): a RLS confere o dono.
 * Só a exclusão roda como `service_role`, pela função que apaga em auth.users.
 */
export function criarRepoPerfis(sql: Banco): RepoPerfis {
  return {
    async ler(usuarioId) {
      const linhas = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Perfil[]>`select nome, preferencias, papel from public.perfis where id = ${usuarioId}`,
      );
      return linhas[0] ?? null;
    },
    async atualizarNome(usuarioId, nome) {
      await comoPapel(sql, 'authenticated', usuarioId, (tx) => tx`update public.perfis set nome = ${nome} where id = ${usuarioId}`);
    },
    async mudarPreferencias(usuarioId, novas) {
      await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx`update public.perfis set preferencias = preferencias || ${tx.json(novas)} where id = ${usuarioId}`,
      );
    },
    async consentimentos(usuarioId) {
      const linhas = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<Consentimento[]>`select documento, versao from public.consentimentos where usuario_id = ${usuarioId} order by id`,
      );
      return [...linhas];
    },
    async registrarAceite(usuarioId, documentos) {
      await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx`
        insert into public.consentimentos ${tx(documentos, 'documento', 'versao')}
        on conflict (usuario_id, documento, versao) do nothing`,
      );
    },
    async exportar(usuarioId) {
      const [l] = await comoPapel(
        sql,
        'authenticated',
        usuarioId,
        (tx) => tx<{ dados: Record<string, unknown> | null }[]>`select public.exportar_dados() as dados`,
      );
      return l?.dados ?? null;
    },
    async excluir(usuarioId) {
      const [l] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<{ r: ResultadoExclusao }[]>`select public.excluir_conta(${usuarioId}) as r`,
      );
      return l?.r ?? 'inexistente';
    },
  };
}

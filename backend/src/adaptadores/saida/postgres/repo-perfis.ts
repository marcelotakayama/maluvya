import type { RepoPerfis } from '../../../aplicacao/contas/portas.ts';
import type { Perfil } from '../../../dominio/contas/tipos.ts';
import { comoPapel, type Banco } from './banco.ts';

/** Perfis lidos e gravados como o próprio usuário (papel `authenticated`): a RLS confere o dono. */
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
  };
}

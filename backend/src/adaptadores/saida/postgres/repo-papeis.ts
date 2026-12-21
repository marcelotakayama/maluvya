import type { RepoPapeis, UsuarioListado } from '../../../aplicacao/papeis/portas.ts';
import type { Papel } from '../../../dominio/papeis/regras.ts';
import { comoPapel, type Banco } from './banco.ts';

type Linha = { id: string; email: string; nome: string; papel: Papel; criado_em: Date };

const paraUsuario = (l: Linha): UsuarioListado => ({
  id: l.id,
  email: l.email,
  nome: l.nome,
  papel: l.papel,
  criadoEm: l.criado_em.toISOString(),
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
    async trocar(por, alvoId, papel) {
      const [l] = await comoPapel(
        sql,
        'service_role',
        null,
        (tx) => tx<{ anterior: Papel | null }[]>`select public.trocar_papel(${por}, ${alvoId}, ${papel}) as anterior`,
      );
      return l?.anterior ?? null;
    },
  };
}

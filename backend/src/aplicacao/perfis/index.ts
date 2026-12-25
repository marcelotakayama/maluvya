import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasPerfis, type MeuPerfil, type PerfilPublico } from '../../dominio/perfis/regras.ts';
import type { DepsAuditoria } from '../auditoria/portas.ts';
import { exigirPapel, type DepsPapeis } from '../papeis/index.ts';
import type { DepsPerfis } from './portas.ts';

export type * from './portas.ts';
export type { DadosPerfil, MeuPerfil, PerfilPublico } from '../../dominio/perfis/regras.ts';

export const meuPerfil = async (deps: DepsPerfis, usuarioId: string): Promise<ResultadoRegra<MeuPerfil | null>> =>
  ok(await deps.perfisPublicos.meu(usuarioId));

export async function salvarPerfil(deps: DepsPerfis, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<MeuPerfil>> {
  const v = validar(esquemasPerfis.salvar, entrada);
  return v.ok ? ok(await deps.perfisPublicos.salvar(usuarioId, v.valor)) : v;
}

/** O perfil de outra pessoa. O que um admin ocultou só outro admin vê, para poder mostrar de novo. */
export async function lerPerfil(
  deps: DepsPerfis & DepsPapeis,
  usuarioId: string,
  entrada: unknown,
): Promise<ResultadoRegra<PerfilPublico>> {
  const v = validar(esquemasPerfis.ler, entrada);
  if (!v.ok) return v;
  const p = await deps.perfisPublicos.ler(v.valor.id);
  if (!p || (p.oculto && !(await exigirPapel(deps, usuarioId, 'admin')).ok)) return falha({ codigo: 'inexistente' });
  return ok(p);
}

export async function ocultarPerfil(
  deps: DepsPerfis & DepsPapeis & DepsAuditoria,
  adminId: string,
  entrada: unknown,
): Promise<ResultadoRegra<null>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPerfis.ocultar, entrada);
  if (!v.ok) return v;
  const { id, oculto } = v.valor;
  if (!(await deps.perfisPublicos.ocultar(id, oculto))) return falha({ codigo: 'inexistente' });
  await deps.auditoria.registrar(adminId, oculto ? 'perfil_ocultado' : 'perfil_mostrado', id);
  return ok(null);
}

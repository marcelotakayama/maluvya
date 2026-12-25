import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasPapeis, podeTrocar, POR_PAGINA, temPapel, type Papel } from '../../dominio/papeis/regras.ts';
import type { DepsPapeis, ResumoUsuarios, UsuarioListado } from './portas.ts';

export type * from './portas.ts';
export type { Papel } from '../../dominio/papeis/regras.ts';

export type PaginaUsuarios = { usuarios: UsuarioListado[]; pagina: number; temMais: boolean };
export type PapelTrocado = { usuarioId: string; papel: Papel; anterior: Papel };

/**
 * Guarda das rotas: o papel de quem pede, lido do banco a cada pedido (nunca do token
 * nem do cliente), precisa alcançar `minimo`. Uma troca de papel vale na hora. Admin sem a
 * verificação em duas etapas nesta sessão não passa: a senha sozinha não abre os dados de todos.
 */
export async function exigirPapel(deps: DepsPapeis, usuarioId: string, minimo: Papel): Promise<ResultadoRegra<Papel>> {
  const papel = await deps.papeis.papelDe(usuarioId);
  if (!papel || !temPapel(papel, minimo)) return falha({ codigo: 'sem_permissao' });
  return papel === 'admin' && !deps.segundoFator ? falha({ codigo: 'segundo_fator' }) : ok(papel);
}

/** Visão geral das contas para o painel. Só admin. */
export async function resumo(deps: DepsPapeis, atorId: string): Promise<ResultadoRegra<ResumoUsuarios>> {
  const g = await exigirPapel(deps, atorId, 'admin');
  if (!g.ok) return g;
  return ok(await deps.papeis.resumo());
}

/** Usuários para a administração, com busca por e-mail. Só admin. */
export async function listarUsuarios(deps: DepsPapeis, atorId: string, entrada: unknown): Promise<ResultadoRegra<PaginaUsuarios>> {
  const g = await exigirPapel(deps, atorId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPapeis.listar, entrada);
  if (!v.ok) return v;
  const { busca, pagina } = v.valor;
  // Um a mais que a página: diz se há próxima sem contar a tabela inteira.
  const linhas = await deps.papeis.listar(busca, POR_PAGINA + 1, (pagina - 1) * POR_PAGINA);
  return ok({ usuarios: linhas.slice(0, POR_PAGINA), pagina, temMais: linhas.length > POR_PAGINA });
}

/** Troca o papel de outra pessoa. Só admin, nunca o próprio. */
export async function trocarPapel(deps: DepsPapeis, atorId: string, entrada: unknown): Promise<ResultadoRegra<PapelTrocado>> {
  const g = await exigirPapel(deps, atorId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPapeis.trocar, entrada);
  if (!v.ok) return v;
  const { usuarioId, papel } = v.valor;
  const pode = podeTrocar({ id: atorId, papel: g.valor }, usuarioId);
  if (!pode.ok) return pode;
  return trocar(deps, atorId, usuarioId, papel);
}

async function trocar(
  deps: Pick<DepsPapeis, 'papeis'>,
  por: string | null,
  usuarioId: string,
  papel: Papel,
): Promise<ResultadoRegra<PapelTrocado>> {
  const r = await deps.papeis.trocar(por, usuarioId, papel);
  if (r === null) return falha({ codigo: 'usuario_inexistente' });
  return r === 'ultimo_admin' || r === 'sem_permissao' ? falha({ codigo: r }) : ok({ usuarioId, papel, anterior: r });
}

/**
 * Troca feita pelo sistema (linha de comando, com acesso ao servidor): é como nasce o
 * primeiro admin. Não passa pela API.
 */
export async function definirPapelPeloSistema(
  deps: Pick<DepsPapeis, 'papeis'>,
  email: string,
  papel: Papel,
): Promise<ResultadoRegra<PapelTrocado & { email: string }>> {
  const u = await deps.papeis.porEmail(email);
  if (!u) return falha({ codigo: 'usuario_inexistente' });
  const r = await trocar(deps, null, u.id, papel);
  return r.ok ? ok({ ...r.valor, email: u.email }) : r;
}

/**
 * Saída de emergência para quem perdeu o aplicativo autenticador, por quem tem acesso ao servidor
 * e já confirmou quem pediu. Não passa pela API.
 */
export async function removerDuasEtapasPeloSistema(deps: Pick<DepsPapeis, 'papeis'>, email: string): Promise<ResultadoRegra<null>> {
  return (await deps.papeis.removerDuasEtapas(email)) ? ok(null) : falha({ codigo: 'usuario_inexistente' });
}

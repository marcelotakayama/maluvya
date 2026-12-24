import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { esquemas, traduzirErroAuth, validar } from '../../dominio/contas/regras.ts';
import type { NovoFator, ResultadoConta, Usuario } from '../../dominio/contas/tipos.ts';
import { confirmarFator, confirmarSenha, logada, nada, type ContaLogada } from './comum.ts';
import type { DepsContas } from './portas.ts';

// Verificação em duas etapas: além da senha, o código de um aplicativo autenticador.
// Obrigatória para usar os poderes de admin (`exigirPapel`), opcional para o resto.

/** Primeiro passo: pede a senha e devolve o segredo para cadastrar no aplicativo. Ainda não vale nada. */
export async function iniciarDuasEtapas(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<NovoFator>> {
  const v = validar(esquemas.comSenha, entrada);
  if (!v.ok) return v;
  if (usuario.fatorId) return falha({ codigo: 'desatualizado' });
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;
  const r = await deps.auth.iniciarFator(s.valor.acesso);
  await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
  if (r.ok) return r;
  console.error('duas etapas: falha ao iniciar', r.erro.codigo ?? r.erro.status);
  return falha({ codigo: traduzirErroAuth(r.erro) });
}

/**
 * Confere o código do aplicativo e sobe a sessão. Serve para ativar (com o `fatorId` que acabou
 * de ser criado) e, já ativada, para a segunda etapa do login.
 */
export async function confirmarDuasEtapas(
  deps: DepsContas,
  quem: { usuario: Usuario; acesso: string },
  entrada: unknown,
): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.confirmarDuasEtapas, entrada);
  if (!v.ok) return v;
  const fatorId = quem.usuario.fatorId ?? v.valor.fatorId;
  if (!fatorId) return falha({ codigo: 'desatualizado' });
  const r = await confirmarFator(deps, quem, fatorId, v.valor.codigo, 'codigo');
  return r.ok ? ok(await logada(deps, r.valor)) : r;
}

/** Desliga, com a senha e um código. Serve também para trocar de celular: desliga e liga de novo. */
export async function desativarDuasEtapas(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.comSenha, entrada);
  if (!v.ok) return v;
  if (!usuario.fatorId) return nada;
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;
  const r = await deps.auth.removerFator(s.valor.acesso, usuario.fatorId);
  await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
  if (r.ok) return nada;
  console.error('duas etapas: falha ao desativar', r.erro.codigo ?? r.erro.status);
  return falha({ codigo: traduzirErroAuth(r.erro) });
}

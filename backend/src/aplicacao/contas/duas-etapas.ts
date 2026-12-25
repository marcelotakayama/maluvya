import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { esquemas, traduzirErroAuth, validar } from '../../dominio/contas/regras.ts';
import type { NovoFator, ResultadoConta, Usuario } from '../../dominio/contas/tipos.ts';
import { acertou, confirmarFator, confirmarSenha, falhaDoCodigo, logada, nada, tentar, type ContaLogada } from './comum.ts';
import type { DepsContas } from './portas.ts';

// Verificação em duas etapas: além da senha, o código de um aplicativo autenticador.
// Obrigatória para usar os poderes de admin (`exigirPapel`), opcional para o resto.

/**
 * Antes de ativar, prova quem é o dono do e-mail: com as duas etapas ligadas, a recuperação de senha
 * pede o aplicativo, e quem só descobriu a senha poderia trancar o dono para fora de vez.
 */
export async function pedirCodigoDuasEtapas(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.comSenha, entrada);
  if (!v.ok) return v;
  if (usuario.fatorId) return falha({ codigo: 'desatualizado' });
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;
  await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
  if (!(await tentar(deps, 'envio', usuario.email))) return falha({ codigo: 'muitas_tentativas' });
  const r = await deps.auth.enviarCodigoAcesso(usuario.email);
  if (r.ok) return nada;
  const codigo = traduzirErroAuth(r.erro);
  if (codigo === 'falha') console.error('duas etapas: falha ao enviar o código', r.erro.codigo ?? r.erro.status);
  return falha({ codigo });
}

/** O código do e-mail é desta conta? A sessão que o Auth abre com ele não fica para trás. */
async function conferirEmail(deps: DepsContas, usuario: Usuario, codigo: string): Promise<ResultadoConta<null>> {
  if (!(await tentar(deps, 'codigo', usuario.email))) return falha({ codigo: 'muitas_tentativas' });
  const r = await deps.auth.verificarCodigo(usuario.email, codigo);
  if (!r.ok) {
    const f = falhaDoCodigo(r.erro);
    return f.erro.codigo === 'codigo_invalido'
      ? falha({ codigo: 'dados_invalidos', campos: { codigoEmail: 'Código incorreto ou vencido.' } })
      : f;
  }
  await deps.auth.encerrarSessoes(r.valor.acesso, 'local');
  await acertou(deps, 'codigo', usuario.email);
  return nada;
}

/** Com a senha e o código do e-mail, devolve o segredo para cadastrar no aplicativo. Ainda não vale nada. */
export async function iniciarDuasEtapas(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<NovoFator>> {
  const v = validar(esquemas.iniciarDuasEtapas, entrada);
  if (!v.ok) return v;
  if (usuario.fatorId) return falha({ codigo: 'desatualizado' });
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;
  const e = await conferirEmail(deps, usuario, v.valor.codigoEmail);
  if (!e.ok) {
    await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
    return e;
  }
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

import { nomeDoErro } from '../log.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { authIndisponivel, deveOcultar, esquemas, metadadosDoCadastro, traduzirErroAuth, validar } from '../../dominio/contas/regras.ts';
import type { ResultadoConta, Sessao, Usuario } from '../../dominio/contas/tipos.ts';
import { completarFator, definirSenhaComCodigo, falhaDoCodigo, logada, nada, senhaVazada, type ContaLogada } from './comum.ts';
import type { DepsContas } from './portas.ts';

// Entrar no app: cadastro, código, login, sessão e recuperação de senha.

/** Quem está logado agora. `renovada` vem preenchida quando o token de acesso precisou ser renovado. */
export type SessaoAtual = { usuario: Usuario; acesso: string; renovada: Sessao | null };

/**
 * Cadastro com e-mail e senha. A conta só vale depois do código enviado por e-mail.
 * E-mail já cadastrado recebe a mesma resposta do sucesso (sem enumeração).
 */
export async function cadastrar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.cadastro, entrada);
  if (!v.ok) return v;
  const d = v.valor;
  if (await deps.senhas.vazada(d.senha)) {
    return senhaVazada('senha');
  }
  const r = await deps.auth.cadastrar(d.email, d.senha, metadadosDoCadastro(d.nome));
  if (r.ok || deveOcultar(r.erro)) return nada;
  const codigo = traduzirErroAuth(r.erro);
  if (codigo === 'falha') console.error('cadastro: falha', r.erro.codigo ?? r.erro.status);
  return falha({ codigo });
}

/** Novo código de confirmação. Mesma resposta para e-mail existente ou não; só o limite de envio aparece. */
export async function reenviar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.reenviar, entrada);
  if (!v.ok) return v;
  const r = await deps.auth.reenviarCodigo(v.valor.email);
  if (!r.ok && !deveOcultar(r.erro) && traduzirErroAuth(r.erro) === 'muitas_tentativas') {
    return falha({ codigo: 'muitas_tentativas' });
  }
  return nada;
}

/**
 * Confirma o e-mail com o código. Quem confirma define a senha (e o nome) e as outras
 * sessões caem: cadastrar antes o e-mail de outra pessoa não dá acesso à conta dela.
 */
export async function verificar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.verificar, entrada);
  if (!v.ok) return v;
  const d = v.valor;
  if (!(await deps.limites.consumir('email', d.email, deps.limiteEmail))) return falha({ codigo: 'muitas_tentativas' });

  const r = await deps.auth.verificarCodigo(d.email, d.codigo);
  if (!r.ok) return falhaDoCodigo(r.erro);
  await deps.limites.limpar('email', d.email);
  const sessao = r.valor;

  const senha = await definirSenhaComCodigo(deps, sessao, d.senha, 'verificar');
  if (!senha.ok) return senha;

  if (d.nome) {
    try {
      await deps.perfis.atualizarNome(sessao.usuario.id, d.nome);
    } catch (e) {
      console.error('verificar: falha ao gravar o nome', nomeDoErro(e));
    }
  }
  return ok(await logada(deps, sessao));
}

/** Login com e-mail e senha. Erros de senha contam no limite por e-mail. */
export async function entrar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.entrar, entrada);
  if (!v.ok) return v;
  const d = v.valor;
  if (!(await deps.limites.consumir('email', d.email, deps.limiteEmail))) return falha({ codigo: 'muitas_tentativas' });

  const r = await deps.auth.entrarComSenha(d.email, d.senha);
  if (!r.ok) {
    const codigo = traduzirErroAuth(r.erro);
    // Senha certa de conta ainda não confirmada não é tentativa errada.
    if (codigo === 'email_nao_confirmado') await deps.limites.limpar('email', d.email);
    return falha({ codigo });
  }
  await deps.limites.limpar('email', d.email);
  return ok(await logada(deps, r.valor));
}

/**
 * Sessão a partir dos tokens guardados, renovando com o de renovação se o de acesso venceu.
 * Auth fora do ar é `falha`, nunca `nao_autenticado`: os tokens continuam bons.
 */
export async function sessaoAtual(
  deps: DepsContas,
  tokens: { acesso?: string | null; renovacao?: string | null },
): Promise<ResultadoConta<SessaoAtual>> {
  if (tokens.acesso) {
    const u = await deps.auth.usuarioDoToken(tokens.acesso);
    if (u.ok) {
      return ok({ usuario: u.valor, acesso: tokens.acesso, renovada: null });
    }
    if (authIndisponivel(u.erro)) return falha({ codigo: 'falha' });
  }
  if (tokens.renovacao) {
    const s = await deps.auth.renovar(tokens.renovacao);
    if (s.ok) {
      const { usuario, acesso } = s.valor;
      return ok({ usuario, acesso, renovada: s.valor });
    }
    if (authIndisponivel(s.erro)) return falha({ codigo: 'falha' });
  }
  return falha({ codigo: 'nao_autenticado' });
}

/** Troca o token de renovação por uma sessão nova (app nativo). */
export async function renovar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<Sessao>> {
  const v = validar(esquemas.renovar, entrada);
  if (!v.ok) return v;
  const s = await deps.auth.renovar(v.valor.renovacao);
  if (s.ok) return ok(s.valor);
  return falha({ codigo: authIndisponivel(s.erro) ? 'falha' : 'nao_autenticado' });
}

/**
 * Encerra esta sessão no servidor do Auth (o token de renovação deixa de valer).
 * Sempre dá certo para quem sai: o cliente apaga os tokens de qualquer jeito, e uma
 * falha ao revogar só fica no log (401/403 = a sessão já não valia).
 */
export async function sair(deps: DepsContas, acesso: string | null): Promise<ResultadoConta<null>> {
  if (!acesso) return nada;
  const r = await deps.auth.encerrarSessoes(acesso, 'local');
  if (!r.ok && r.erro.status !== 401 && r.erro.status !== 403) console.error('sair: falha ao revogar', r.erro.status);
  return nada;
}

// ---------------------------------------------------------------------------
// Recuperação de senha (sem sessão)
// ---------------------------------------------------------------------------

/** Manda o código de recuperação. Mesma resposta para e-mail existente ou não. */
export async function recuperar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.recuperar, entrada);
  if (!v.ok) return v;
  const r = await deps.auth.recuperarSenha(v.valor.email);
  if (r.ok || deveOcultar(r.erro)) return nada;
  if (traduzirErroAuth(r.erro) === 'muitas_tentativas') return falha({ codigo: 'muitas_tentativas' });
  console.error('recuperar: falha', r.erro.codigo ?? r.erro.status);
  return nada;
}

/** Troca a senha com o código da recuperação, derruba as outras sessões e já entra. */
export async function redefinir(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.redefinir, entrada);
  if (!v.ok) return v;
  const d = v.valor;
  // Antes de gastar o código, que só vale uma vez.
  if (await deps.senhas.vazada(d.senha)) return senhaVazada('senha');
  if (!(await deps.limites.consumir('recuperacao', d.email, deps.limiteEmail))) return falha({ codigo: 'muitas_tentativas' });

  const r = await deps.auth.verificarRecuperacao(d.email, d.codigo);
  if (!r.ok) return falhaDoCodigo(r.erro);
  await deps.limites.limpar('recuperacao', d.email);

  // Quem só tem o e-mail da pessoa não passa por cima da verificação em duas etapas.
  const s = await completarFator(deps, r.valor, d.codigoFator);
  if (!s.ok) return s;
  const senha = await definirSenhaComCodigo(deps, s.valor, d.senha, 'redefinir');
  if (!senha.ok) return senha;
  await deps.limites.limpar('email', d.email);
  return ok(await logada(deps, s.valor));
}

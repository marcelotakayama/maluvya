import { nomeDoErro } from '../log.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { deveOcultar, eraAMesmaSenha, esquemas, metadadosDoCadastro, traduzirErroAuth, validar } from '../../dominio/contas/regras.ts';
import type { Perfil, ResultadoConta, Sessao, Usuario } from '../../dominio/contas/tipos.ts';
import type { DepsContas } from './portas.ts';

export type * from '../../dominio/contas/tipos.ts';
export type * from './portas.ts';

/** Sessão nova, com o perfil de quem entrou. */
export type ContaLogada = { sessao: Sessao; perfil: Perfil | null };

/** Quem está logado agora. `renovada` vem preenchida quando o token de acesso precisou ser renovado. */
export type SessaoAtual = { usuario: Usuario; acesso: string; perfil: Perfil | null; renovada: Sessao | null };

const nada = ok(null);

/** Perfil para mostrar na tela; erro ao ler não derruba o login. */
async function perfilOuNada(deps: DepsContas, usuarioId: string): Promise<Perfil | null> {
  try {
    return await deps.perfis.ler(usuarioId);
  } catch (e) {
    console.error('perfil: falha ao ler', nomeDoErro(e));
    return null;
  }
}

/**
 * Cadastro com e-mail e senha. A conta só vale depois do código enviado por e-mail.
 * E-mail já cadastrado recebe a mesma resposta do sucesso (sem enumeração).
 */
export async function cadastrar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.cadastro, entrada);
  if (!v.ok) return v;
  const d = v.valor;
  if (await deps.senhas.vazada(d.senha)) {
    return falha({ codigo: 'senha_vazada', campos: { senha: 'Essa senha já apareceu em vazamentos de dados. Escolha outra.' } });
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
  if (!r.ok) {
    return falha({ codigo: traduzirErroAuth(r.erro) === 'muitas_tentativas' ? 'muitas_tentativas' : 'codigo_invalido' });
  }
  await deps.limites.limpar('email', d.email);
  const sessao = r.valor;

  const senha = await deps.auth.definirSenha(sessao.acesso, d.senha);
  if (!senha.ok && !eraAMesmaSenha(senha.erro)) {
    console.error('verificar: falha ao definir a senha', senha.erro.codigo ?? senha.erro.status);
    await deps.auth.encerrarSessoes(sessao.acesso, 'global');
    return falha({ codigo: 'falha' });
  }
  const outras = await deps.auth.encerrarSessoes(sessao.acesso, 'others');
  if (!outras.ok) console.error('verificar: falha ao encerrar outras sessões', outras.erro.status);

  if (d.nome) {
    try {
      await deps.perfis.atualizarNome(sessao.usuario.id, d.nome);
    } catch (e) {
      console.error('verificar: falha ao gravar o nome', nomeDoErro(e));
    }
  }
  return ok({ sessao, perfil: await perfilOuNada(deps, sessao.usuario.id) });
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
  return ok({ sessao: r.valor, perfil: await perfilOuNada(deps, r.valor.usuario.id) });
}

/** Sessão a partir dos tokens guardados, renovando com o de renovação se o de acesso venceu. */
export async function sessaoAtual(
  deps: DepsContas,
  tokens: { acesso?: string | null; renovacao?: string | null },
): Promise<ResultadoConta<SessaoAtual>> {
  if (tokens.acesso) {
    const u = await deps.auth.usuarioDoToken(tokens.acesso);
    if (u.ok) {
      return ok({ usuario: u.valor, acesso: tokens.acesso, perfil: await perfilOuNada(deps, u.valor.id), renovada: null });
    }
  }
  if (tokens.renovacao) {
    const s = await deps.auth.renovar(tokens.renovacao);
    if (s.ok) {
      const { usuario, acesso } = s.valor;
      return ok({ usuario, acesso, perfil: await perfilOuNada(deps, usuario.id), renovada: s.valor });
    }
  }
  return falha({ codigo: 'nao_autenticado' });
}

/** Troca o token de renovação por uma sessão nova (app nativo). */
export async function renovar(deps: DepsContas, entrada: unknown): Promise<ResultadoConta<Sessao>> {
  const v = validar(esquemas.renovar, entrada);
  if (!v.ok) return v;
  const s = await deps.auth.renovar(v.valor.renovacao);
  return s.ok ? ok(s.valor) : falha({ codigo: 'nao_autenticado' });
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

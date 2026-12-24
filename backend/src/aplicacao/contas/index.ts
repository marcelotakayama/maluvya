import { nomeDoErro } from '../log.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import {
  authIndisponivel,
  deveOcultar,
  DOCUMENTOS_VIGENTES,
  eraAMesmaSenha,
  esquemas,
  faltaAceite,
  metadadosDoCadastro,
  traduzirErroAuth,
  validar,
} from '../../dominio/contas/regras.ts';
import type { ErroAuth, Perfil, ResultadoConta, Sessao, Usuario } from '../../dominio/contas/tipos.ts';
import type { DepsContas } from './portas.ts';

export type * from '../../dominio/contas/tipos.ts';
export type * from './portas.ts';

/** O que a tela precisa saber de quem está logado. `aceitePendente`: os Termos ou a Política mudaram. */
export type DadosDaConta = { perfil: Perfil | null; aceitePendente: boolean };

/** Sessão nova, com os dados de quem entrou. */
export type ContaLogada = { sessao: Sessao } & DadosDaConta;

/** Quem está logado agora. `renovada` vem preenchida quando o token de acesso precisou ser renovado. */
export type SessaoAtual = { usuario: Usuario; acesso: string; renovada: Sessao | null };

const nada = ok(null);

/** Perfil e aceite para mostrar na tela; erro ao ler não derruba o login nem pede aceite à toa. */
export async function dadosDaConta(deps: DepsContas, usuarioId: string): Promise<DadosDaConta> {
  try {
    const [perfil, aceitos] = await Promise.all([deps.perfis.ler(usuarioId), deps.perfis.consentimentos(usuarioId)]);
    return { perfil, aceitePendente: faltaAceite(aceitos) };
  } catch (e) {
    console.error('perfil: falha ao ler', nomeDoErro(e));
    return { perfil: null, aceitePendente: false };
  }
}

const logada = async (deps: DepsContas, sessao: Sessao): Promise<ContaLogada> => ({
  sessao,
  ...(await dadosDaConta(deps, sessao.usuario.id)),
});

const senhaVazada = (campo: string) =>
  falha({ codigo: 'senha_vazada' as const, campos: { [campo]: 'Essa senha já apareceu em vazamentos de dados. Escolha outra.' } });

/** Falha ao conferir um código: só o limite de tentativas aparece; o resto é "código inválido". */
const falhaDoCodigo = (e: ErroAuth) =>
  falha({ codigo: traduzirErroAuth(e) === 'muitas_tentativas' ? ('muitas_tentativas' as const) : ('codigo_invalido' as const) });

/** Derruba as outras sessões da pessoa; se não der, só fica no log. */
async function encerrarOutras(deps: DepsContas, acesso: string, onde: string): Promise<void> {
  const r = await deps.auth.encerrarSessoes(acesso, 'others');
  if (!r.ok) console.error(`${onde}: falha ao encerrar outras sessões`, r.erro.status);
}

/**
 * Senha definida por quem provou ter o e-mail (código do cadastro ou da recuperação). Se não
 * der, a sessão aberta pelo código cai junto: ninguém fica logado com a senha antiga valendo.
 */
async function definirSenhaComCodigo(deps: DepsContas, sessao: Sessao, senha: string, onde: string): Promise<ResultadoConta<null>> {
  const r = await deps.auth.definirSenha(sessao.acesso, senha);
  if (!r.ok && !eraAMesmaSenha(r.erro)) {
    console.error(`${onde}: falha ao definir a senha`, r.erro.codigo ?? r.erro.status);
    await deps.auth.encerrarSessoes(sessao.acesso, 'global');
    return falha({ codigo: 'falha' });
  }
  await encerrarOutras(deps, sessao.acesso, onde);
  return nada;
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

  const senha = await definirSenhaComCodigo(deps, r.valor, d.senha, 'redefinir');
  if (!senha.ok) return senha;
  await deps.limites.limpar('email', d.email);
  return ok(await logada(deps, r.valor));
}

// ---------------------------------------------------------------------------
// Conta de quem está logado. `usuario` vem sempre da sessão, nunca do pedido.
// ---------------------------------------------------------------------------

/**
 * Pede a senha de novo antes de uma ação sensível: uma sessão esquecida aberta não basta.
 * Devolve uma sessão nova; erros contam no mesmo limite do login.
 */
async function confirmarSenha(deps: DepsContas, usuario: Usuario, senha: string, campo: string): Promise<ResultadoConta<Sessao>> {
  if (!(await deps.limites.consumir('email', usuario.email, deps.limiteEmail))) return falha({ codigo: 'muitas_tentativas' });
  const r = await deps.auth.entrarComSenha(usuario.email, senha);
  if (!r.ok) {
    const codigo = traduzirErroAuth(r.erro);
    return codigo === 'credenciais' ? falha({ codigo, campos: { [campo]: 'Senha incorreta.' } }) : falha({ codigo });
  }
  await deps.limites.limpar('email', usuario.email);
  return ok(r.valor);
}

/** Troca a senha de quem sabe a atual. Devolve uma sessão nova e derruba todas as outras. */
export async function trocarSenha(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.trocarSenha, entrada);
  if (!v.ok) return v;
  const { senhaAtual, senhaNova } = v.valor;
  if (await deps.senhas.vazada(senhaNova)) return senhaVazada('senhaNova');
  const s = await confirmarSenha(deps, usuario, senhaAtual, 'senhaAtual');
  if (!s.ok) return s;

  const r = await deps.auth.definirSenha(s.valor.acesso, senhaNova, senhaAtual);
  if (!r.ok) {
    await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
    if (eraAMesmaSenha(r.erro)) {
      return falha({ codigo: 'dados_invalidos', campos: { senhaNova: 'A senha nova precisa ser diferente da atual.' } });
    }
    console.error('trocar senha: falha', r.erro.codigo ?? r.erro.status);
    return falha({ codigo: traduzirErroAuth(r.erro) });
  }
  await encerrarOutras(deps, s.valor.acesso, 'trocar senha');
  return ok(await logada(deps, s.valor));
}

/**
 * Pede a troca de e-mail: um código vai para o endereço atual e outro para o novo. Se o novo
 * já tem conta, a resposta é a mesma e o endereço atual recebe um código sem uso: quem pediu
 * não descobre que o outro e-mail está cadastrado.
 */
export async function trocarEmail(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.trocarEmail, entrada);
  if (!v.ok) return v;
  const { novoEmail, senha } = v.valor;
  if (novoEmail === usuario.email) {
    return falha({ codigo: 'dados_invalidos', campos: { novoEmail: 'Esse já é o e-mail da sua conta.' } });
  }
  const s = await confirmarSenha(deps, usuario, senha, 'senha');
  if (!s.ok) return s;

  let r = await deps.auth.pedirTrocaEmail(s.valor.acesso, novoEmail);
  if (!r.ok && r.erro.codigo === 'email_exists') r = await deps.auth.enviarCodigoIsca(s.valor.acesso);
  // A sessão aberta só para conferir a senha não fica para trás.
  await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
  if (r.ok) return nada;
  const codigo = traduzirErroAuth(r.erro);
  if (codigo === 'falha') console.error('trocar e-mail: falha', r.erro.codigo ?? r.erro.status);
  return falha({ codigo });
}

/**
 * Conclui a troca com os dois códigos. Cada código certo vale uma vez: se só um estava certo,
 * basta corrigir o outro, porque o Auth lembra qual lado já confirmou.
 */
export async function confirmarEmail(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.confirmarEmail, entrada);
  if (!v.ok) return v;
  const { novoEmail, codigoAtual, codigoNovo } = v.valor;
  if (!(await deps.limites.consumir('email', usuario.email, deps.limiteEmail))) return falha({ codigo: 'muitas_tentativas' });

  const atual = await deps.auth.confirmarTrocaEmail(usuario.email, codigoAtual);
  const novo = await deps.auth.confirmarTrocaEmail(novoEmail, codigoNovo);
  const sessao = (novo.ok && novo.valor) || (atual.ok && atual.valor) || null;
  if (!sessao) return falhaDoCodigo(!novo.ok ? novo.erro : !atual.ok ? atual.erro : {});
  if (sessao.usuario.id !== usuario.id) {
    // Códigos válidos, mas da troca de outra conta: não vale por aqui.
    await deps.auth.encerrarSessoes(sessao.acesso, 'local');
    return falha({ codigo: 'codigo_invalido' });
  }
  await deps.limites.limpar('email', usuario.email);
  await encerrarOutras(deps, sessao.acesso, 'confirmar e-mail');
  return ok(await logada(deps, sessao));
}

export async function atualizarPerfil(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<DadosDaConta>> {
  const v = validar(esquemas.perfil, entrada);
  if (!v.ok) return v;
  await deps.perfis.atualizarNome(usuario.id, v.valor.nome);
  return ok(await dadosDaConta(deps, usuario.id));
}

/** Aceite da versão vigente dos Termos e da Política (a versão nunca vem do cliente). */
export async function aceitarDocumentos(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<DadosDaConta>> {
  const v = validar(esquemas.aceite, entrada);
  if (!v.ok) return v;
  await deps.perfis.registrarAceite(usuario.id, DOCUMENTOS_VIGENTES);
  return ok(await dadosDaConta(deps, usuario.id));
}

/** Cópia de tudo o que guardamos sobre a pessoa (LGPD). */
export async function exportarDados(deps: DepsContas, usuario: Usuario): Promise<ResultadoConta<Record<string, unknown>>> {
  const dados = await deps.perfis.exportar(usuario.id);
  return dados ? ok(dados) : falha({ codigo: 'usuario_inexistente' });
}

/** Apaga a conta e tudo o que é dela, depois de conferir a senha. Não tem volta. */
export async function excluirConta(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.excluir, entrada);
  if (!v.ok) return v;
  const s = await confirmarSenha(deps, usuario, v.valor.senha, 'senha');
  if (!s.ok) return s;
  const r = await deps.perfis.excluir(usuario.id);
  if (r === 'ultimo_admin') {
    await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
    return falha({ codigo: 'ultimo_admin' });
  }
  // 'inexistente': outro aparelho excluiu antes. O resultado que a pessoa pediu é o mesmo.
  return nada;
}

import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { DOCUMENTOS_VIGENTES, eraAMesmaSenha, esquemas, traduzirErroAuth, validar } from '../../dominio/contas/regras.ts';
import type { ResultadoConta, Usuario } from '../../dominio/contas/tipos.ts';
import {
  acertou,
  confirmarSenha,
  dadosDaConta,
  encerrarOutras,
  falhaDoCodigo,
  logada,
  nada,
  semPressa,
  senhaVazada,
  tentar,
  type ContaLogada,
  type DadosDaConta,
} from './comum.ts';
import type { DepsContas } from './portas.ts';

/** Segundos entre dois pedidos de troca de e-mail: um pouco mais que a espera do próprio Auth. */
const ESPERA_DA_TROCA = 65;

// Conta de quem está logado. `usuario` vem sempre da sessão, nunca do pedido.

/** Troca a senha de quem sabe a atual. Devolve uma sessão nova e derruba todas as outras. */
export async function trocarSenha(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<ContaLogada>> {
  const v = validar(esquemas.trocarSenha, entrada);
  if (!v.ok) return v;
  const { senhaAtual, senhaNova, codigoFator } = v.valor;
  if (await deps.senhas.vazada(senhaNova)) return senhaVazada('senhaNova');
  const s = await confirmarSenha(deps, usuario, { senha: senhaAtual, codigoFator }, 'senhaAtual');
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
 * não descobre que o outro e-mail está cadastrado. A espera entre pedidos é contada aqui, igual nos
 * dois casos: no Auth são duas contas separadas, e a diferença entregaria a resposta.
 */
export async function trocarEmail(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<null>> {
  const v = validar(esquemas.trocarEmail, entrada);
  if (!v.ok) return v;
  const { novoEmail } = v.valor;
  if (novoEmail === usuario.email) {
    return falha({ codigo: 'dados_invalidos', campos: { novoEmail: 'Esse já é o e-mail da sua conta.' } });
  }
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;

  if (!(await deps.limites.consumir('troca', usuario.id, 1, ESPERA_DA_TROCA)) || !(await tentar(deps, 'envio', novoEmail))) {
    await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
    return falha({ codigo: 'muitas_tentativas' });
  }
  const r = await semPressa(deps, async () => {
    const pedido = await deps.auth.pedirTrocaEmail(s.valor.acesso, novoEmail);
    return !pedido.ok && pedido.erro.codigo === 'email_exists' ? deps.auth.enviarCodigoIsca(s.valor.acesso) : pedido;
  });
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
  if (!(await tentar(deps, 'codigo', usuario.email))) return falha({ codigo: 'muitas_tentativas' });

  const atual = await deps.auth.confirmarTrocaEmail(usuario.email, codigoAtual);
  const novo = await deps.auth.confirmarTrocaEmail(novoEmail, codigoNovo);
  const sessao = (novo.ok && novo.valor) || (atual.ok && atual.valor) || null;
  if (!sessao) return falhaDoCodigo(!novo.ok ? novo.erro : !atual.ok ? atual.erro : {});
  if (sessao.usuario.id !== usuario.id) {
    // Códigos válidos, mas da troca de outra conta: não vale por aqui.
    await deps.auth.encerrarSessoes(sessao.acesso, 'local');
    return falha({ codigo: 'codigo_invalido' });
  }
  await acertou(deps, 'codigo', usuario.email);
  await encerrarOutras(deps, sessao.acesso, 'confirmar e-mail');
  return ok(await logada(deps, sessao));
}

export async function atualizarPerfil(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<DadosDaConta>> {
  const v = validar(esquemas.perfil, entrada);
  if (!v.ok) return v;
  await deps.perfis.atualizarNome(usuario.id, v.valor.nome);
  return ok(await dadosDaConta(deps, usuario.id));
}

/** Muda só as preferências que vieram no pedido. */
export async function mudarPreferencias(deps: DepsContas, usuario: Usuario, entrada: unknown): Promise<ResultadoConta<DadosDaConta>> {
  const v = validar(esquemas.preferencias, entrada);
  if (!v.ok) return v;
  await deps.perfis.mudarPreferencias(usuario.id, v.valor);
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
  const v = validar(esquemas.comSenha, entrada);
  if (!v.ok) return v;
  const s = await confirmarSenha(deps, usuario, v.valor, 'senha');
  if (!s.ok) return s;
  const r = await deps.perfis.excluir(usuario.id);
  if (r === 'ultimo_admin') {
    await deps.auth.encerrarSessoes(s.valor.acesso, 'local');
    return falha({ codigo: 'ultimo_admin' });
  }
  // 'inexistente': outro aparelho excluiu antes. O resultado que a pessoa pediu é o mesmo.
  return nada;
}

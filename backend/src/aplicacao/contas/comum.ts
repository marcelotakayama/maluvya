import { nomeDoErro } from '../log.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { authIndisponivel, eraAMesmaSenha, faltaAceite, situacaoDoFator, traduzirErroAuth } from '../../dominio/contas/regras.ts';
import type { ErroAuth, Perfil, ResultadoConta, Sessao, Usuario } from '../../dominio/contas/tipos.ts';
import type { TipoTentativa } from '../limites/index.ts';
import type { DepsContas } from './portas.ts';

// Peças que o acesso, a gestão da conta e a verificação em duas etapas dividem.

/** O que a tela precisa saber de quem está logado. `aceitePendente`: os Termos ou a Política mudaram. */
export type DadosDaConta = { perfil: Perfil | null; aceitePendente: boolean };

/** Sessão nova, com os dados de quem entrou. */
export type ContaLogada = { sessao: Sessao } & DadosDaConta;

export const nada = ok(null);

/** E-mails por endereço, por janela, somando todas as redes. */
const MAX_ENVIOS = 10;
/** Segundos em que o Auth ainda aceitaria o mesmo código do autenticador, com folga. */
const VIDA_DO_CODIGO = 120;

/**
 * Conta uma tentativa contra a conta `valor`. O limite curto é por conta e rede, para ninguém travar
 * a conta de outra pessoa; o da conta inteira é alto e só segura ataque espalhado por muitos IPs.
 */
export async function tentar(deps: DepsContas, tipo: TipoTentativa, valor: string): Promise<boolean> {
  const { limites, ip, limiteEmail, limiteConta } = deps;
  if (!(await limites.consumir(tipo, `${valor}|${ip}`, limiteEmail))) return false;
  return limites.consumir(`${tipo}-conta`, valor, tipo === 'envio' ? MAX_ENVIOS : limiteConta);
}

/** Acertou: as tentativas desta rede e da conta voltam a zero. */
export async function acertou(deps: DepsContas, tipo: TipoTentativa, valor: string): Promise<void> {
  await deps.limites.limpar(tipo, `${valor}|${deps.ip}`);
  await deps.limites.limpar(`${tipo}-conta`, valor);
}

/** Segura a resposta até `tempoDeEnvio`: mandar e-mail demora, e a pressa diria que a conta não existe. */
export async function semPressa<T>(deps: DepsContas, fazer: () => Promise<T>): Promise<T> {
  const [r] = await Promise.all([fazer(), new Promise((pronto) => setTimeout(pronto, deps.tempoDeEnvio))]);
  return r;
}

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

export const logada = async (deps: DepsContas, sessao: Sessao): Promise<ContaLogada> => ({
  sessao,
  ...(await dadosDaConta(deps, sessao.usuario.id)),
});

export const senhaVazada = (campo: string) =>
  falha({ codigo: 'senha_vazada' as const, campos: { [campo]: 'Essa senha já apareceu em vazamentos de dados. Escolha outra.' } });

/** Falha ao conferir um código: só o limite de tentativas aparece; o resto é "código inválido". */
export const falhaDoCodigo = (e: ErroAuth) =>
  falha({ codigo: traduzirErroAuth(e) === 'muitas_tentativas' ? ('muitas_tentativas' as const) : ('codigo_invalido' as const) });

/** Derruba as outras sessões da pessoa; se não der, só fica no log. */
export async function encerrarOutras(deps: DepsContas, acesso: string, onde: string): Promise<void> {
  const r = await deps.auth.encerrarSessoes(acesso, 'others');
  if (!r.ok) console.error(`${onde}: falha ao encerrar outras sessões`, r.erro.status);
}

/**
 * Senha definida por quem provou ter o e-mail (código do cadastro ou da recuperação). Se não
 * der, a sessão aberta pelo código cai junto: ninguém fica logado com a senha antiga valendo.
 * `trancar`: a senha antiga pode ser de quem cadastrou o e-mail antes; na falha, ela dá lugar a uma
 * sorteada, que ninguém conhece, e a pessoa entra pela recuperação de senha.
 */
export async function definirSenhaComCodigo(
  deps: DepsContas,
  sessao: Sessao,
  senha: string,
  onde: string,
  trancar = false,
): Promise<ResultadoConta<null>> {
  const r = await deps.auth.definirSenha(sessao.acesso, senha);
  if (!r.ok && !eraAMesmaSenha(r.erro)) {
    console.error(`${onde}: falha ao definir a senha`, r.erro.codigo ?? r.erro.status);
    if (trancar && !(await deps.auth.definirSenha(sessao.acesso, `${crypto.randomUUID()}Aa`)).ok) {
      console.error(`${onde}: a senha de quem cadastrou antes continua valendo`);
    }
    await deps.auth.encerrarSessoes(sessao.acesso, 'global');
    return falha({ codigo: 'falha' });
  }
  await encerrarOutras(deps, sessao.acesso, onde);
  return nada;
}

/**
 * Confere o código do autenticador. Erros contam num limite próprio. Cada código serve para uma
 * tentativa: o Auth aceitaria o mesmo de novo por mais de um minuto, para quem o viu ser digitado.
 */
export async function confirmarFator(
  deps: DepsContas,
  quem: { usuario: Usuario; acesso: string },
  fatorId: string,
  codigo: string,
  campo: string,
): Promise<ResultadoConta<Sessao>> {
  const { email } = quem.usuario;
  if (!(await tentar(deps, 'fator', email))) return falha({ codigo: 'muitas_tentativas' });
  const uso = `${fatorId}:${codigo}`;
  if (!(await deps.limites.consumir('codigo-fator', uso, 1, VIDA_DO_CODIGO))) {
    return falha({ codigo: 'dados_invalidos', campos: { [campo]: 'Esse código já foi usado. Espere o próximo aparecer no aplicativo.' } });
  }
  const r = await deps.auth.verificarFator(quem.acesso, fatorId, codigo);
  if (!r.ok) {
    if (authIndisponivel(r.erro)) {
      // O Auth não chegou a conferir: o código continua bom.
      await deps.limites.limpar('codigo-fator', uso);
      return falha({ codigo: traduzirErroAuth(r.erro) });
    }
    return falha({ codigo: 'dados_invalidos', campos: { [campo]: 'Código incorreto ou vencido. Use o que aparece agora no aplicativo.' } });
  }
  await acertou(deps, 'fator', email);
  return ok(r.valor);
}

/**
 * Sessão aberta só com a senha (ou o código do e-mail), numa conta com duas etapas: exige também
 * o código do aplicativo. Sem ele, a sessão cai. Sem duas etapas, segue como está.
 */
export async function completarFator(deps: DepsContas, sessao: Sessao, codigo: string | undefined): Promise<ResultadoConta<Sessao>> {
  const { usuario, acesso } = sessao;
  if (!usuario.fatorId || situacaoDoFator(usuario) === 'confirmado') return ok(sessao);
  const r = codigo
    ? await confirmarFator(deps, sessao, usuario.fatorId, codigo, 'codigoFator')
    : falha({ codigo: 'dados_invalidos' as const, campos: { codigoFator: 'Informe o código do aplicativo autenticador.' } });
  if (!r.ok) await deps.auth.encerrarSessoes(acesso, 'local');
  return r;
}

/**
 * Pede a senha de novo antes de uma ação sensível: uma sessão esquecida aberta não basta.
 * Quem tem
 * duas etapas informa também o código do aplicativo. Devolve uma sessão nova; erros de senha
 * contam no mesmo limite do login.
 */
export async function confirmarSenha(
  deps: DepsContas,
  usuario: Usuario,
  d: { senha: string; codigoFator?: string },
  campo: string,
): Promise<ResultadoConta<Sessao>> {
  if (!(await tentar(deps, 'email', usuario.email))) return falha({ codigo: 'muitas_tentativas' });
  const r = await deps.auth.entrarComSenha(usuario.email, d.senha);
  if (!r.ok) {
    const codigo = traduzirErroAuth(r.erro);
    return codigo === 'credenciais' ? falha({ codigo, campos: { [campo]: 'Senha incorreta.' } }) : falha({ codigo });
  }
  await acertou(deps, 'email', usuario.email);
  return completarFator(deps, r.valor, d.codigoFator);
}

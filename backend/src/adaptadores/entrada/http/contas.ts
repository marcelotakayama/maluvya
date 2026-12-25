import type { RespostaDados, RespostaDuasEtapas, RespostaOk, RespostaRenovar, RespostaSessao, Tokens } from '@maluvya/contrato';
import * as contas from '../../../aplicacao/contas/index.ts';
import type { ContaLogada, DadosDaConta, DepsContas, ResultadoConta, Sessao, Usuario } from '../../../aplicacao/contas/index.ts';
import { situacaoDoFator } from '../../../dominio/contas/regras.ts';
import { cookiesApagados, cookiesDaSessao } from './cookies.ts';
import { lerJson } from './corpo.ts';
import { comCorpo, comSessao, responderFalha } from './rota.ts';
import { bearer, lerTokens, quemPede, type Ator, type Contexto } from './sessao.ts';

const OK: RespostaOk = { ok: true };
const DESLOGADO: RespostaSessao = { logado: false };

const tokensDaSessao = (s: Sessao): Tokens => ({ acesso: s.acesso, renovacao: s.renovacao, expiraEm: s.expiraEm });

const corpoLogado = (u: Usuario, d: DadosDaConta) =>
  ({
    logado: true,
    email: u.email,
    perfil: d.perfil,
    aceitePendente: d.aceitePendente,
    duasEtapas: situacaoDoFator(u),
  }) satisfies RespostaSessao;

function responderLogado(c: Contexto, conta: ContaLogada): Response {
  const corpo = corpoLogado(conta.sessao.usuario, conta);
  return c.modo === 'web'
    ? c.responder(200, corpo, cookiesDaSessao(conta.sessao, c.cookies))
    : c.responder(200, { ...corpo, sessao: tokensDaSessao(conta.sessao) } satisfies RespostaSessao);
}

/** Rota sem sessão: lê o corpo, chama o caso de uso e responde. */
const semSessao =
  <T>(fazer: (deps: DepsContas, entrada: unknown) => Promise<ResultadoConta<T>>, responder: (c: Contexto, valor: T) => Response) =>
  async (c: Contexto): Promise<Response> => {
    const r = await comCorpo(c, (e) => fazer(c.deps, e));
    if (r instanceof Response) return r;
    return r.ok ? responder(c, r.valor) : responderFalha(c, r.erro);
  };

const feito = (c: Contexto) => c.responder(200, OK);

export const cadastro = semSessao(contas.cadastrar, feito);
export const reenviar = semSessao(contas.reenviar, feito);
export const verificar = semSessao(contas.verificar, responderLogado);
export const entrar = semSessao(contas.entrar, responderLogado);
export const recuperar = semSessao(contas.recuperar, feito);
export const redefinir = semSessao(contas.redefinir, responderLogado);
/** Só nativo: troca o token de renovação por uma sessão nova. */
export const renovar = semSessao(contas.renovar, (c, s) => c.responder(200, { sessao: tokensDaSessao(s) } satisfies RespostaRenovar));

export async function sessao(c: Contexto): Promise<Response> {
  if (c.modo === 'nativo' && !bearer(c.req)) return c.responder(200, DESLOGADO);
  const q = await quemPede(c);
  if (q.ok) {
    const { usuario, cookies } = q.valor;
    return c.responder(200, corpoLogado(usuario, await contas.dadosDaConta(c.deps, usuario.id)), cookies);
  }
  // Nativo: 401 manda o app renovar. Auth fora do ar: erro, sem mexer nos cookies.
  if (c.modo === 'nativo' || q.erro.codigo !== 'nao_autenticado') return responderFalha(c, q.erro);
  const { acesso, renovacao } = lerTokens(c);
  return c.responder(200, DESLOGADO, acesso || renovacao ? cookiesApagados(c.cookies) : []);
}

export async function sair(c: Contexto): Promise<Response> {
  if (c.modo === 'nativo') {
    const corpo = await lerJson(c.req);
    const { renovacao } = ((corpo.ok ? corpo.valor : null) as { renovacao?: unknown }) ?? {};
    await contas.sair(c.deps, { acesso: bearer(c.req), renovacao: typeof renovacao === 'string' ? renovacao : null });
    return feito(c);
  }
  await contas.sair(c.deps, lerTokens(c));
  return c.responder(200, OK, cookiesApagados(c.cookies));
}

/** Caso de uso que age na conta de quem pede. */
const daConta =
  <T>(fazer: (deps: DepsContas, usuario: Usuario, entrada: unknown) => Promise<ResultadoConta<T>>) =>
  (ator: Ator, entrada: unknown) =>
    fazer(ator.deps, ator.usuario, entrada);

const comSessaoNova = (c: Contexto, _ator: Ator, conta: ContaLogada) => responderLogado(c, conta);
const comDados = (c: Contexto, ator: Ator, d: DadosDaConta) => c.responder(200, corpoLogado(ator.usuario, d), ator.cookies);
const comOk = (c: Contexto, ator: Ator) => c.responder(200, OK, ator.cookies);

export const trocarSenha = comSessao(daConta(contas.trocarSenha), comSessaoNova);
export const trocarEmail = comSessao(daConta(contas.trocarEmail), comOk);
export const confirmarEmail = comSessao(daConta(contas.confirmarEmail), comSessaoNova);
export const atualizarPerfil = comSessao(daConta(contas.atualizarPerfil), comDados);
export const mudarPreferencias = comSessao(daConta(contas.mudarPreferencias), comDados);
export const aceitarDocumentos = comSessao(daConta(contas.aceitarDocumentos), comDados);
export const excluirConta = comSessao(daConta(contas.excluirConta), (c) =>
  c.responder(200, OK, c.modo === 'web' ? cookiesApagados(c.cookies) : []),
);

// Verificação em duas etapas
export const codigoDuasEtapas = comSessao(daConta(contas.pedirCodigoDuasEtapas), comOk);
export const iniciarDuasEtapas = comSessao(daConta(contas.iniciarDuasEtapas), (c, ator, f) =>
  c.responder(200, f satisfies RespostaDuasEtapas, ator.cookies),
);
export const confirmarDuasEtapas = comSessao((ator, e) => contas.confirmarDuasEtapas(ator.deps, ator, e), comSessaoNova);
export const desativarDuasEtapas = comSessao(daConta(contas.desativarDuasEtapas), comOk);

/** GET /contas/dados */
export async function dados(c: Contexto): Promise<Response> {
  const q = await quemPede(c);
  if (!q.ok) return responderFalha(c, q.erro);
  const r = await contas.exportarDados(c.deps, q.valor.usuario);
  if (!r.ok) return responderFalha(c, r.erro, q.valor.cookies);
  return c.responder(200, { exportadoEm: new Date().toISOString(), dados: r.valor } satisfies RespostaDados, q.valor.cookies);
}

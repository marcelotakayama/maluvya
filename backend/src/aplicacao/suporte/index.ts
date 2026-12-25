import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import {
  BYTES_DO_COMECO,
  CHAMADOS_POR_PAGINA,
  conteudoConfere,
  DIAS_DE_BLOQUEIO,
  ehSuspeito,
  emAndamento,
  esquemasSuporte,
  impressaoDoTexto,
  maxAbertos,
  MAX_ANEXOS_DIA,
  MAX_FILTROS,
  MAX_MENSAGENS_HORA,
  motivoParaRecusar,
  sinaisDeAbuso,
  SPAM_PARA_BLOQUEAR,
  statusAposResposta,
  TIPOS_ANEXO,
  type StatusChamado,
} from '../../dominio/suporte/regras.ts';
import { nomeDoErro } from '../log.ts';
import type { DepsAuditoria } from '../auditoria/portas.ts';
import { exigirPapel, type DepsPapeis } from '../papeis/index.ts';
import type {
  AnexoGuardado,
  Chamado,
  ChamadoAberto,
  ChamadoAdmin,
  ChamadoAdminAberto,
  DepsSuporte,
  FiltroSalvo,
  Mensagem,
} from './portas.ts';

export type * from './portas.ts';

/** Quem escreve: o papel muda quantos chamados cabem. */
type DepsPessoa = DepsSuporte & Pick<DepsPapeis, 'papeis'>;
const papelDe = async (deps: DepsPessoa, usuarioId: string) => (await deps.papeis.papelDe(usuarioId)) ?? 'aluno';

type DepsAdmin = DepsSuporte & DepsPapeis & DepsAuditoria;

/** Anexo com o endereço temporário para abrir. */
export type AnexoAberto = Omit<AnexoGuardado, 'caminho'> & { url: string | null };
type ComLinks<C extends { mensagens: Mensagem[] }> = Omit<C, 'mensagens'> & {
  mensagens: (Omit<C['mensagens'][number], 'anexos'> & { anexos: AnexoAberto[] })[];
};
/** Como a pessoa vê: spam aparece como encerrado, sem acusar ninguém. */
type Visivel<C extends Chamado> = Omit<C, 'status'> & { status: Exclude<StatusChamado, 'spam'> };
export type ChamadoVisivel = Visivel<Chamado>;
export type ChamadoDaPessoa = Visivel<ComLinks<ChamadoAberto>>;
export type ChamadoNoAtendimento = ComLinks<ChamadoAdminAberto>;

const visivel = <C extends Chamado>(c: C): Visivel<C> => ({ ...c, status: c.status === 'spam' ? 'encerrado' : c.status });

async function comLinks<C extends { mensagens: Mensagem[] }>(deps: DepsSuporte, c: C): Promise<ComLinks<C>> {
  const caminhos = c.mensagens.flatMap((m) => m.anexos.map((a) => a.caminho));
  const urls = caminhos.length && deps.armazem ? await deps.armazem.links(caminhos) : [];
  const urlDe = new Map(caminhos.map((caminho, i) => [caminho, urls[i] ?? null]));
  const mensagens = c.mensagens.map((m) => ({
    ...m,
    anexos: m.anexos.map(({ caminho, ...a }) => ({ ...a, url: urlDe.get(caminho)! })),
  }));
  return { ...c, mensagens } as unknown as ComLinks<C>;
}

// ---------------------------------------------------------------------------
// Da pessoa
// ---------------------------------------------------------------------------
export const listarChamados = async (deps: DepsSuporte, usuarioId: string): Promise<ResultadoRegra<ChamadoVisivel[]>> =>
  ok((await deps.suporte.listar(usuarioId)).map(visivel));

async function daPessoa(deps: DepsSuporte, usuarioId: string, id: string): Promise<ResultadoRegra<ChamadoDaPessoa>> {
  const c = await deps.suporte.ler(usuarioId, id);
  return c ? ok(visivel(await comLinks(deps, c))) : falha({ codigo: 'inexistente' });
}

/** Abrir o chamado apaga o aviso de resposta nova. */
export async function lerChamado(deps: DepsSuporte, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoDaPessoa>> {
  const v = validar(esquemasSuporte.comId, entrada);
  if (!v.ok) return v;
  const r = await daPessoa(deps, usuarioId, v.valor.id);
  if (r.ok && r.valor.novidade) await deps.suporte.marcarVisto(v.valor.id);
  return r;
}

/** Reserva um anexo e devolve o endereço para enviar o arquivo direto ao Storage. */
export async function prepararAnexo(
  deps: DepsSuporte,
  usuarioId: string,
  entrada: unknown,
): Promise<ResultadoRegra<{ id: string; url: string }>> {
  const v = validar(esquemasSuporte.anexo, entrada);
  if (!v.ok) return v;
  if (!deps.armazem) return falha({ codigo: 'anexos_indisponiveis' });
  const id = crypto.randomUUID();
  // O caminho é outro sorteio, sem nada da pessoa: o id aparece na tela, o caminho não.
  const caminho = crypto.randomUUID();
  const recusa = await deps.suporte.emFila(usuarioId, async (repo) => {
    if ((await repo.situacao(usuarioId, '')).bloqueado) return 'suporte_bloqueado' as const;
    if ((await repo.anexosNoDia(usuarioId)) >= MAX_ANEXOS_DIA) return 'limite_anexos' as const;
    await repo.guardarAnexo(usuarioId, { id, caminho, ...v.valor });
    return null;
  });
  if (recusa) return falha({ codigo: recusa });
  const url = await deps.armazem.linkDeEnvio(caminho);
  return url ? ok({ id, url }) : falha({ codigo: 'anexos_indisponiveis' });
}

/** Os arquivos chegaram, são da pessoa e são mesmo o que dizem ser? */
async function conferirAnexos(deps: DepsSuporte, usuarioId: string, ids: string[]): Promise<ResultadoRegra<null>> {
  if (ids.length === 0) return ok(null);
  if (!deps.armazem) return falha({ codigo: 'anexos_indisponiveis' });
  const { armazem } = deps;
  const livres = await deps.suporte.anexosLivres(usuarioId, ids);
  if (livres.length !== new Set(ids).size)
    return falha({ codigo: 'dados_invalidos', campos: { anexos: 'Um dos arquivos não está mais disponível. Anexe de novo.' } });
  const achados = await Promise.all(livres.map((a) => armazem.conferir(a.caminho, BYTES_DO_COMECO)));
  for (const [i, a] of livres.entries()) {
    const arquivo = achados[i];
    if (!arquivo) return falha({ codigo: 'dados_invalidos', campos: { anexos: `O envio de "${a.nome}" não terminou. Anexe de novo.` } });
    if (arquivo.tamanho > TIPOS_ANEXO[a.tipo]! || !conteudoConfere(a.tipo, arquivo.comeco)) {
      return falha({ codigo: 'dados_invalidos', campos: { anexos: `"${a.nome}" não é um arquivo válido. Remova e tente outro.` } });
    }
  }
  return ok(null);
}

/** Abre um chamado. Repetir o mesmo pedido (mesmo id) devolve o que já foi aberto. */
export async function abrirChamado(deps: DepsPessoa, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoDaPessoa>> {
  const v = validar(esquemasSuporte.abrir, entrada);
  if (!v.ok) return v;
  const { id, categoria, assunto, descricao, anexos, contexto } = v.valor;
  const dono = await deps.suporte.donoDe(id);
  if (dono !== null) return daPessoa(deps, usuarioId, id);
  const arquivos = await conferirAnexos(deps, usuarioId, anexos);
  if (!arquivos.ok) return arquivos;
  const impressao = await impressaoDoTexto(descricao);
  const papel = await papelDe(deps, usuarioId);
  const recusa = await deps.suporte.emFila(usuarioId, async (repo) => {
    // O mesmo pedido, repetido em paralelo, espera na fila e encontra o chamado já aberto.
    if (await repo.donoDe(id)) return null;
    const s = await repo.situacao(usuarioId, impressao);
    const motivo = motivoParaRecusar(s, papel);
    if (motivo) return motivo;
    const sinais = sinaisDeAbuso(`${assunto}\n${descricao}`, s);
    await repo.criar({ id, usuarioId, categoria, assunto, contexto, impressao, sinais, suspeito: ehSuspeito(sinais) });
    await repo.acrescentar({ id, chamadoId: id, autorId: usuarioId, texto: descricao, anexos, doAtendimento: false, interna: false });
    return null;
  });
  return recusa ? falha(recusa) : daPessoa(deps, usuarioId, id);
}

/** Resposta da pessoa: tira o chamado da espera, ou reabre um resolvido. */
export async function responderChamado(deps: DepsPessoa, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoDaPessoa>> {
  const v = validar(esquemasSuporte.responder, entrada);
  if (!v.ok) return v;
  const { id, chamadoId, texto, anexos } = v.valor;
  const atual = await deps.suporte.ler(usuarioId, chamadoId);
  if (!atual) return falha({ codigo: 'inexistente' });
  if (atual.mensagens.some((m) => m.id === id)) return daPessoa(deps, usuarioId, chamadoId);
  const arquivos = await conferirAnexos(deps, usuarioId, anexos);
  if (!arquivos.ok) return arquivos;
  const papel = await papelDe(deps, usuarioId);
  const recusa = await deps.suporte.emFila(usuarioId, async (repo) => {
    // Lido de novo dentro da fila: o atendimento pode ter encerrado enquanto a pessoa escrevia.
    const antes = (await repo.ler(usuarioId, chamadoId))?.status ?? 'encerrado';
    const status = statusAposResposta(antes);
    if (!status) return 'chamado_encerrado' as const;
    const s = await repo.situacao(usuarioId, '');
    if (s.bloqueado) return 'suporte_bloqueado' as const;
    // Reabrir um resolvido conta como mais um em andamento.
    if (!emAndamento(antes) && s.emAndamento >= maxAbertos(papel)) return 'limite_chamados' as const;
    if ((await repo.mensagensNaHora(usuarioId)) >= MAX_MENSAGENS_HORA) return 'muitas_tentativas' as const;
    const nova = await repo.acrescentar({ id, chamadoId, autorId: usuarioId, texto, anexos, doAtendimento: false, interna: false });
    if (nova) await repo.alterar(chamadoId, { status, mexeu: true });
    return null;
  });
  return recusa ? falha({ codigo: recusa }) : daPessoa(deps, usuarioId, chamadoId);
}

/** A própria pessoa diz que já resolveu. */
export async function resolverChamado(deps: DepsSuporte, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoDaPessoa>> {
  const v = validar(esquemasSuporte.comId, entrada);
  if (!v.ok) return v;
  const { id } = v.valor;
  // Na mesma fila do atendimento: não desfaz o que um admin acabou de decidir.
  const recusa = await deps.suporte.emFila(usuarioId, async (repo) => {
    const c = await repo.ler(usuarioId, id);
    if (!c) return 'inexistente' as const;
    if (!statusAposResposta(c.status)) return 'chamado_encerrado' as const;
    await repo.alterar(id, { status: 'resolvido', mexeu: true });
    return null;
  });
  return recusa ? falha({ codigo: recusa }) : daPessoa(deps, usuarioId, id);
}

// ---------------------------------------------------------------------------
// Atendimento (admin)
// ---------------------------------------------------------------------------
export const pendentes = (deps: DepsSuporte): Promise<{ chamados: number; suspeitos: number }> => deps.suporte.pendentes();

export type PaginaAtendimento = { chamados: ChamadoAdmin[]; pagina: number; temMais: boolean; contagem: Record<StatusChamado, number> };

export async function listarAtendimento(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<PaginaAtendimento>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.listar, entrada);
  if (!v.ok) return v;
  const { pagina, ...filtros } = v.valor;
  const [linhas, contagem] = await Promise.all([
    // Um a mais que a página: diz se há próxima sem contar tudo.
    deps.suporte.atendimento(adminId, filtros, CHAMADOS_POR_PAGINA + 1, (pagina - 1) * CHAMADOS_POR_PAGINA),
    deps.suporte.contagem(),
  ]);
  return ok({ chamados: linhas.slice(0, CHAMADOS_POR_PAGINA), pagina, temMais: linhas.length > CHAMADOS_POR_PAGINA, contagem });
}

async function noAtendimento(deps: DepsSuporte, id: string): Promise<ResultadoRegra<ChamadoNoAtendimento>> {
  const c = await deps.suporte.lerComoAdmin(id);
  return c ? ok(await comLinks(deps, c)) : falha({ codigo: 'inexistente' });
}

export async function lerNoAtendimento(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoNoAtendimento>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.comId, entrada);
  if (!v.ok) return v;
  const r = await noAtendimento(deps, v.valor.id);
  // Abrir já entrega os links dos anexos: conta como ter visto os arquivos.
  if (r.ok)
    await deps.auditoria.registrar(adminId, 'chamado_aberto', r.valor.id, { anexos: r.valor.mensagens.flatMap((m) => m.anexos).length });
  return r;
}

/**
 * Nota interna: só fica registrada. Resposta: avisa a pessoa e, sem outra escolha, deixa o
 * chamado esperando por ela. Quem responde primeiro vira o responsável.
 */
export async function atenderChamado(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoNoAtendimento>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.atender, entrada);
  if (!v.ok) return v;
  const { id, chamadoId, texto, anexos, interna, status } = v.valor;
  const c = await deps.suporte.lerComoAdmin(chamadoId);
  if (!c) return falha({ codigo: 'inexistente' });
  if (c.mensagens.some((m) => m.id === id)) return noAtendimento(deps, chamadoId);
  const arquivos = await conferirAnexos(deps, adminId, anexos);
  if (!arquivos.ok) return arquivos;
  await deps.auditoria.registrar(adminId, interna ? 'chamado_anotado' : 'chamado_respondido', chamadoId);
  // Na fila de quem abriu: a resposta dela e a do atendimento não se atropelam.
  await deps.suporte.emFila(c.pessoa.id, async (repo) => {
    const nova = await repo.acrescentar({ id, chamadoId, autorId: adminId, texto, anexos, doAtendimento: true, interna });
    if (!nova || interna) return;
    await repo.alterar(chamadoId, {
      status: status ?? 'aguardando',
      suspeito: false,
      novidade: true,
      mexeu: true,
      assumeId: adminId,
    });
  });
  return noAtendimento(deps, chamadoId);
}

/** Muda situação, prioridade, tipo ou responsável. Spam demais suspende o atendimento da pessoa. */
export async function alterarChamado(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<ChamadoNoAtendimento>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.alterar, entrada);
  if (!v.ok) return v;
  const { id, responsavel, ...mudancas } = v.valor;
  const c = await deps.suporte.lerComoAdmin(id);
  if (!c) return falha({ codigo: 'inexistente' });
  await deps.auditoria.registrar(adminId, 'chamado_alterado', id, { ...mudancas, ...(responsavel && { responsavel }) });
  await deps.suporte.emFila(c.pessoa.id, async (repo) => {
    // Lido de novo dentro da fila: outro admin pode ter acabado de marcar outro spam da pessoa.
    const antes = (await repo.lerComoAdmin(id)) ?? c;
    const mudouStatus = mudancas.status !== undefined && mudancas.status !== antes.status;
    await repo.alterar(id, {
      ...mudancas,
      ...(responsavel && { responsavelId: responsavel === 'eu' ? adminId : null }),
      // A pessoa é avisada quando o chamado anda, menos quando é marcado como spam.
      ...(mudouStatus && { mexeu: true, novidade: mudancas.status !== 'spam' }),
    });
    if (mudouStatus && mudancas.status === 'spam' && antes.pessoa.spam + 1 >= SPAM_PARA_BLOQUEAR) {
      await repo.bloquear(c.pessoa.id, DIAS_DE_BLOQUEIO, null);
    }
  });
  return noAtendimento(deps, id);
}

export async function bloquearPessoa(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.bloquear, entrada);
  if (!v.ok) return v;
  if (!(await deps.papeis.papelDe(v.valor.usuarioId))) return falha({ codigo: 'usuario_inexistente' });
  await deps.auditoria.registrar(adminId, v.valor.bloquear ? 'pessoa_suspensa' : 'pessoa_liberada', v.valor.usuarioId);
  await deps.suporte.bloquear(v.valor.usuarioId, v.valor.bloquear ? DIAS_DE_BLOQUEIO : 0, adminId);
  return ok(null);
}

export async function listarFiltros(deps: DepsAdmin, adminId: string): Promise<ResultadoRegra<FiltroSalvo[]>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  return g.ok ? ok(await deps.suporte.filtros(adminId)) : g;
}

export async function salvarFiltro(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.filtro, entrada);
  if (!v.ok) return v;
  if ((await deps.suporte.filtros(adminId)).length >= MAX_FILTROS) {
    return falha({ codigo: 'dados_invalidos', campos: { nome: `Você já tem ${MAX_FILTROS} filtros. Exclua um antes.` } });
  }
  return (await deps.suporte.salvarFiltro(adminId, v.valor)) ? ok(null) : falha({ codigo: 'inexistente' });
}

export async function excluirFiltro(deps: DepsAdmin, adminId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const g = await exigirPapel(deps, adminId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasSuporte.comId, entrada);
  if (!v.ok) return v;
  await deps.suporte.excluirFiltro(adminId, v.valor.id);
  return ok(null);
}

// ---------------------------------------------------------------------------
// Tarefa de fundo
// ---------------------------------------------------------------------------
/** Apaga do Storage os arquivos que saíram do banco. O que falhar fica para a próxima rodada. */
export async function limparArquivos(deps: DepsSuporte): Promise<void> {
  if (!deps.armazem) return;
  try {
    const caminhos = await deps.suporte.arquivosParaApagar(100);
    if (caminhos.length && (await deps.armazem.apagar(caminhos))) await deps.suporte.arquivosApagados(caminhos);
  } catch (e) {
    console.error('arquivos: falha ao apagar', nomeDoErro(e));
  }
}

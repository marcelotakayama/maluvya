import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasSequencias, MAX_SEQUENCIAS } from '../../dominio/sequencias/regras.ts';
import { pareceOficial } from '../../dominio/publicacoes/regras.ts';
import { exigirPapel, type DepsPapeis } from '../papeis/index.ts';
import type { Compartilhada, DepsSequencias, Sequencia } from './portas.ts';

export type * from './portas.ts';
export type { DadosSequencia, ItemSequencia } from '../../dominio/sequencias/regras.ts';

export const listarSequencias = (deps: DepsSequencias, usuarioId: string): Promise<Sequencia[]> => deps.sequencias.listar(usuarioId);

/**
 * Cria ou altera, conforme o id (criado pelo app) já existir. Repetir o mesmo pedido dá no
 * mesmo; salvar uma sequência apagada em outro aparelho a traz de volta, sem perder a edição.
 */
export async function salvarSequencia(deps: DepsSequencias, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Sequencia>> {
  const v = validar(esquemasSequencias.salvar, entrada);
  if (!v.ok) return v;
  return deps.sequencias.emFila(usuarioId, async (repo) => {
    const alterada = await repo.alterar(usuarioId, v.valor);
    if (alterada) return ok(alterada);
    if ((await repo.quantas(usuarioId)) >= MAX_SEQUENCIAS) return falha({ codigo: 'limite_sequencias' });
    // null aqui: o id é de outra pessoa. A resposta não conta isso.
    const criada = await repo.criar(usuarioId, v.valor);
    return criada ? ok(criada) : falha({ codigo: 'dados_invalidos' });
  });
}

/**
 * Liga ou desliga o link da sequência: quem recebe e tem conta vê, sem ela ir para a lista das prontas.
 * Ligar é só para professor. Desligar é para qualquer um, e o código antigo nunca volta a valer.
 */
export async function mudarLink(
  deps: DepsSequencias & DepsPapeis,
  usuarioId: string,
  entrada: unknown,
): Promise<ResultadoRegra<string | null>> {
  const v = validar(esquemasSequencias.link, entrada);
  if (!v.ok) return v;
  const { id, ativo } = v.valor;
  if (!ativo) {
    await deps.sequencias.desligarLink(usuarioId, id);
    return ok(null);
  }
  const g = await exigirPapel(deps, usuarioId, 'professor');
  if (!g.ok) return g;
  const link = await deps.sequencias.ligarLink(usuarioId, id);
  return link ? ok(link) : falha({ codigo: 'inexistente' });
}

/** A sequência que um professor mandou por link. */
export async function abrirLink(deps: DepsSequencias, _usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Compartilhada>> {
  const v = validar(esquemasSequencias.compartilhada, entrada);
  if (!v.ok) return v;
  const s = await deps.sequencias.peloLink(v.valor.codigo);
  if (!s) return falha({ codigo: 'inexistente' });
  // O nome do perfil é livre: aqui ninguém passou por aprovação, então nada pode parecer oficial.
  return ok(pareceOficial(s.autor) ? { ...s, autor: 'Professor' } : s);
}

/** Excluir o que já não existe também dá certo. */
export async function excluirSequencia(deps: DepsSequencias, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemasSequencias.excluir, entrada);
  if (!v.ok) return v;
  await deps.sequencias.excluir(usuarioId, v.valor.id);
  return ok(null);
}

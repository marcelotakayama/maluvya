import type { ResultadoRegra } from '../../dominio/compartilhado/erros.ts';
import { falha, ok } from '../../dominio/compartilhado/resultado.ts';
import { validar } from '../../dominio/contas/regras.ts';
import { esquemasPublicacoes, MAX_PUBLICACOES, pareceOficial } from '../../dominio/publicacoes/regras.ts';
import type { DepsAuditoria } from '../auditoria/portas.ts';
import { exigirPapel, type DepsPapeis } from '../papeis/index.ts';
import type { DepsPublicacoes, Pronta, Publicacao } from './portas.ts';

export type * from './portas.ts';

type Deps = DepsPublicacoes & DepsPapeis;
type DepsRevisao = Deps & DepsAuditoria;

/** As que estão no ar, para qualquer pessoa logada. */
export const listarProntas = async (deps: DepsPublicacoes): Promise<ResultadoRegra<Pronta[]>> => ok(await deps.publicacoes.prontas());

/** Para os avisos do painel. */
export const pendentes = (deps: DepsPublicacoes): Promise<number> => deps.publicacoes.emAnalise();

export async function minhasPublicacoes(deps: Deps, usuarioId: string): Promise<ResultadoRegra<Publicacao[]>> {
  const g = await exigirPapel(deps, usuarioId, 'professor');
  return g.ok ? ok(await deps.publicacoes.minhas(usuarioId, g.valor === 'admin')) : g;
}

/**
 * Envia uma sequência nova ou uma versão nova de uma que já existe. De admin, vai ao ar na hora;
 * de professor, espera a aprovação, e enquanto isso a versão aprovada antes continua no ar. O nome do
 * professor vai junto: mudar o perfil depois não muda a assinatura do que o admin leu.
 */
export async function enviarPublicacao(deps: Deps, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Publicacao>> {
  const g = await exigirPapel(deps, usuarioId, 'professor');
  if (!g.ok) return g;
  const v = validar(esquemasPublicacoes.enviar, entrada);
  if (!v.ok) return v;
  const admin = g.valor === 'admin';
  return deps.publicacoes.emFila(usuarioId, async (repo) => {
    const dono = await repo.donoDe(v.valor.id);
    if (dono === undefined) {
      if (!admin && (await repo.quantas(usuarioId)) >= MAX_PUBLICACOES) return falha({ codigo: 'limite_sequencias' });
    } else if (!podeMexer(dono, usuarioId, admin)) return falha({ codigo: 'inexistente' });
    const autorId = dono === undefined ? (admin ? null : usuarioId) : dono;
    const autorNome = autorId && (await repo.nomeDe(autorId));
    if (autorNome && pareceOficial(autorNome)) {
      const nome = 'Seu nome no perfil parece o do Maluvya. Mude o nome da conta antes de publicar.';
      return falha({ codigo: 'dados_invalidos', campos: { nome } });
    }
    const enviada = await repo.enviar(v.valor, { autorId, autorNome, porId: usuarioId, noAr: admin });
    // Outro autor usou o mesmo id nesse meio tempo.
    return enviada ? ok(enviada) : falha({ codigo: 'inexistente' });
  });
}

/** O autor mexe na própria; as oficiais são de todos os admins. */
const podeMexer = (dono: string | null, usuarioId: string, admin: boolean) => dono === usuarioId || (dono === null && admin);

/** Apaga de vez. Vale também para quem deixou de ser professor. */
export async function excluirPublicacao(deps: Deps, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<null>> {
  const v = validar(esquemasPublicacoes.excluir, entrada);
  if (!v.ok) return v;
  const dono = await deps.publicacoes.donoDe(v.valor.id);
  if (dono === undefined) return ok(null);
  const g = await exigirPapel(deps, usuarioId, 'admin');
  // As próprias, qualquer um apaga; para as oficiais, o admin precisa das duas etapas.
  if (dono === null && !g.ok && g.erro.codigo === 'segundo_fator') return g;
  if (!podeMexer(dono, usuarioId, g.ok)) return falha({ codigo: 'inexistente' });
  await deps.publicacoes.excluir(v.valor.id);
  return ok(null);
}

export async function listarParaRevisao(deps: Deps, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Publicacao[]>> {
  const g = await exigirPapel(deps, usuarioId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPublicacoes.revisao, entrada);
  return v.ok ? ok(await deps.publicacoes.paraRevisao(v.valor.status)) : v;
}

/** Aprova ou rejeita a versão que o admin leu. Se o professor já mandou outra, nada muda. */
export async function decidirPublicacao(deps: DepsRevisao, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Publicacao>> {
  const g = await exigirPapel(deps, usuarioId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPublicacoes.decidir, entrada);
  if (!v.ok) return v;
  const r = await deps.publicacoes.decidir({ ...v.valor, mensagem: v.valor.mensagem || null, porId: usuarioId });
  if (!r) return falha({ codigo: 'desatualizado' });
  await deps.auditoria.registrar(usuarioId, v.valor.aprovar ? 'publicacao_aprovada' : 'publicacao_rejeitada', r.id, {
    versao: v.valor.versao,
  });
  return ok(r);
}

export async function retirarPublicacao(deps: DepsRevisao, usuarioId: string, entrada: unknown): Promise<ResultadoRegra<Publicacao>> {
  const g = await exigirPapel(deps, usuarioId, 'admin');
  if (!g.ok) return g;
  const v = validar(esquemasPublicacoes.retirar, entrada);
  if (!v.ok) return v;
  const r = await deps.publicacoes.retirar(v.valor.id, v.valor.mensagem, usuarioId);
  if (!r) return falha({ codigo: 'desatualizado' });
  await deps.auditoria.registrar(usuarioId, 'publicacao_retirada', r.id);
  return ok(r);
}

// Dublês das dependências dos contextos. Cada um grava as chamadas para o teste conferir.
import type { DepsPedido } from '../../src/adaptadores/entrada/http/sessao.ts';
import type { Auditoria } from '../../src/aplicacao/auditoria/portas.ts';
import type { Limites, TipoLimite } from '../../src/aplicacao/limites/index.ts';
import type { DepsContas, PortaAuth, RepoPerfis, VerificadorSenha } from '../../src/aplicacao/contas/index.ts';
import { ok } from '../../src/dominio/compartilhado/resultado.ts';
import { DOCUMENTOS_VIGENTES } from '../../src/dominio/contas/regras.ts';
import type { DepsPapeis, Papel, RepoPapeis } from '../../src/aplicacao/papeis/index.ts';
import type { Anotacao, RepoAnotacoes } from '../../src/aplicacao/anotacoes/index.ts';
import type { Favoritos, RepoFavoritos } from '../../src/aplicacao/favoritos/index.ts';
import type { RepoPerfisPublicos } from '../../src/aplicacao/perfis/index.ts';
import type { Pratica, RepoPraticas } from '../../src/aplicacao/praticas/index.ts';
import type { RepoSequencias, Sequencia } from '../../src/aplicacao/sequencias/index.ts';
import type { RepoPublicacoes } from '../../src/aplicacao/publicacoes/index.ts';
import type { Armazem, RepoSuporte } from '../../src/aplicacao/suporte/index.ts';
import {
  chamado,
  chamadoAdmin,
  meuPerfil,
  novoFator,
  perfil,
  PNG,
  publicacao,
  sequencia,
  sessao,
  situacao,
  usuario,
  usuarioListado,
} from './fabrica.ts';

export type Chamada = [metodo: string, ...args: unknown[]];

/** Envolve cada método para registrar `[nome, ...args]` em `chamadas`. */
function gravando<T extends object>(alvo: T, chamadas: Chamada[]): T {
  const saida = {} as Record<string, unknown>;
  for (const [nome, f] of Object.entries(alvo)) {
    saida[nome] = (...args: unknown[]) => {
      chamadas.push([nome, ...args]);
      return (f as (...a: unknown[]) => unknown)(...args);
    };
  }
  return saida as T;
}

export function authFalso(sobre: Partial<PortaAuth> = {}): PortaAuth & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: PortaAuth = {
    cadastrar: async () => ok(null),
    reenviarCodigo: async () => ok(null),
    enviarCodigoAcesso: async () => ok(null),
    // Quem confirma o cadastro ainda não tem autenticador.
    verificarCodigo: async () => ok(sessao({ usuario: usuario({ fatorId: null, forte: false }) })),
    recuperarSenha: async () => ok(null),
    verificarRecuperacao: async () => ok(sessao()),
    pedirTrocaEmail: async () => ok(null),
    enviarCodigoIsca: async () => ok(null),
    confirmarTrocaEmail: async () => ok(sessao()),
    entrarComSenha: async () => ok(sessao()),
    renovar: async () => ok(sessao()),
    usuarioDoToken: async () => ok(usuario()),
    definirSenha: async () => ok(null),
    iniciarFator: async () => ok(novoFator()),
    verificarFator: async () => ok(sessao()),
    removerFator: async () => ok(null),
    encerrarSessoes: async () => ok(null),
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

export function perfisFalsos(sobre: Partial<RepoPerfis> = {}): RepoPerfis & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: RepoPerfis = {
    ler: async () => perfil(),
    atualizarNome: async () => {},
    mudarPreferencias: async () => {},
    consentimentos: async () => DOCUMENTOS_VIGENTES,
    registrarAceite: async () => {},
    exportar: async () => ({ conta: { email: 'ana@example.com' } }),
    excluir: async () => 'excluida',
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Papéis: por padrão todos são aluno, e `trocar` devolve o papel anterior do alvo. */
export function papeisFalsos(papeis: Record<string, Papel> = {}, sobre: Partial<RepoPapeis> = {}): RepoPapeis & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: RepoPapeis = {
    papelDe: async (id) => papeis[id] ?? 'aluno',
    listar: async () => [usuarioListado()],
    porEmail: async (email) => usuarioListado({ email }),
    resumo: async () => ({ total: 3, aluno: 1, professor: 1, admin: 1, novos7Dias: 2, pendentes: 4 }),
    removerDuasEtapas: async () => true,
    trocar: async (_por, alvo) => papeis[alvo] ?? 'aluno',
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

export const depsPapeisFalsas = (
  papeis: Record<string, Papel> = {},
  sobre: Partial<RepoPapeis> = {},
): DepsPapeis & { papeis: ReturnType<typeof papeisFalsos> } => ({
  papeis: papeisFalsos(papeis, sobre),
  segundoFator: true,
});

export function auditoriaFalsa(): Auditoria & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  return Object.assign(gravando<Auditoria>({ registrar: async () => {} }, chamadas), { chamadas });
}

/** Sequências em memória, de uma pessoa só. */
export function sequenciasFalsas(
  iniciais: Sequencia[] = [],
  sobre: Partial<RepoSequencias> = {},
): RepoSequencias & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const lista = new Map(iniciais.map((s) => [s.id, s]));
  const guardar: RepoSequencias['criar'] = async (_u, d) => {
    lista.set(d.id, sequencia(d));
    return sequencia(d);
  };
  const repo = {} as RepoSequencias & { chamadas: Chamada[] };
  const padrao: RepoSequencias = {
    emFila: (_u, fn) => fn(repo),
    listar: async () => [...lista.values()],
    alterar: async (u, d) => (lista.has(d.id) ? guardar(u, d) : null),
    criar: guardar,
    quantas: async () => lista.size,
    excluir: async (_u, id) => void lista.delete(id),
    ligarLink: async () => '00000000-0000-4000-8000-0000000000a1',
    desligarLink: async () => {},
    peloLink: async () => null,
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Histórico em memória, já ligado. */
export function praticasFalsas(iniciais: Pratica[] = [], sobre: Partial<RepoPraticas> = {}): RepoPraticas & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const lista = [...iniciais];
  const repo = {} as RepoPraticas & { chamadas: Chamada[] };
  const padrao: RepoPraticas = {
    emFila: (_u, fn) => fn(repo),
    ligado: async () => true,
    dias: async () => [...new Set(lista.map((p) => p.dia))],
    recentes: async (_u, n) => lista.slice(0, n),
    noDia: async (_u, dia) => lista.filter((p) => p.dia === dia).length,
    guardar: async (_u, p) => void lista.unshift(p),
    avaliar: async (_u, id) => lista.some((p) => p.id === id),
    resumoAvaliacoes: async () => ({ sim: 2, um_pouco: 1, nao: 0, itens: [] }),
    excluir: async () => {},
    limpar: async () => void lista.splice(0),
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Perfis públicos: por padrão, existe e está à vista. */
export function perfisPublicosFalsos(sobre: Partial<RepoPerfisPublicos> = {}): RepoPerfisPublicos & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: RepoPerfisPublicos = {
    meu: async () => meuPerfil(),
    salvar: async (_u, d) => meuPerfil(d),
    ler: async (id) => ({ id, nome: 'Paula', apresentacao: '', papel: 'professor', oculto: false }),
    ocultar: async () => true,
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Favoritos de uma pessoa só; por padrão, nenhum, e toda sequência pronta está no ar. */
export function favoritosFalsos(
  iniciais: Partial<Favoritos> = {},
  sobre: Partial<RepoFavoritos> = {},
): RepoFavoritos & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const repo = {} as RepoFavoritos & { chamadas: Chamada[] };
  const padrao: RepoFavoritos = {
    emFila: (_u, fn) => fn(repo),
    listar: async () => ({ posturas: [], prontas: [], ...iniciais }),
    quantos: async () => 0,
    prontaNoAr: async () => true,
    marcar: async () => {},
    desmarcar: async () => {},
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Anotações em memória, de uma pessoa só. */
export function anotacoesFalsas(iniciais: Anotacao[] = [], sobre: Partial<RepoAnotacoes> = {}): RepoAnotacoes & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const repo = {} as RepoAnotacoes & { chamadas: Chamada[] };
  const padrao: RepoAnotacoes = {
    emFila: (_u, fn) => fn(repo),
    listar: async () => iniciais,
    outras: async (_u, pose) => iniciais.filter((a) => a.pose !== pose).length,
    guardar: async () => {},
    apagar: async () => {},
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Publicações: por padrão, nenhuma existe ainda. */
export function publicacoesFalsas(sobre: Partial<RepoPublicacoes> = {}): RepoPublicacoes & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const repo = {} as RepoPublicacoes & { chamadas: Chamada[] };
  const padrao: RepoPublicacoes = {
    emFila: (_u, fn) => fn(repo),
    nomeDe: async () => 'Paula Prof',
    prontas: async () => [],
    minhas: async () => [publicacao()],
    paraRevisao: async () => [publicacao()],
    donoDe: async () => undefined,
    quantas: async () => 0,
    emAnalise: async () => 2,
    enviar: async (d, q) => publicacao({ ...d, status: q.noAr ? 'publicada' : 'em_analise', noAr: q.noAr }),
    decidir: async (d) => publicacao({ id: d.id, status: d.aprovar ? 'publicada' : 'rejeitada', mensagem: d.mensagem }),
    retirar: async (id, mensagem) => publicacao({ id, mensagem, status: 'retirada' }),
    excluir: async () => {},
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Chamados: por padrão a pessoa tem o chamado pedido, aberto, e pode tudo. */
export function suporteFalso(sobre: Partial<RepoSuporte> = {}): RepoSuporte & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const repo = {} as RepoSuporte & { chamadas: Chamada[] };
  const padrao: RepoSuporte = {
    emFila: (_u, fn) => fn(repo),
    listar: async () => [chamado()],
    ler: async (_u, id) => chamado({ id }),
    marcarVisto: async () => {},
    donoDe: async () => null,
    situacao: async () => situacao(),
    mensagensNaHora: async () => 0,
    criar: async () => {},
    acrescentar: async () => true,
    alterar: async () => {},
    anexosNoDia: async () => 0,
    guardarAnexo: async () => {},
    anexosLivres: async () => [],
    arquivosParaApagar: async () => [],
    arquivosApagados: async () => {},
    pendentes: async () => ({ chamados: 3, suspeitos: 1 }),
    atendimento: async () => [],
    contagem: async () => ({ aberto: 1, em_atendimento: 0, aguardando: 0, resolvido: 0, encerrado: 0, spam: 0 }),
    lerComoAdmin: async (id) => chamadoAdmin({ id }),
    bloquear: async () => {},
    filtros: async () => [],
    salvarFiltro: async () => true,
    excluirFiltro: async () => {},
  };
  return Object.assign(repo, gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Storage: todo arquivo chegou e é um PNG de 20 bytes. */
export function armazemFalso(sobre: Partial<Armazem> = {}): Armazem & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: Armazem = {
    linkDeEnvio: async (c) => `http://arquivos.teste/envio/${c}`,
    conferir: async () => ({ tamanho: 20, comeco: PNG }),
    links: async (caminhos) => caminhos.map((c) => `http://arquivos.teste/${c}`),
    apagar: async () => true,
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Limites em memória: `limite` tentativas por chave, sem janela de tempo. */
export function limitesFalsos(sobre: Partial<Limites> = {}): Limites & { chamadas: Chamada[]; contagem: Map<string, number> } {
  const chamadas: Chamada[] = [];
  const contagem = new Map<string, number>();
  const chave = (t: TipoLimite, v: string) => `${t}:${v}`;
  const padrao: Limites = {
    async consumir(tipo, valor, limite) {
      const usados = contagem.get(chave(tipo, valor)) ?? 0;
      if (usados >= limite) return false;
      contagem.set(chave(tipo, valor), usados + 1);
      return true;
    },
    async limpar(tipo, valor) {
      contagem.delete(chave(tipo, valor));
    },
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas, contagem });
}

export const senhasFalsas = (vazadas: string[] = []): VerificadorSenha => ({ vazada: async (s) => vazadas.includes(s) });

export type DepsFalsas = DepsContas & {
  bancoNoAr: () => Promise<boolean>;
  papeis: ReturnType<typeof papeisFalsos>;
  auditoria: ReturnType<typeof auditoriaFalsa>;
  cabeNoLimiteGeral: (ip: string) => boolean;
  sequencias: ReturnType<typeof sequenciasFalsas>;
  favoritos: ReturnType<typeof favoritosFalsos>;
  anotacoes: ReturnType<typeof anotacoesFalsas>;
  praticas: ReturnType<typeof praticasFalsas>;
  perfisPublicos: ReturnType<typeof perfisPublicosFalsos>;
  publicacoes: ReturnType<typeof publicacoesFalsas>;
  suporte: ReturnType<typeof suporteFalso>;
  armazem: ReturnType<typeof armazemFalso>;
  auth: ReturnType<typeof authFalso>;
  perfis: ReturnType<typeof perfisFalsos>;
  limites: ReturnType<typeof limitesFalsos>;
};

export function depsFalsas(sobre: Partial<DepsPedido> = {}): DepsFalsas {
  return {
    bancoNoAr: async () => true,
    cabeNoLimiteGeral: () => true,
    auditoria: auditoriaFalsa(),
    papeis: papeisFalsos(),
    sequencias: sequenciasFalsas(),
    favoritos: favoritosFalsos(),
    anotacoes: anotacoesFalsas(),
    praticas: praticasFalsas(),
    perfisPublicos: perfisPublicosFalsos(),
    publicacoes: publicacoesFalsas(),
    suporte: suporteFalso(),
    armazem: armazemFalso(),
    auth: authFalso(),
    perfis: perfisFalsos(),
    limites: limitesFalsos(),
    senhas: senhasFalsas(),
    ip: '10.0.0.1',
    limiteEmail: 5,
    limiteConta: 50,
    tempoDeEnvio: 0,
    ...sobre,
  } as DepsFalsas;
}

/** fetch falso: responde com `responder` e grava cada pedido. */
export function fetchFalso(responder: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const pedidos: { url: string; init: RequestInit }[] = [];
  const f = (async (entrada: string | URL | Request, init: RequestInit = {}) => {
    const url = String(entrada);
    pedidos.push({ url, init });
    return await responder(url, init);
  }) as typeof fetch;
  return Object.assign(f, { pedidos });
}

export const respostaJson = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });

/** Silencia console.error/warn durante `fn` e devolve o que foi logado. */
export async function capturarLog(fn: () => Promise<unknown>): Promise<unknown[][]> {
  const logado: unknown[][] = [];
  const { error, warn } = console;
  console.error = (...a: unknown[]) => void logado.push(a);
  console.warn = (...a: unknown[]) => void logado.push(a);
  try {
    await fn();
  } finally {
    console.error = error;
    console.warn = warn;
  }
  return logado;
}

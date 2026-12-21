// Dublês das dependências dos contextos. Cada um grava as chamadas para o teste conferir.
import type { Limites, TipoLimite } from '../../src/aplicacao/limites/index.ts';
import type { DepsContas, PortaAuth, RepoPerfis, VerificadorSenha } from '../../src/aplicacao/contas/index.ts';
import { ok } from '../../src/dominio/compartilhado/resultado.ts';
import type { DepsPapeis, Papel, RepoPapeis } from '../../src/aplicacao/papeis/index.ts';
import { perfil, sessao, usuario, usuarioListado } from './fabrica.ts';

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
    verificarCodigo: async () => ok(sessao()),
    entrarComSenha: async () => ok(sessao()),
    renovar: async () => ok(sessao()),
    usuarioDoToken: async () => ok(usuario()),
    definirSenha: async () => ok(null),
    encerrarSessoes: async () => ok(null),
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

export function perfisFalsos(sobre: Partial<RepoPerfis> = {}): RepoPerfis & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: RepoPerfis = { ler: async () => perfil(), atualizarNome: async () => {} };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

/** Papéis: por padrão todos são aluno, e `trocar` devolve o papel anterior do alvo. */
export function papeisFalsos(
  papeis: Record<string, Papel> = {},
  sobre: Partial<RepoPapeis> = {},
): RepoPapeis & { chamadas: Chamada[] } {
  const chamadas: Chamada[] = [];
  const padrao: RepoPapeis = {
    papelDe: async (id) => papeis[id] ?? 'aluno',
    listar: async () => [usuarioListado()],
    porEmail: async (email) => usuarioListado({ email }),
    resumo: async () => ({ total: 3, aluno: 1, professor: 1, admin: 1, novos7Dias: 2, pendentes: 4 }),
    trocar: async (_por, alvo) => papeis[alvo] ?? 'aluno',
  };
  return Object.assign(gravando({ ...padrao, ...sobre }, chamadas), { chamadas });
}

export const depsPapeisFalsas = (papeis: Record<string, Papel> = {}, sobre: Partial<RepoPapeis> = {}): DepsPapeis & { papeis: ReturnType<typeof papeisFalsos> } => ({
  papeis: papeisFalsos(papeis, sobre),
});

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
  papeis: ReturnType<typeof papeisFalsos>;
  auth: ReturnType<typeof authFalso>;
  perfis: ReturnType<typeof perfisFalsos>;
  limites: ReturnType<typeof limitesFalsos>;
};

export function depsFalsas(sobre: Partial<DepsContas & DepsPapeis> = {}): DepsFalsas {
  return {
    papeis: papeisFalsos(),
    auth: authFalso(),
    perfis: perfisFalsos(),
    limites: limitesFalsos(),
    senhas: senhasFalsas(),
    limiteEmail: 5,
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

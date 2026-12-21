import type { Config } from '../config.ts';
import type { DepsContas } from '../contas/tipos.ts';
import { nomeDoErro } from '../log.ts';
import * as contas from './contas.ts';
import type { Contexto, Modo } from './contas.ts';
import { cabecalhosCors, json } from './resposta.ts';

type Rota = {
  metodo: 'GET' | 'POST';
  /** Modos aceitos. Rotas de cookie só existem na web; `renovar` só no nativo. */
  modos: Modo[];
  /** Conta no limite por IP (rotas que falam com o Auth em nome de alguém sem sessão). */
  limitada?: true;
  fazer: (c: Contexto) => Promise<Response>;
};

const AMBOS: Modo[] = ['web', 'nativo'];

export const ROTAS: Record<string, Rota> = {
  '/contas/cadastro': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.cadastro },
  '/contas/reenviar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.reenviar },
  '/contas/verificar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.verificar },
  '/contas/entrar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.entrar },
  '/contas/renovar': { metodo: 'POST', modos: ['nativo'], fazer: contas.renovar },
  '/contas/sessao': { metodo: 'GET', modos: AMBOS, fazer: contas.sessao },
  '/contas/sair': { metodo: 'POST', modos: AMBOS, fazer: contas.sair },
};

/** Caminho depois do nome da função: `/functions/v1/api/contas/entrar` -> `/contas/entrar`. */
export const caminhoDaRota = (url: string): string => new URL(url).pathname.replace(/^.*?\/api(?=\/|$)/, '') || '/';

/**
 * IP do cliente: na plataforma do Supabase, `cf-connecting-ip` é posto pela Cloudflare em
 * todo pedido (o cliente não consegue forjá-lo). No local ninguém o põe: todos os pedidos
 * sem ele dividem a mesma conta, e os testes o mandam para ter uma conta própria.
 */
export const ipDoCliente = (req: Request): string => req.headers.get('cf-connecting-ip')?.trim() || 'sem-ip';

/**
 * Porta de entrada HTTP. Só traduz: CORS e CSRF, método, limite por IP, modo
 * (web ou nativo) e a chamada à rota. Nenhuma regra de negócio mora aqui.
 */
export function criarRoteador(deps: DepsContas, config: Config): (req: Request) => Promise<Response> {
  return async (req) => {
    const origem = req.headers.get('origin');
    const permitida = origem !== null && config.origens.includes(origem);
    const cors = cabecalhosCors(origem, config.origens);
    const responder = (status: number, corpo: unknown, cookies: string[] = []) => json(status, corpo, cors, cookies);

    if (req.method === 'OPTIONS') return new Response(null, { status: permitida ? 204 : 403, headers: cors });

    const rota = ROTAS[caminhoDaRota(req.url)];
    if (!rota) return responder(404, { erro: 'nao_encontrado' });
    if (req.method !== rota.metodo) return responder(405, { erro: 'metodo' });

    // Navegador de outra origem: recusado sempre. Sem Origin: app nativo.
    if (origem !== null && !permitida) return json(403, { erro: 'origem' }, new Headers());
    const modo: Modo = permitida ? 'web' : 'nativo';
    if (!rota.modos.includes(modo)) return responder(403, { erro: 'origem' });

    try {
      if (rota.limitada && !(await deps.limites.consumir('ip', ipDoCliente(req), config.limiteIp))) {
        return responder(429, { erro: 'muitas_tentativas' });
      }
      return await rota.fazer({ req, modo, deps, caminhoCookie: config.caminhoCookie, responder });
    } catch (e) {
      console.error('api: erro inesperado', nomeDoErro(e));
      return responder(500, { erro: 'falha' });
    }
  };
}

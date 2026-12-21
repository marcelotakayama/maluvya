import { nomeDoErro } from '../../../aplicacao/log.ts';
import type { RotaAdmin, RotaContas } from '@maluvya/contrato';
import * as admin from './admin.ts';
import * as contas from './contas.ts';
import type { Contexto, DepsApi, Modo } from './contas.ts';
import { cabecalhosCors, json } from './resposta.ts';

/** O que a porta HTTP precisa saber (vem da configuração, montada em principal/). */
export type ConfigHttp = {
  /** Origens da web que podem usar a sessão por cookie. Produção: https://app.<dominio>. */
  origens: string[];
  /** Caminho dos cookies de sessão. */
  caminhoCookie: string;
  /** Pedidos por IP, por janela, nas rotas que falam com o Auth sem sessão. */
  limiteIp: number;
  /** Cabeçalho confiável com o IP do cliente (posto pelo servidor ou pela hospedagem). */
  cabecalhoIp: string;
};

type Rota = {
  metodo: 'GET' | 'POST';
  /** Modos aceitos. Rotas de cookie só existem na web; `renovar` só no nativo. */
  modos: Modo[];
  /** Conta no limite por IP (rotas que falam com o Auth em nome de alguém sem sessão). */
  limitada?: true;
  fazer: (c: Contexto) => Promise<Response>;
};

const AMBOS: Modo[] = ['web', 'nativo'];

export const ROTAS: Record<RotaContas | RotaAdmin, Rota> = {
  '/contas/cadastro': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.cadastro },
  '/contas/reenviar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.reenviar },
  '/contas/verificar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.verificar },
  '/contas/entrar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.entrar },
  '/contas/renovar': { metodo: 'POST', modos: ['nativo'], fazer: contas.renovar },
  '/contas/sessao': { metodo: 'GET', modos: AMBOS, fazer: contas.sessao },
  '/contas/sair': { metodo: 'POST', modos: AMBOS, fazer: contas.sair },
  // Só admin: o papel é conferido no caso de uso, lido do banco a cada pedido.
  '/admin/resumo': { metodo: 'GET', modos: AMBOS, fazer: admin.resumo },
  '/admin/usuarios': { metodo: 'GET', modos: AMBOS, fazer: admin.usuarios },
  '/admin/usuarios/papel': { metodo: 'POST', modos: AMBOS, fazer: admin.trocarPapel },
};

const rotaDe = (caminho: string): Rota | undefined =>
  Object.hasOwn(ROTAS, caminho) ? ROTAS[caminho as keyof typeof ROTAS] : undefined;

/**
 * IP do cliente, lido de um cabeçalho em que se pode confiar: por padrão o que o próprio
 * servidor põe com o endereço da conexão; atrás de uma hospedagem, o que ela põe
 * (ex.: `fly-client-ip`). Sem ele, todos dividem a mesma conta.
 */
export const ipDoCliente = (req: Request, cabecalho: string): string =>
  req.headers.get(cabecalho)?.split(',')[0]?.trim() || 'sem-ip';

/**
 * Porta de entrada HTTP. Só traduz: CORS e CSRF, método, limite por IP, modo
 * (web ou nativo) e a chamada à rota. Nenhuma regra de negócio mora aqui.
 */
export function criarRoteador(deps: DepsApi, config: ConfigHttp): (req: Request) => Promise<Response> {
  return async (req) => {
    const origem = req.headers.get('origin');
    const permitida = origem !== null && config.origens.includes(origem);
    const cors = cabecalhosCors(origem, config.origens);
    const responder = (status: number, corpo: unknown, cookies: string[] = []) => json(status, corpo, cors, cookies);

    if (req.method === 'OPTIONS') return new Response(null, { status: permitida ? 204 : 403, headers: cors });

    const rota = rotaDe(new URL(req.url).pathname);
    if (!rota) return responder(404, { erro: 'nao_encontrado' });
    if (req.method !== rota.metodo) return responder(405, { erro: 'metodo' });

    // Navegador de outra origem: recusado sempre. Sem Origin: app nativo.
    if (origem !== null && !permitida) return json(403, { erro: 'origem' }, new Headers());
    const modo: Modo = permitida ? 'web' : 'nativo';
    if (!rota.modos.includes(modo)) return responder(403, { erro: 'origem' });

    try {
      if (rota.limitada && !(await deps.limites.consumir('ip', ipDoCliente(req, config.cabecalhoIp), config.limiteIp))) {
        return responder(429, { erro: 'muitas_tentativas' });
      }
      return await rota.fazer({ req, modo, deps, caminhoCookie: config.caminhoCookie, responder });
    } catch (e) {
      console.error('api: erro inesperado', nomeDoErro(e));
      return responder(500, { erro: 'falha' });
    }
  };
}

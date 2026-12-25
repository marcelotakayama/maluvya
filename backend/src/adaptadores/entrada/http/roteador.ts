import { nomeDoErro } from '../../../aplicacao/log.ts';
import type {
  RespostaSaude,
  RotaAdmin,
  RotaAnotacoes,
  RotaContas,
  RotaFavoritos,
  RotaPerfis,
  RotaPraticas,
  RotaPublicacoes,
  RotaSequencias,
  RotaSistema,
  RotaSuporte,
} from '@maluvya/contrato';
import * as admin from './admin.ts';
import * as anotacoes from './anotacoes.ts';
import * as contas from './contas.ts';
import { redeDoIp } from '../../../dominio/limites/regras.ts';
import type { Contexto, DepsApi, Modo } from './sessao.ts';
import * as favoritos from './favoritos.ts';
import * as perfis from './perfis.ts';
import * as praticas from './praticas.ts';
import * as publicacoes from './publicacoes.ts';
import * as sequencias from './sequencias.ts';
import * as suporte from './suporte.ts';
import { idiomaDoPedido, noIdioma } from './idioma.ts';
import { cabecalhosCors, json } from './resposta.ts';

/** O que a porta HTTP precisa saber (vem da configuração, montada em principal/). */
export type ConfigHttp = {
  /** Origens da web que podem usar a sessão por cookie. Produção: https://app.<dominio>. */
  origens: string[];
  /** Caminho dos cookies de sessão. */
  caminhoCookie: string;
  /** Cookies com o prefixo `__Host-` (produção). */
  cookieHost: boolean;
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

/** Para a hospedagem saber se manda tráfego para cá: 503 se o banco não responde. */
async function saude(c: Contexto): Promise<Response> {
  const ok = await c.deps.bancoNoAr();
  return c.responder(ok ? 200 : 503, { ok } satisfies RespostaSaude);
}

export const ROTAS: Record<
  | RotaContas
  | RotaAdmin
  | RotaSequencias
  | RotaPraticas
  | RotaFavoritos
  | RotaAnotacoes
  | RotaPublicacoes
  | RotaPerfis
  | RotaSuporte
  | RotaSistema,
  Rota
> = {
  '/saude': { metodo: 'GET', modos: AMBOS, fazer: saude },
  '/contas/cadastro': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.cadastro },
  '/contas/reenviar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.reenviar },
  '/contas/verificar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.verificar },
  '/contas/entrar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.entrar },
  '/contas/renovar': { metodo: 'POST', modos: ['nativo'], fazer: contas.renovar },
  '/contas/sessao': { metodo: 'GET', modos: AMBOS, fazer: contas.sessao },
  '/contas/sair': { metodo: 'POST', modos: AMBOS, fazer: contas.sair },
  '/contas/recuperar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.recuperar },
  '/contas/redefinir': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.redefinir },
  // Com sessão: quem pede sai do cookie ou do Bearer.
  '/contas/senha': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.trocarSenha },
  '/contas/email': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.trocarEmail },
  '/contas/email/confirmar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.confirmarEmail },
  '/contas/perfil': { metodo: 'POST', modos: AMBOS, fazer: contas.atualizarPerfil },
  '/contas/preferencias': { metodo: 'POST', modos: AMBOS, fazer: contas.mudarPreferencias },
  '/contas/aceite': { metodo: 'POST', modos: AMBOS, fazer: contas.aceitarDocumentos },
  '/contas/dados': { metodo: 'GET', modos: AMBOS, fazer: contas.dados },
  '/contas/excluir': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.excluirConta },
  // Verificação em duas etapas.
  '/contas/duas-etapas/codigo': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.codigoDuasEtapas },
  '/contas/duas-etapas/iniciar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.iniciarDuasEtapas },
  '/contas/duas-etapas/confirmar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.confirmarDuasEtapas },
  '/contas/duas-etapas/desativar': { metodo: 'POST', modos: AMBOS, limitada: true, fazer: contas.desativarDuasEtapas },
  '/sequencias': { metodo: 'GET', modos: AMBOS, fazer: sequencias.listar },
  '/sequencias/salvar': { metodo: 'POST', modos: AMBOS, fazer: sequencias.salvar },
  '/sequencias/excluir': { metodo: 'POST', modos: AMBOS, fazer: sequencias.excluir },
  '/sequencias/link': { metodo: 'POST', modos: AMBOS, fazer: sequencias.link },
  '/sequencias/compartilhada': { metodo: 'GET', modos: AMBOS, fazer: sequencias.compartilhada },
  '/praticas': { metodo: 'GET', modos: AMBOS, fazer: praticas.listar },
  '/praticas/registrar': { metodo: 'POST', modos: AMBOS, fazer: praticas.registrar },
  '/praticas/avaliar': { metodo: 'POST', modos: AMBOS, fazer: praticas.avaliar },
  '/praticas/excluir': { metodo: 'POST', modos: AMBOS, fazer: praticas.excluir },
  '/praticas/limpar': { metodo: 'POST', modos: AMBOS, fazer: praticas.limpar },
  '/perfis': { metodo: 'GET', modos: AMBOS, fazer: perfis.ler },
  '/perfis/meu': { metodo: 'GET', modos: AMBOS, fazer: perfis.oMeu },
  '/perfis/salvar': { metodo: 'POST', modos: AMBOS, fazer: perfis.salvar },
  '/favoritos': { metodo: 'GET', modos: AMBOS, fazer: favoritos.listar },
  '/favoritos/salvar': { metodo: 'POST', modos: AMBOS, fazer: favoritos.salvar },
  '/anotacoes': { metodo: 'GET', modos: AMBOS, fazer: anotacoes.listar },
  '/anotacoes/salvar': { metodo: 'POST', modos: AMBOS, fazer: anotacoes.salvar },
  '/publicacoes': { metodo: 'GET', modos: AMBOS, fazer: publicacoes.prontas },
  '/publicacoes/minhas': { metodo: 'GET', modos: AMBOS, fazer: publicacoes.minhas },
  '/publicacoes/enviar': { metodo: 'POST', modos: AMBOS, fazer: publicacoes.enviar },
  '/publicacoes/excluir': { metodo: 'POST', modos: AMBOS, fazer: publicacoes.excluir },
  '/suporte/chamados': { metodo: 'GET', modos: AMBOS, fazer: suporte.meus },
  '/suporte/chamado': { metodo: 'GET', modos: AMBOS, fazer: suporte.meu },
  '/suporte/anexos': { metodo: 'POST', modos: AMBOS, fazer: suporte.anexar },
  '/suporte/abrir': { metodo: 'POST', modos: AMBOS, fazer: suporte.abrir },
  '/suporte/responder': { metodo: 'POST', modos: AMBOS, fazer: suporte.responder },
  '/suporte/resolver': { metodo: 'POST', modos: AMBOS, fazer: suporte.resolver },
  // Só admin: o papel é conferido no caso de uso, lido do banco a cada pedido.
  '/admin/resumo': { metodo: 'GET', modos: AMBOS, fazer: admin.resumo },
  '/admin/usuarios': { metodo: 'GET', modos: AMBOS, fazer: admin.usuarios },
  '/admin/usuarios/papel': { metodo: 'POST', modos: AMBOS, fazer: admin.trocarPapel },
  '/admin/perfis/ocultar': { metodo: 'POST', modos: AMBOS, fazer: perfis.ocultar },
  '/admin/pendencias': { metodo: 'GET', modos: AMBOS, fazer: admin.pendencias },
  '/admin/avaliacoes': { metodo: 'GET', modos: AMBOS, fazer: praticas.avaliacoes },
  '/admin/publicacoes': { metodo: 'GET', modos: AMBOS, fazer: publicacoes.revisao },
  '/admin/publicacoes/decidir': { metodo: 'POST', modos: AMBOS, fazer: publicacoes.decidir },
  '/admin/publicacoes/retirar': { metodo: 'POST', modos: AMBOS, fazer: publicacoes.retirar },
  '/admin/chamados': { metodo: 'GET', modos: AMBOS, fazer: suporte.atendimento },
  '/admin/chamado': { metodo: 'GET', modos: AMBOS, fazer: suporte.chamadoAdmin },
  '/admin/chamados/responder': { metodo: 'POST', modos: AMBOS, fazer: suporte.atender },
  '/admin/chamados/alterar': { metodo: 'POST', modos: AMBOS, fazer: suporte.alterar },
  '/admin/chamados/bloquear': { metodo: 'POST', modos: AMBOS, fazer: suporte.bloquear },
  '/admin/filtros': { metodo: 'GET', modos: AMBOS, fazer: suporte.filtros },
  '/admin/filtros/salvar': { metodo: 'POST', modos: AMBOS, fazer: suporte.salvarFiltro },
  '/admin/filtros/excluir': { metodo: 'POST', modos: AMBOS, fazer: suporte.excluirFiltro },
};

const rotaDe = (caminho: string): Rota | undefined => (Object.hasOwn(ROTAS, caminho) ? ROTAS[caminho as keyof typeof ROTAS] : undefined);

/**
 * IP do cliente, lido de um cabeçalho em que se pode confiar: por padrão o que o próprio
 * servidor põe com o endereço da conexão; atrás de uma hospedagem, o que ela põe
 * (ex.: `fly-client-ip`). Sem ele, todos dividem a mesma conta.
 */
export const ipDoCliente = (req: Request, cabecalho: string): string => req.headers.get(cabecalho)?.split(',')[0]?.trim() || 'sem-ip';

/**
 * Porta de entrada HTTP. Só traduz: CORS e CSRF, método, limite por IP, modo
 * (web ou nativo) e a chamada à rota. Nenhuma regra de negócio mora aqui.
 */
export function criarRoteador(deps: DepsApi, config: ConfigHttp): (req: Request) => Promise<Response> {
  return async (req) => {
    const origem = req.headers.get('origin');
    const permitida = origem !== null && config.origens.includes(origem);
    const cors = cabecalhosCors(origem, config.origens);
    const idioma = idiomaDoPedido(req);
    const responder = (status: number, corpo: unknown, cookies: string[] = []) => json(status, noIdioma(corpo, idioma), cors, cookies);

    if (req.method === 'OPTIONS') return new Response(null, { status: permitida ? 204 : 403, headers: cors });

    const rota = rotaDe(new URL(req.url).pathname);
    if (!rota) return responder(404, { erro: 'nao_encontrado' });
    if (req.method !== rota.metodo) return responder(405, { erro: 'metodo' });

    // Navegador de outra origem: recusado sempre. Sem Origin: app nativo.
    if (origem !== null && !permitida) return json(403, { erro: 'origem' }, new Headers());
    const modo: Modo = permitida ? 'web' : 'nativo';
    if (!rota.modos.includes(modo)) return responder(403, { erro: 'origem' });

    try {
      const ip = ipDoCliente(req, config.cabecalhoIp);
      const rede = redeDoIp(ip);
      // A hospedagem confere /saude o tempo todo, e responder 429 ali tiraria o serviço do ar.
      if (rota !== ROTAS['/saude'] && !deps.cabeNoLimiteGeral(rede)) return responder(429, { erro: 'muitas_tentativas' });
      if (rota.limitada && !(await deps.limites.consumir('ip', rede, config.limiteIp))) {
        return responder(429, { erro: 'muitas_tentativas' });
      }
      return await rota.fazer({
        req,
        modo,
        deps: { ...deps, ip: rede, ...(deps.authDoIp && { auth: deps.authDoIp(ip) }) },
        cookies: { caminho: config.caminhoCookie, host: config.cookieHost },
        responder,
      });
    } catch (e) {
      console.error('api: erro inesperado', nomeDoErro(e));
      return responder(500, { erro: 'falha' });
    }
  };
}

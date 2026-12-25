import type { ErroApi } from '@maluvya/contrato';
import type { CodigoErro, Falha } from '../../../dominio/compartilhado/erros.ts';

/** CORS só para as origens permitidas, com credenciais (cookie). */
export function cabecalhosCors(origem: string | null, origens: string[]): Headers {
  const h = new Headers({
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    // Só tem efeito em HTTPS; em http://localhost o navegador ignora.
    'Strict-Transport-Security': 'max-age=31536000',
  });
  if (origem && origens.includes(origem)) {
    h.set('Access-Control-Allow-Origin', origem);
    h.set('Access-Control-Allow-Credentials', 'true');
    h.set('Access-Control-Allow-Headers', 'content-type, authorization');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    h.set('Access-Control-Max-Age', '600');
  }
  return h;
}

export function json(status: number, corpo: unknown, cabecalhos: Headers, cookies: string[] = []): Response {
  const h = new Headers(cabecalhos);
  h.set('Content-Type', 'application/json; charset=utf-8');
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(corpo), { status, headers: h });
}

const STATUS: Record<CodigoErro, number> = {
  dados_invalidos: 400,
  senha_vazada: 400,
  senha_fraca: 400,
  codigo_invalido: 400,
  credenciais: 401,
  nao_autenticado: 401,
  email_nao_confirmado: 403,
  sem_permissao: 403,
  segundo_fator: 403,
  proprio_papel: 400,
  usuario_inexistente: 404,
  ultimo_admin: 409,
  limite_sequencias: 409,
  limite_favoritos: 409,
  limite_anotacoes: 409,
  inexistente: 404,
  desatualizado: 409,
  limite_chamados: 429,
  chamado_repetido: 409,
  chamado_encerrado: 409,
  suporte_bloqueado: 403,
  limite_anexos: 429,
  anexos_indisponiveis: 503,
  muitas_tentativas: 429,
  falha: 502,
};

export const statusDoErro = (codigo: CodigoErro): number => STATUS[codigo];

/** Corpo de erro do contrato: `{ erro, campos? }`. Código do domínio fora do contrato não compila. */
export const corpoDoErro = (f: Falha): ErroApi => (f.campos ? { erro: f.codigo, campos: f.campos } : { erro: f.codigo });

import type { Sessao } from '../../../dominio/contas/tipos.ts';

export const COOKIE_ACESSO = 'mlv_at';
export const COOKIE_RENOVACAO = 'mlv_rt';
/** 30 dias. */
export const VIDA_RENOVACAO = 60 * 60 * 24 * 30;

export function lerCookies(cabecalho: string | null): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const parte of (cabecalho ?? '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0) saida[parte.slice(0, i).trim()] = parte.slice(i + 1).trim();
  }
  return saida;
}

/** HttpOnly (o JS da página nunca vê o token), Secure (vale também em http://localhost) e SameSite=Lax. */
export const cookie = (nome: string, valor: string, maxAge: number, caminho: string): string =>
  `${nome}=${valor}; Path=${caminho}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

export const cookiesDaSessao = (s: Sessao, caminho: string): string[] => [
  cookie(COOKIE_ACESSO, s.acesso, s.expiraEm, caminho),
  cookie(COOKIE_RENOVACAO, s.renovacao, VIDA_RENOVACAO, caminho),
];

export const cookiesApagados = (caminho: string): string[] => [
  cookie(COOKIE_ACESSO, '', 0, caminho),
  cookie(COOKIE_RENOVACAO, '', 0, caminho),
];

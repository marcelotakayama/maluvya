import type { Sessao } from '../../../dominio/contas/tipos.ts';

/** `host`: usa o prefixo `__Host-`, com que o navegador recusa cookie posto por um subdomínio vizinho. Exige `/`. */
export type ConfigCookies = { caminho: string; host: boolean };

export const COOKIE_ACESSO = 'mlv_at';
export const COOKIE_RENOVACAO = 'mlv_rt';

export function nomesDosCookies({ host }: ConfigCookies): { acesso: string; renovacao: string } {
  const prefixo = host ? '__Host-' : '';
  return { acesso: prefixo + COOKIE_ACESSO, renovacao: prefixo + COOKIE_RENOVACAO };
}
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

export function cookiesDaSessao(s: Sessao, c: ConfigCookies): string[] {
  const nomes = nomesDosCookies(c);
  return [cookie(nomes.acesso, s.acesso, s.expiraEm, c.caminho), cookie(nomes.renovacao, s.renovacao, VIDA_RENOVACAO, c.caminho)];
}

export function cookiesApagados(c: ConfigCookies): string[] {
  const nomes = nomesDosCookies(c);
  return [cookie(nomes.acesso, '', 0, c.caminho), cookie(nomes.renovacao, '', 0, c.caminho)];
}

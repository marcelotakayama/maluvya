// Pedidos HTTP em memória para o roteador, como o Phoenix.ConnTest: sem subir servidor.
import type { Config } from '../../src/config.ts';

export const ORIGEM = 'http://localhost:8081';

export const configTeste = (sobre: Partial<Config> = {}): Config => ({
  supabaseUrl: 'http://supabase.teste',
  chavePublica: 'chave-publica',
  origens: [ORIGEM],
  caminhoCookie: '/functions/v1/api',
  limiteIp: 60,
  limiteEmail: 5,
  janelaLimite: 900,
  ...sobre,
});

type Opcoes = {
  metodo?: string;
  corpo?: unknown;
  /** `null` = sem Origin (app nativo). Padrão: a origem da web. */
  origem?: string | null;
  cookies?: Record<string, string>;
  bearer?: string;
  ip?: string;
  cabecalhos?: Record<string, string>;
};

export function pedido(rota: string, o: Opcoes = {}): Request {
  const h = new Headers(o.cabecalhos);
  const origem = o.origem === undefined ? ORIGEM : o.origem;
  if (origem) h.set('Origin', origem);
  if (o.corpo !== undefined && !h.has('Content-Type')) h.set('Content-Type', 'application/json');
  if (o.cookies) h.set('Cookie', Object.entries(o.cookies).map(([k, v]) => `${k}=${v}`).join('; '));
  if (o.bearer) h.set('Authorization', `Bearer ${o.bearer}`);
  if (o.ip) h.set('cf-connecting-ip', o.ip);
  const metodo = o.metodo ?? (o.corpo === undefined ? 'GET' : 'POST');
  const corpo = o.corpo === undefined ? undefined : typeof o.corpo === 'string' ? o.corpo : JSON.stringify(o.corpo);
  return new Request(`http://localhost/functions/v1/api${rota}`, { method: metodo, headers: h, body: corpo });
}

export async function lerResposta(r: Response) {
  return { status: r.status, corpo: (await r.json().catch(() => null)) as Record<string, unknown> | null, cookies: r.headers.getSetCookie() };
}

import type { PortaAuth } from '../../aplicacao/contas/portas.ts';
import { falha, ok, type Resultado } from '../../dominio/compartilhado/resultado.ts';
import type { ErroAuth, Sessao, TipoCodigo, Usuario } from '../../dominio/contas/tipos.ts';

type Opcoes = {
  url: string;
  chave: string;
  fetch: typeof fetch;
  /**
   * IP de quem fez o pedido, para os limites por IP do Auth. Ele só confia no cabeçalho com a
   * chave secreta e com o repasse ligado no projeto (sem isso, todos contam como o IP da API).
   */
  ip?: string;
};

type Pedido = { metodo: 'GET' | 'POST' | 'PUT'; token?: string; corpo?: unknown };

type CorpoAuth = {
  error_code?: string;
  code?: string | number;
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
  id?: string;
  email?: string;
};

/** Erro do GoTrue: `error_code` nas versões novas, `code` (texto) em algumas rotas. */
const erroDoCorpo = (status: number, corpo: CorpoAuth | null): ErroAuth => ({
  status,
  codigo: corpo?.error_code ?? (typeof corpo?.code === 'string' ? corpo.code : undefined),
});

const usuarioDe = (u: { id?: string; email?: string } | undefined): Usuario | null =>
  u?.id ? { id: u.id, email: u.email ?? '' } : null;

function sessaoDe(corpo: CorpoAuth | null): Sessao | null {
  const usuario = usuarioDe(corpo?.user);
  if (!corpo?.access_token || !corpo.refresh_token || !usuario) return null;
  return { acesso: corpo.access_token, renovacao: corpo.refresh_token, expiraEm: corpo.expires_in ?? 3600, usuario };
}

/** Adaptador da porta de Auth para a API REST do GoTrue (`/auth/v1`), sem SDK. */
export function criarAuthGotrue({ url, chave, fetch, ip }: Opcoes): PortaAuth {
  async function chamar(caminho: string, p: Pedido): Promise<Resultado<CorpoAuth | null, ErroAuth>> {
    const cabecalhos: Record<string, string> = { apikey: chave, Authorization: `Bearer ${p.token ?? chave}` };
    if (ip) cabecalhos['Sb-Forwarded-For'] = ip;
    if (p.corpo !== undefined) cabecalhos['Content-Type'] = 'application/json';
    let r: Response;
    try {
      r = await fetch(`${url}/auth/v1${caminho}`, {
        method: p.metodo,
        headers: cabecalhos,
        body: p.corpo === undefined ? undefined : JSON.stringify(p.corpo),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return falha({ status: 0, codigo: 'sem_conexao' });
    }
    const corpo = (await r.json().catch(() => null)) as CorpoAuth | null;
    return r.ok ? ok(corpo) : falha(erroDoCorpo(r.status, corpo));
  }

  async function comSessao(caminho: string, corpo: unknown): Promise<Resultado<Sessao, ErroAuth>> {
    const r = await chamar(caminho, { metodo: 'POST', corpo });
    if (!r.ok) return r;
    const s = sessaoDe(r.valor);
    return s ? ok(s) : falha({ status: 200, codigo: 'sem_sessao' });
  }

  const vazio = async (caminho: string, p: Pedido): Promise<Resultado<null, ErroAuth>> => {
    const r = await chamar(caminho, p);
    return r.ok ? ok(null) : r;
  };

  return {
    cadastrar: (email, password, data) => vazio('/signup', { metodo: 'POST', corpo: { email, password, data } }),
    reenviarCodigo: (email) => vazio('/resend', { metodo: 'POST', corpo: { type: 'signup', email } }),
    verificarCodigo: (email, token) => comSessao('/verify', { type: 'email' satisfies TipoCodigo, email, token }),
    recuperarSenha: (email) => vazio('/recover', { metodo: 'POST', corpo: { email } }),
    verificarRecuperacao: (email, token) => comSessao('/verify', { type: 'recovery' satisfies TipoCodigo, email, token }),
    pedirTrocaEmail: (token, email) => vazio('/user', { metodo: 'PUT', token, corpo: { email } }),
    enviarCodigoIsca: (token) => vazio('/reauthenticate', { metodo: 'GET', token }),
    async confirmarTrocaEmail(email, token) {
      const r = await chamar('/verify', { metodo: 'POST', corpo: { type: 'email_change' satisfies TipoCodigo, email, token } });
      return r.ok ? ok(sessaoDe(r.valor)) : r;
    },
    entrarComSenha: (email, password) => comSessao('/token?grant_type=password', { email, password }),
    renovar: (refresh_token) => comSessao('/token?grant_type=refresh_token', { refresh_token }),
    async usuarioDoToken(token) {
      const r = await chamar('/user', { metodo: 'GET', token });
      if (!r.ok) return r;
      const u = usuarioDe(r.valor ?? undefined);
      return u ? ok(u) : falha({ status: 200, codigo: 'sem_usuario' });
    },
    definirSenha: (token, password, atual) =>
      vazio('/user', { metodo: 'PUT', token, corpo: atual === undefined ? { password } : { password, current_password: atual } }),
    encerrarSessoes: (token, escopo) => vazio(`/logout?scope=${escopo}`, { metodo: 'POST', token }),
  };
}

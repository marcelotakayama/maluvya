// BFF de autenticação do Maluvya.
//
// Web: a sessão vive em cookies HttpOnly (o token nunca chega ao JS da página).
// Android: só usa /cadastro e /reenviar; o resto vai direto pelo supabase-js,
// com a sessão no Keystore.
//
// Rotas (todas sob /functions/v1/auth):
//   POST /cadastro   { nome, email, senha, maiorDeIdade, aceite }   (web e Android)
//   POST /reenviar   { email }                                      (web e Android)
//   POST /verificar  { email, codigo, senha, nome? } -> cookies     (web)
//   POST /entrar     { email, senha }    -> cookies                 (web)
//   POST /sair                           -> revoga e apaga cookies  (web)
//   GET  /sessao                         -> { logado, email, perfil }(web)
//
// CSRF: rotas com cookie exigem Origin na lista permitida; POST exige JSON
// (força preflight em chamada de outra origem). Cookies SameSite=Lax.
// Logs nunca levam senha, token nem e-mail.

import { createClient, type Session, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4';

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
/** Só para o limite de tentativas (tabela sem acesso para anon/authenticated). Nunca sai da função. */
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY') ?? '';

/** Origens da web que podem usar a sessão por cookie. Produção: https://app.<dominio>. */
const ORIGENS = (Deno.env.get('MALUVYA_ORIGENS') ?? 'http://localhost:8081')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
/** Caminho público da função, para limitar os cookies a ela. */
const CAMINHO_COOKIE = Deno.env.get('MALUVYA_CAMINHO_COOKIE') ?? '/functions/v1/auth';

/** Versão vigente dos Termos e da Política de Privacidade (AAAA-MM-DD). */
const VERSAO_TERMOS = '2026-12-20';
const VERSAO_PRIVACIDADE = '2026-12-20';

/**
 * Limites próprios do BFF (o Auth só limita por IP, e aqui todos chegam com o IP da função).
 * - por IP: pedidos de /cadastro, /reenviar, /verificar e /entrar;
 * - por e-mail: tentativas de senha ou código; login ou código certos zeram a contagem.
 */
const numeroDoEnv = (nome: string, padrao: number) => Number(Deno.env.get(nome) ?? '') || padrao;
const LIMITE_IP = numeroDoEnv('MALUVYA_LIMITE_IP', 60);
const LIMITE_EMAIL = numeroDoEnv('MALUVYA_LIMITE_EMAIL', 5);
const JANELA_LIMITE = 15 * 60; // segundos

const COOKIE_ACESSO = 'mlv_at';
const COOKIE_RENOVACAO = 'mlv_rt';
const VIDA_RENOVACAO = 60 * 60 * 24 * 30; // 30 dias

// ---------------------------------------------------------------------------
// Validação de entrada
// ---------------------------------------------------------------------------
const email = z.string().trim().toLowerCase().email().max(254);
const senha = z.string().min(8).max(72); // 72: limite do bcrypt

const esquemas = {
  cadastro: z.object({
    nome: z.string().trim().min(1).max(80),
    email,
    senha,
    maiorDeIdade: z.literal(true),
    aceite: z.literal(true),
  }),
  reenviar: z.object({ email }),
  // Quem confirma o código manda a senha (e o nome, vindo do cadastro): a conta confirmada
  // fica com os dados de quem provou ter o e-mail, não de quem se cadastrou primeiro.
  verificar: z.object({
    email,
    codigo: z.string().regex(/^\d{6}$/),
    senha: z.string().min(1).max(72),
    nome: z.string().trim().min(1).max(80).optional(),
  }),
  entrar: z.object({ email, senha: z.string().min(1).max(72) }),
};

// ---------------------------------------------------------------------------
// Utilidades HTTP
// ---------------------------------------------------------------------------
function cabecalhosCors(origem: string | null): Headers {
  const h = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin' });
  if (origem && ORIGENS.includes(origem)) {
    h.set('Access-Control-Allow-Origin', origem);
    h.set('Access-Control-Allow-Credentials', 'true');
    h.set('Access-Control-Allow-Headers', 'content-type');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    h.set('Access-Control-Max-Age', '600');
  }
  return h;
}

function json(origem: string | null, status: number, corpo: unknown, cookies: string[] = []): Response {
  const h = cabecalhosCors(origem);
  h.set('Content-Type', 'application/json; charset=utf-8');
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(JSON.stringify(corpo), { status, headers: h });
}

const erro = (origem: string | null, status: number, codigo: string, cookies: string[] = []) =>
  json(origem, status, { erro: codigo }, cookies);

function cookie(nome: string, valor: string, maxAge: number): string {
  // Secure vale também em http://localhost (origem confiável para os navegadores).
  return `${nome}=${valor}; Path=${CAMINHO_COOKIE}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

const cookiesDaSessao = (s: Session) => [
  cookie(COOKIE_ACESSO, s.access_token, s.expires_in ?? 900),
  cookie(COOKIE_RENOVACAO, s.refresh_token, VIDA_RENOVACAO),
];
const cookiesApagados = () => [cookie(COOKIE_ACESSO, '', 0), cookie(COOKIE_RENOVACAO, '', 0)];

function lerCookies(req: Request): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const parte of (req.headers.get('cookie') ?? '').split(';')) {
    const i = parte.indexOf('=');
    if (i > 0) saida[parte.slice(0, i).trim()] = parte.slice(i + 1).trim();
  }
  return saida;
}

/** Maior corpo aceito: os formulários têm poucos campos curtos. */
const MAX_CORPO = 8 * 1024;

type Lido<T> = { ok: true; dados: T } | { ok: false; resposta: (origem: string | null) => Response };
const invalido = { ok: false as const, resposta: (o: string | null) => erro(o, 400, 'dados_invalidos') };
const grande = { ok: false as const, resposta: (o: string | null) => erro(o, 413, 'dados_invalidos') };

/** Lê o corpo até MAX_CORPO bytes; acima disso para de ler (Content-Length mentiroso ou ausente). */
async function lerAteOLimite(req: Request): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array();
  const leitor = req.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_CORPO) {
      await leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
  }
  const saida = new Uint8Array(total);
  let i = 0;
  for (const p of partes) {
    saida.set(p, i);
    i += p.byteLength;
  }
  return saida;
}

async function lerCorpo<T>(req: Request, esquema: z.ZodType<T>): Promise<Lido<T>> {
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return invalido;
  if (Number(req.headers.get('content-length') ?? 0) > MAX_CORPO) return grande;
  const bytes = await lerAteOLimite(req);
  if (!bytes) return grande;
  try {
    const r = esquema.safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    return r.success ? { ok: true, dados: r.data } : invalido;
  } catch {
    return invalido;
  }
}

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------
const opcoesSemSessao = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const clienteAnonimo = () => createClient(URL_SUPABASE, CHAVE_PUBLICA, opcoesSemSessao);
const clienteDoUsuario = (tokenAcesso: string) =>
  createClient(URL_SUPABASE, CHAVE_PUBLICA, {
    ...opcoesSemSessao,
    global: { headers: { Authorization: `Bearer ${tokenAcesso}` } },
  });

const clienteServico = () => createClient(URL_SUPABASE, CHAVE_SERVICO, opcoesSemSessao);

/**
 * IP do cliente: na plataforma do Supabase, `cf-connecting-ip` é posto pela Cloudflare em
 * todo pedido (o cliente não consegue forjá-lo). No Supabase local ninguém o põe: todos os
 * pedidos sem ele dividem a mesma conta, e os testes o mandam para ter uma conta própria.
 */
const ipDoCliente = (req: Request) => req.headers.get('cf-connecting-ip')?.trim() || 'sem-ip';

async function chaveDoLimite(tipo: 'ip' | 'email', valor: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${tipo}:${valor}`)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** true = pode seguir. Se o limite não puder ser conferido, recusa (falha fechada). */
async function consumirLimite(tipo: 'ip' | 'email', valor: string, limite: number): Promise<boolean> {
  const { data, error } = await clienteServico().rpc('consumir_limite', {
    p_chave: await chaveDoLimite(tipo, valor),
    p_limite: limite,
    p_janela_segundos: JANELA_LIMITE,
  });
  if (error) {
    console.error('limite: falha ao conferir', error.code);
    return false;
  }
  return data === true;
}

async function limparLimite(tipo: 'ip' | 'email', valor: string): Promise<void> {
  const { error } = await clienteServico().rpc('limpar_limite', { p_chave: await chaveDoLimite(tipo, valor) });
  if (error) console.error('limite: falha ao limpar', error.code);
}

const muitasTentativas = (origem: string | null) => erro(origem, 429, 'muitas_tentativas');

type Perfil = { nome: string; preferencias: Record<string, unknown> };

async function lerPerfil(cliente: SupabaseClient): Promise<Perfil | null> {
  const { data, error } = await cliente.from('perfis').select('nome, preferencias').maybeSingle();
  if (error) console.error('perfil: falha ao ler', error.code);
  return (data as Perfil | null) ?? null;
}

type SessaoAtual = { tokenAcesso: string; email: string; novos: Session | null };

/** Sessão a partir dos cookies, renovando com o refresh token se o de acesso expirou. */
async function sessaoDosCookies(req: Request): Promise<SessaoAtual | null> {
  const c = lerCookies(req);
  const auth = clienteAnonimo().auth;
  if (c[COOKIE_ACESSO]) {
    const { data, error } = await auth.getUser(c[COOKIE_ACESSO]);
    if (!error && data.user) return { tokenAcesso: c[COOKIE_ACESSO], email: data.user.email ?? '', novos: null };
  }
  if (c[COOKIE_RENOVACAO]) {
    const { data, error } = await auth.refreshSession({ refresh_token: c[COOKIE_RENOVACAO] });
    if (!error && data.session) {
      return { tokenAcesso: data.session.access_token, email: data.session.user.email ?? '', novos: data.session };
    }
  }
  return null;
}

/** Revoga o refresh token desta sessão no servidor do Auth. */
async function revogar(tokenAcesso: string): Promise<void> {
  const r = await fetch(`${URL_SUPABASE}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${tokenAcesso}` },
  });
  if (!r.ok && r.status !== 401 && r.status !== 403) console.error('sair: falha ao revogar', r.status);
}

async function chamarAuth(caminho: string, token: string, metodo: 'POST' | 'PUT', corpo?: unknown): Promise<Response> {
  return await fetch(`${URL_SUPABASE}/auth/v1${caminho}`, {
    method: metodo,
    headers: { apikey: CHAVE_PUBLICA, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
}

/**
 * Depois do código: a senha passa a ser a de quem confirmou, e outras sessões caem.
 * Sem isso, quem cadastrou o e-mail de outra pessoa antes dela ficaria com a senha
 * da conta que a dona confirmou. "same_password" é o caso de quem veio pelo login.
 */
async function assumirConta(token: string, novaSenha: string): Promise<boolean> {
  const r = await chamarAuth('/user', token, 'PUT', { password: novaSenha });
  if (!r.ok) {
    const corpo = (await r.json().catch(() => null)) as { error_code?: string; code?: string } | null;
    if ((corpo?.error_code ?? corpo?.code) !== 'same_password') {
      console.error('verificar: falha ao definir a senha', r.status, corpo?.error_code ?? '');
      return false;
    }
  }
  const s = await chamarAuth('/logout?scope=others', token, 'POST');
  if (!s.ok) console.error('verificar: falha ao encerrar outras sessões', s.status);
  return true;
}

/** Erros do Auth que viram código para o app; o resto é genérico. */
function codigoDoAuth(e: { code?: string; status?: number }): { status: number; codigo: string } {
  switch (e.code) {
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return { status: 429, codigo: 'muitas_tentativas' };
    case 'weak_password':
      return { status: 400, codigo: 'senha_fraca' };
    case 'invalid_credentials':
      return { status: 401, codigo: 'credenciais' };
    case 'email_not_confirmed':
      return { status: 403, codigo: 'email_nao_confirmado' };
    case 'otp_expired':
      return { status: 400, codigo: 'codigo_invalido' };
    default:
      if (e.status === 429) return { status: 429, codigo: 'muitas_tentativas' };
      return { status: 400, codigo: 'falha' };
  }
}

// ---------------------------------------------------------------------------
// Senha vazada: Have I Been Pwned por k-anonimato (só 5 caracteres do SHA-1 saem daqui).
// Se o serviço não responder, o cadastro segue: a regra é de proteção, não de bloqueio.
// ---------------------------------------------------------------------------
async function senhaVazada(texto: string): Promise<boolean> {
  try {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(texto)));
    const hash = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return false;
    const sufixo = hash.slice(5);
    return (await r.text()).split('\n').some((linha) => {
      const [s, n] = linha.trim().split(':');
      return s === sufixo && Number(n) > 0;
    });
  } catch {
    console.warn('cadastro: checagem de senha vazada indisponível');
    return false;
  }
}

// ---------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------
/** Erros que só acontecem com e-mail já cadastrado: respondidos como sucesso. */
const NAO_REVELAR = new Set(['user_already_exists', 'email_exists', 'over_email_send_rate_limit']);

async function cadastro(req: Request, origem: string | null): Promise<Response> {
  const lido = await lerCorpo(req, esquemas.cadastro);
  if (!lido.ok) return lido.resposta(origem);
  const d = lido.dados;
  if (await senhaVazada(d.senha)) return erro(origem, 400, 'senha_vazada');

  const { error } = await clienteAnonimo().auth.signUp({
    email: d.email,
    password: d.senha,
    options: {
      data: {
        nome: d.nome,
        maior_de_idade: true,
        termos_versao: VERSAO_TERMOS,
        privacidade_versao: VERSAO_PRIVACIDADE,
      },
    },
  });
  if (error) {
    const { status, codigo } = codigoDoAuth(error);
    // E-mail já cadastrado não é revelado: a resposta é a mesma do sucesso. O limite de
    // envio por endereço (max_frequency) também só acontece com e-mail existente.
    if (NAO_REVELAR.has(error.code ?? '')) return json(origem, 200, { ok: true });
    if (codigo === 'falha') console.error('cadastro: falha', error.code ?? error.status);
    return erro(origem, status, codigo);
  }
  return json(origem, 200, { ok: true });
}

async function reenviar(req: Request, origem: string | null): Promise<Response> {
  const lido = await lerCorpo(req, esquemas.reenviar);
  if (!lido.ok) return lido.resposta(origem);
  const d = lido.dados;
  const { error } = await clienteAnonimo().auth.resend({ type: 'signup', email: d.email });
  if (error && !NAO_REVELAR.has(error.code ?? '')) {
    const { status, codigo } = codigoDoAuth(error);
    if (status === 429) return erro(origem, status, codigo);
  }
  // Mesma resposta para e-mail existente ou não (a espera de 60 s fica na tela).
  return json(origem, 200, { ok: true });
}

async function verificar(req: Request, origem: string | null): Promise<Response> {
  const lido = await lerCorpo(req, esquemas.verificar);
  if (!lido.ok) return lido.resposta(origem);
  const d = lido.dados;
  if (!(await consumirLimite('email', d.email, LIMITE_EMAIL))) return muitasTentativas(origem);
  const { data, error } = await clienteAnonimo().auth.verifyOtp({ email: d.email, token: d.codigo, type: 'email' });
  if (error || !data.session) {
    const { status, codigo } = error ? codigoDoAuth(error) : { status: 400, codigo: 'falha' };
    return erro(origem, status === 429 ? 429 : 400, status === 429 ? codigo : 'codigo_invalido');
  }
  await limparLimite('email', d.email);
  const token = data.session.access_token;
  if (!(await assumirConta(token, d.senha))) {
    await chamarAuth('/logout?scope=global', token, 'POST');
    return erro(origem, 400, 'falha');
  }
  const cliente = clienteDoUsuario(token);
  if (d.nome) {
    const { error: e } = await cliente.from('perfis').update({ nome: d.nome }).eq('id', data.session.user.id);
    if (e) console.error('verificar: falha ao gravar o nome', e.code);
  }
  const perfil = await lerPerfil(cliente);
  return json(origem, 200, { logado: true, email: data.session.user.email, perfil }, cookiesDaSessao(data.session));
}

async function entrar(req: Request, origem: string | null): Promise<Response> {
  const lido = await lerCorpo(req, esquemas.entrar);
  if (!lido.ok) return lido.resposta(origem);
  const d = lido.dados;
  if (!(await consumirLimite('email', d.email, LIMITE_EMAIL))) return muitasTentativas(origem);
  const { data, error } = await clienteAnonimo().auth.signInWithPassword({ email: d.email, password: d.senha });
  if (error || !data.session) {
    const { status, codigo } = error ? codigoDoAuth(error) : { status: 400, codigo: 'falha' };
    // Senha certa de conta ainda não confirmada não é tentativa errada.
    if (codigo === 'email_nao_confirmado') await limparLimite('email', d.email);
    return erro(origem, status, codigo);
  }
  await limparLimite('email', d.email);
  const perfil = await lerPerfil(clienteDoUsuario(data.session.access_token));
  return json(origem, 200, { logado: true, email: data.session.user.email, perfil }, cookiesDaSessao(data.session));
}

async function sair(req: Request, origem: string | null): Promise<Response> {
  const s = await sessaoDosCookies(req);
  if (s) await revogar(s.tokenAcesso);
  return json(origem, 200, { ok: true }, cookiesApagados());
}

async function sessao(req: Request, origem: string | null): Promise<Response> {
  const s = await sessaoDosCookies(req);
  if (!s) {
    const tinhaCookie = Object.keys(lerCookies(req)).some((k) => k === COOKIE_ACESSO || k === COOKIE_RENOVACAO);
    return json(origem, 200, { logado: false }, tinhaCookie ? cookiesApagados() : []);
  }
  const perfil = await lerPerfil(clienteDoUsuario(s.tokenAcesso));
  return json(origem, 200, { logado: true, email: s.email, perfil }, s.novos ? cookiesDaSessao(s.novos) : []);
}

type Rota = {
  metodo: 'GET' | 'POST';
  /** Usa cookie de sessão: exige Origin permitida (CSRF). */
  comCookie: boolean;
  /** Conta no limite por IP (rotas que falam com o Auth em nome de alguém sem sessão). */
  limitada?: true;
  fazer: (req: Request, origem: string | null) => Promise<Response>;
};

const ROTAS: Record<string, Rota> = {
  '/cadastro': { metodo: 'POST', comCookie: false, limitada: true, fazer: cadastro },
  '/reenviar': { metodo: 'POST', comCookie: false, limitada: true, fazer: reenviar },
  '/verificar': { metodo: 'POST', comCookie: true, limitada: true, fazer: verificar },
  '/entrar': { metodo: 'POST', comCookie: true, limitada: true, fazer: entrar },
  '/sair': { metodo: 'POST', comCookie: true, fazer: sair },
  '/sessao': { metodo: 'GET', comCookie: true, fazer: sessao },
};

Deno.serve(async (req) => {
  const origem = req.headers.get('origin');
  const caminho = new URL(req.url).pathname.replace(/^.*?\/auth(?=\/|$)/, '') || '/';
  const rota = ROTAS[caminho];

  if (req.method === 'OPTIONS') {
    if (!origem || !ORIGENS.includes(origem)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: cabecalhosCors(origem) });
  }
  if (!rota) return erro(origem, 404, 'nao_encontrado');
  if (req.method !== rota.metodo) return erro(origem, 405, 'metodo');

  // Navegador de outra origem: recusado sempre. Sem Origin (app nativo): só rotas sem cookie.
  if (origem && !ORIGENS.includes(origem)) return erro(null, 403, 'origem');
  if (rota.comCookie && !origem) return erro(null, 403, 'origem');

  try {
    if (rota.limitada && !(await consumirLimite('ip', ipDoCliente(req), LIMITE_IP))) return muitasTentativas(origem);
    return await rota.fazer(req, origem);
  } catch (e) {
    console.error('auth: erro inesperado', e instanceof Error ? e.name : 'desconhecido');
    return erro(origem, 500, 'falha');
  }
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarAuthGotrue } from '../../../src/adaptadores/saida/gotrue.ts';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';
import { fetchFalso, respostaJson } from '../../support/fakes.ts';

const URL_AUTH = 'http://supabase.teste';
const corpoSessao = {
  access_token: 'at',
  refresh_token: 'rt',
  expires_in: 900,
  user: { id: 'u1', email: 'ana@example.com' },
};
const sessaoEsperada = {
  acesso: 'at',
  renovacao: 'rt',
  expiraEm: 900,
  usuario: { id: 'u1', email: 'ana@example.com', fatorId: null, forte: false },
};

function montar(responder: (url: string, init: RequestInit) => Response | Promise<Response>) {
  const f = fetchFalso(responder);
  return { auth: criarAuthGotrue({ url: URL_AUTH, chave: 'chave', fetch: f }), f };
}

const cabecalhos = (init: RequestInit | undefined) => init?.headers as Record<string, string>;
const corpo = (init: RequestInit | undefined) => JSON.parse(String(init?.body)) as unknown;

describe('criarAuthGotrue/1 · pedidos', () => {
  it('cadastrar: POST /signup com e-mail, senha e metadados', async () => {
    const { auth, f } = montar(() => respostaJson(200, { id: 'u1' }));
    assert.deepEqual(await auth.cadastrar('ana@example.com', 's', { nome: 'Ana' }), ok(null));
    const p = f.pedidos[0]!;
    assert.equal(p.url, `${URL_AUTH}/auth/v1/signup`);
    assert.equal(p.init.method, 'POST');
    assert.deepEqual(corpo(p.init), { email: 'ana@example.com', password: 's', data: { nome: 'Ana' } });
    assert.equal(cabecalhos(p.init).apikey, 'chave');
    assert.equal(cabecalhos(p.init).Authorization, 'Bearer chave');
    assert.equal(cabecalhos(p.init)['Content-Type'], 'application/json');
  });

  it('reenviarCodigo: POST /resend do tipo signup', async () => {
    const { auth, f } = montar(() => respostaJson(200, {}));
    await auth.reenviarCodigo('ana@example.com');
    assert.equal(f.pedidos[0]?.url, `${URL_AUTH}/auth/v1/resend`);
    assert.deepEqual(corpo(f.pedidos[0]?.init), { type: 'signup', email: 'ana@example.com' });
  });

  it('enviarCodigoAcesso: POST /otp, sem criar conta', async () => {
    const { auth, f } = montar(() => respostaJson(200, {}));
    assert.deepEqual(await auth.enviarCodigoAcesso('ana@example.com'), ok(null));
    assert.equal(f.pedidos[0]?.url, `${URL_AUTH}/auth/v1/otp`);
    assert.deepEqual(corpo(f.pedidos[0]?.init), { email: 'ana@example.com', create_user: false });
  });

  it('verificarCodigo: POST /verify do tipo email e devolve a sessão', async () => {
    const { auth, f } = montar(() => respostaJson(200, corpoSessao));
    assert.deepEqual(await auth.verificarCodigo('ana@example.com', '123456'), ok(sessaoEsperada));
    assert.deepEqual(corpo(f.pedidos[0]?.init), { type: 'email', email: 'ana@example.com', token: '123456' });
  });

  it('entrarComSenha: grant password', async () => {
    const { auth, f } = montar(() => respostaJson(200, corpoSessao));
    assert.deepEqual(await auth.entrarComSenha('ana@example.com', 's'), ok(sessaoEsperada));
    assert.equal(f.pedidos[0]?.url, `${URL_AUTH}/auth/v1/token?grant_type=password`);
  });

  it('renovar: grant refresh_token', async () => {
    const { auth, f } = montar(() => respostaJson(200, corpoSessao));
    assert.deepEqual(await auth.renovar('rt'), ok(sessaoEsperada));
    assert.equal(f.pedidos[0]?.url, `${URL_AUTH}/auth/v1/token?grant_type=refresh_token`);
    assert.deepEqual(corpo(f.pedidos[0]?.init), { refresh_token: 'rt' });
  });

  it('usuarioDoToken: GET /user com o token do usuário, sem corpo', async () => {
    const { auth, f } = montar(() => respostaJson(200, { id: 'u1', email: 'ana@example.com' }));
    assert.deepEqual(await auth.usuarioDoToken('at'), ok({ id: 'u1', email: 'ana@example.com', fatorId: null, forte: false }));
    const p = f.pedidos[0]!;
    assert.equal(p.init.method, 'GET');
    assert.equal(cabecalhos(p.init).Authorization, 'Bearer at');
    assert.equal(cabecalhos(p.init)['Content-Type'], undefined);
    assert.equal(p.init.body, undefined);
  });

  it('definirSenha: PUT /user com o token do usuário', async () => {
    const { auth, f } = montar(() => respostaJson(200, {}));
    assert.deepEqual(await auth.definirSenha('at', 'nova'), ok(null));
    assert.equal(f.pedidos[0]?.init.method, 'PUT');
    assert.deepEqual(corpo(f.pedidos[0]?.init), { password: 'nova' });
  });

  it('encerrarSessoes: POST /logout com o escopo', async () => {
    const { auth, f } = montar(() => new Response(null, { status: 204 }));
    assert.deepEqual(await auth.encerrarSessoes('at', 'others'), ok(null));
    assert.equal(f.pedidos[0]?.url, `${URL_AUTH}/auth/v1/logout?scope=others`);
  });
});

describe('criarAuthGotrue/1 · erros', () => {
  it('lê o error_code das versões novas do GoTrue', async () => {
    const { auth } = montar(() => respostaJson(400, { code: 400, error_code: 'invalid_credentials', msg: 'x' }));
    assert.deepEqual(await auth.entrarComSenha('a', 'b'), falha({ status: 400, codigo: 'invalid_credentials' }));
  });

  it('aceita o código em `code` quando ele é texto', async () => {
    const { auth } = montar(() => respostaJson(422, { code: 'weak_password' }));
    assert.deepEqual(await auth.cadastrar('a', 'b', {}), falha({ status: 422, codigo: 'weak_password' }));
  });

  it('corpo que não é JSON: só o status', async () => {
    const { auth } = montar(() => new Response('erro', { status: 502 }));
    assert.deepEqual(await auth.reenviarCodigo('a'), falha({ status: 502, codigo: undefined }));
  });

  it('rede fora do ar: status 0', async () => {
    const { auth } = montar(() => Promise.reject(new TypeError('fetch failed')));
    assert.deepEqual(await auth.usuarioDoToken('at'), falha({ status: 0, codigo: 'sem_conexao' }));
  });

  it('resposta 200 sem sessão completa é falha', async () => {
    const { auth } = montar(() => respostaJson(200, { access_token: 'at', user: { id: 'u1' } }));
    assert.deepEqual(await auth.verificarCodigo('a', '1'), falha({ status: 200, codigo: 'sem_sessao' }));
  });

  it('resposta 200 sem usuário é falha', async () => {
    const { auth } = montar(() => respostaJson(200, {}));
    assert.deepEqual(await auth.usuarioDoToken('at'), falha({ status: 200, codigo: 'sem_usuario' }));
  });

  it('erro HTTP em rota com sessão passa o erro adiante', async () => {
    const { auth } = montar(() => respostaJson(400, { error_code: 'refresh_token_not_found' }));
    assert.deepEqual(await auth.renovar('rt'), falha({ status: 400, codigo: 'refresh_token_not_found' }));
  });

  it('sem expires_in, assume uma hora; usuário sem e-mail fica com e-mail vazio', async () => {
    const { auth } = montar(() => respostaJson(200, { access_token: 'at', refresh_token: 'rt', user: { id: 'u1' } }));
    assert.deepEqual(
      await auth.entrarComSenha('a', 'b'),
      ok({ acesso: 'at', renovacao: 'rt', expiraEm: 3600, usuario: { id: 'u1', email: '', fatorId: null, forte: false } }),
    );
  });
});

// Contrato com o GoTrue de verdade (Supabase local): confirma os códigos de erro que as regras usam.
describe('criarAuthGotrue/1 · contra o Auth local', () => {
  const auth = criarAuthGotrue({
    url: process.env.MALUVYA_SUPABASE_URL ?? 'http://127.0.0.1:54321',
    chave: process.env.MALUVYA_CHAVE_PUBLICA ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH',
    fetch,
  });

  it('senha errada devolve invalid_credentials', async () => {
    const r = await auth.entrarComSenha(`ninguem-${Date.now()}@example.com`, 'errada-123');
    assert.deepEqual(r, falha({ status: 400, codigo: 'invalid_credentials' }));
  });

  it('token inválido não traz usuário', async () => {
    const r = await auth.usuarioDoToken('invalido');
    assert.equal(r.ok, false);
  });
});

describe('criarAuthGotrue/1 · recuperação, senha e troca de e-mail', () => {
  const casos: [string, (a: ReturnType<typeof criarAuthGotrue>) => Promise<unknown>, string, string, unknown][] = [
    ['recuperarSenha', (a) => a.recuperarSenha('a@example.com'), 'POST', '/recover', { email: 'a@example.com' }],
    [
      'verificarRecuperacao',
      (a) => a.verificarRecuperacao('a@example.com', '1'),
      'POST',
      '/verify',
      { type: 'recovery', email: 'a@example.com', token: '1' },
    ],
    ['pedirTrocaEmail', (a) => a.pedirTrocaEmail('at', 'b@example.com'), 'PUT', '/user', { email: 'b@example.com' }],
    [
      'confirmarTrocaEmail',
      (a) => a.confirmarTrocaEmail('b@example.com', '2'),
      'POST',
      '/verify',
      { type: 'email_change', email: 'b@example.com', token: '2' },
    ],
    [
      'definirSenha com a atual',
      (a) => a.definirSenha('at', 'nova', 'velha'),
      'PUT',
      '/user',
      { password: 'nova', current_password: 'velha' },
    ],
  ];
  for (const [nome, fazer, metodo, caminho, esperado] of casos) {
    it(`${nome}: ${metodo} ${caminho}`, async () => {
      const { auth, f } = montar(() => respostaJson(200, corpoSessao));
      await fazer(auth);
      assert.deepEqual(
        [f.pedidos[0]?.init.method, f.pedidos[0]?.url, corpo(f.pedidos[0]?.init)],
        [metodo, `${URL_AUTH}/auth/v1${caminho}`, esperado],
      );
    });
  }

  it('enviarCodigoIsca: GET /reauthenticate com o token, sem corpo', async () => {
    const { auth, f } = montar(() => respostaJson(200, {}));
    assert.deepEqual(await auth.enviarCodigoIsca('at'), ok(null));
    assert.deepEqual(
      [f.pedidos[0]?.url, f.pedidos[0]?.init.method, f.pedidos[0]?.init.body],
      [`${URL_AUTH}/auth/v1/reauthenticate`, 'GET', undefined],
    );
    assert.equal(cabecalhos(f.pedidos[0]?.init).Authorization, 'Bearer at');
  });

  it('confirmarTrocaEmail: sem sessão enquanto falta o outro lado; erro passa adiante', async () => {
    assert.deepEqual(await montar(() => respostaJson(200, { msg: 'falta o outro' })).auth.confirmarTrocaEmail('a', '1'), ok(null));
    assert.deepEqual(
      await montar(() => respostaJson(403, { error_code: 'otp_expired' })).auth.confirmarTrocaEmail('a', '1'),
      falha({ status: 403, codigo: 'otp_expired' }),
    );
  });

  it('repassa o IP de quem pediu só quando ele é informado', async () => {
    const f = fetchFalso(() => respostaJson(200, {}));
    await criarAuthGotrue({ url: URL_AUTH, chave: 'c', fetch: f, ip: '10.0.0.1' }).recuperarSenha('a');
    await criarAuthGotrue({ url: URL_AUTH, chave: 'c', fetch: f }).recuperarSenha('a');
    assert.deepEqual(
      f.pedidos.map((p) => cabecalhos(p.init)['Sb-Forwarded-For']),
      ['10.0.0.1', undefined],
    );
  });
});

describe('criarAuthGotrue/1 · duas etapas', () => {
  const jwt = (dados: unknown) => `x.${Buffer.from(JSON.stringify(dados)).toString('base64url')}.y`;
  it('lê do Auth o autenticador confirmado e, do token, se a sessão passou pela segunda etapa', async () => {
    const factors = [
      { id: 'novo', status: 'unverified', factor_type: 'totp' },
      { id: 'sms', status: 'verified', factor_type: 'phone' },
      { id: 'f1', status: 'verified', factor_type: 'totp' },
    ];
    const { auth } = montar(() => respostaJson(200, { id: 'u1', email: 'a', factors }));
    const lido = async (token: string) => {
      const r = await auth.usuarioDoToken(token);
      return r.ok && [r.valor.fatorId, r.valor.forte];
    };
    assert.deepEqual(await lido(jwt({ aal: 'aal2' })), ['f1', true]);
    assert.deepEqual(await lido(jwt({ aal: 'aal1' })), ['f1', false]);
    assert.deepEqual(await lido('sem-pontos'), ['f1', false]);
  });
  it('iniciarFator: POST /factors e devolve o segredo', async () => {
    const { auth, f } = montar(() => respostaJson(200, { id: 'f1', totp: { secret: 'S', uri: 'otpauth://x', qr_code: '<svg/>' } }));
    assert.deepEqual(await auth.iniciarFator('at'), ok({ fatorId: 'f1', segredo: 'S', uri: 'otpauth://x', qr: '<svg/>' }));
    const p = f.pedidos[0]!;
    assert.deepEqual([p.url, cabecalhos(p.init).Authorization], [`${URL_AUTH}/auth/v1/factors`, 'Bearer at']);
    const { friendly_name, ...resto } = corpo(p.init) as Record<string, string>;
    assert.deepEqual(resto, { factor_type: 'totp', issuer: 'Maluvya' });
    assert.match(friendly_name!, /^Maluvya [0-9a-f]{8}$/);
  });
  it('iniciarFator: erro e resposta vazia são falha', async () => {
    assert.deepEqual(
      await montar(() => respostaJson(422, { error_code: 'x' })).auth.iniciarFator('at'),
      falha({ status: 422, codigo: 'x' }),
    );
    assert.deepEqual(
      await montar(() => new Response('', { status: 200 })).auth.iniciarFator('at'),
      falha({ status: 200, codigo: 'sem_fator' }),
    );
  });
  it('verificarFator: pede o desafio e manda o código com o token da pessoa', async () => {
    const { auth, f } = montar((url) => respostaJson(200, url.endsWith('/challenge') ? { id: 'd1' } : corpoSessao));
    assert.deepEqual(await auth.verificarFator('at', 'f1', '123456'), ok(sessaoEsperada));
    assert.deepEqual(
      f.pedidos.map((p) => p.url.replace(`${URL_AUTH}/auth/v1`, '')),
      ['/factors/f1/challenge', '/factors/f1/verify'],
    );
    assert.deepEqual(
      [corpo(f.pedidos[1]?.init), cabecalhos(f.pedidos[1]?.init).Authorization],
      [{ challenge_id: 'd1', code: '123456' }, 'Bearer at'],
    );
  });
  it('verificarFator: desafio recusado para ali', async () => {
    const { auth, f } = montar(() => respostaJson(429, {}));
    assert.deepEqual(await auth.verificarFator('at', 'f1', '1'), falha({ status: 429, codigo: undefined }));
    assert.equal(f.pedidos.length, 1);
  });
  it('removerFator: DELETE /factors/:id', async () => {
    const { auth, f } = montar(() => respostaJson(200, { id: 'f1' }));
    assert.deepEqual(await auth.removerFator('at', 'f1'), ok(null));
    assert.deepEqual([f.pedidos[0]?.init.method, f.pedidos[0]?.url], ['DELETE', `${URL_AUTH}/auth/v1/factors/f1`]);
  });
});

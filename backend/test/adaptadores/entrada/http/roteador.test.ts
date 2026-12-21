// A porta de entrada inteira, com pedidos em memória e dublês nos contextos.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador, ipDoCliente, ROTAS } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha, ok } from '../../../../src/dominio/compartilhado/resultado.ts';
import { CABECALHO_IP, configTeste, lerResposta, ORIGEM, pedido } from '../../../support/conn.ts';
import { dadosCadastro, perfil, sessao, usuario } from '../../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas, limitesFalsos, type DepsFalsas } from '../../../support/fakes.ts';

const api = (deps: DepsFalsas = depsFalsas(), config = configTeste()) => criarRoteador(deps, config);
const chamar = async (req: Request, deps?: DepsFalsas) => lerResposta(await api(deps)(req));

describe('ipDoCliente/2', () => {
  it('lê o cabeçalho configurado', () => {
    assert.equal(ipDoCliente(pedido('/', { ip: ' 10.0.0.1 ' }), CABECALHO_IP), '10.0.0.1');
  });

  it('em lista separada por vírgula, fica com o primeiro', () => {
    assert.equal(ipDoCliente(pedido('/', { cabecalhos: { 'fly-client-ip': '10.0.0.2, 10.0.0.3' } }), 'fly-client-ip'), '10.0.0.2');
  });

  it('sem o cabeçalho, todos dividem a mesma conta', () => {
    assert.equal(ipDoCliente(pedido('/'), CABECALHO_IP), 'sem-ip');
  });
});

describe('criarRoteador/2 · caminhos', () => {
  it('a query string não muda a rota', async () => {
    assert.equal((await api()(pedido('/contas/sessao?x=1'))).status, 200);
  });

  it('nome herdado de Object não é rota', async () => {
    assert.equal((await api()(pedido('/toString'))).status, 404);
  });
});

describe('criarRoteador/2 · porta de entrada', () => {
  it('preflight de origem permitida: 204 com CORS', async () => {
    const r = await api()(pedido('/contas/entrar', { metodo: 'OPTIONS' }));
    assert.equal(r.status, 204);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGEM);
  });

  it('preflight de outra origem ou sem origem: 403', async () => {
    assert.equal((await api()(pedido('/contas/entrar', { metodo: 'OPTIONS', origem: 'https://malicioso.example' }))).status, 403);
    assert.equal((await api()(pedido('/contas/entrar', { metodo: 'OPTIONS', origem: null }))).status, 403);
  });

  it('rota desconhecida: 404', async () => {
    assert.deepEqual((await chamar(pedido('/nada'))).corpo, { erro: 'nao_encontrado' });
  });

  it('método errado: 405', async () => {
    assert.equal((await chamar(pedido('/contas/sessao', { metodo: 'DELETE' }))).status, 405);
  });

  it('navegador de outra origem: 403 sem CORS', async () => {
    const r = await api()(pedido('/contas/entrar', { corpo: {}, origem: 'https://malicioso.example' }));
    assert.equal(r.status, 403);
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
  });

  it('rota só do nativo chamada pela web: 403', async () => {
    assert.equal((await chamar(pedido('/contas/renovar', { corpo: { renovacao: 'r' } }))).status, 403);
  });

  it('rotas limitadas gastam o limite por IP; acima dele, 429', async () => {
    const deps = depsFalsas({ limites: limitesFalsos() });
    const app = api(deps, configTeste({ limiteIp: 1 }));
    await app(pedido('/contas/reenviar', { corpo: { email: 'a@example.com' }, ip: '10.0.0.9' }));
    const r = await lerResposta(await app(pedido('/contas/reenviar', { corpo: { email: 'a@example.com' }, ip: '10.0.0.9' })));
    assert.deepEqual([r.status, r.corpo], [429, { erro: 'muitas_tentativas' }]);
  });

  it('rotas sem limite não gastam o limite por IP', async () => {
    const deps = depsFalsas();
    await api(deps)(pedido('/contas/sessao'));
    assert.deepEqual(deps.limites.chamadas, []);
  });

  it('toda rota declarada tem método, modos e ação', () => {
    for (const [caminho, rota] of Object.entries(ROTAS)) {
      assert.match(caminho, /^\/(contas|admin)\//);
      assert.ok(rota.modos.length > 0 && typeof rota.fazer === 'function', caminho);
    }
  });

  it('erro inesperado: 500 genérico, com só o nome do erro no log', async () => {
    const deps = depsFalsas({ auth: authFalso({ usuarioDoToken: () => Promise.reject(new RangeError('segredo')) }) });
    let r: Awaited<ReturnType<typeof lerResposta>> | undefined;
    const log = await capturarLog(async () => (r = await chamar(pedido('/contas/sessao', { cookies: { mlv_at: 'a' } }), deps)));
    assert.deepEqual([r?.status, r?.corpo], [500, { erro: 'falha' }]);
    assert.deepEqual(log, [['api: erro inesperado', 'RangeError']]);
  });
});

describe('POST /contas/cadastro', () => {
  it('sucesso: { ok: true }, na web e no nativo', async () => {
    for (const origem of [ORIGEM, null]) {
      const r = await chamar(pedido('/contas/cadastro', { corpo: dadosCadastro(), origem }));
      assert.deepEqual([r.status, r.corpo], [200, { ok: true }]);
    }
  });

  it('dados inválidos: 400 com a mensagem de cada campo', async () => {
    const r = await chamar(pedido('/contas/cadastro', { corpo: dadosCadastro({ nome: '' }) }));
    assert.deepEqual([r.status, r.corpo], [400, { erro: 'dados_invalidos', campos: { nome: 'Informe seu nome.' } }]);
  });

  it('JSON quebrado: 400; corpo grande: 413', async () => {
    assert.equal((await chamar(pedido('/contas/cadastro', { corpo: '{x' }))).status, 400);
    assert.equal((await chamar(pedido('/contas/cadastro', { corpo: JSON.stringify({ nome: 'x'.repeat(9000) }) }))).status, 413);
  });

  it('erro de regra vira o status correspondente', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ codigo: 'weak_password' }) }) });
    const r = await chamar(pedido('/contas/cadastro', { corpo: dadosCadastro() }), deps);
    assert.deepEqual([r.status, r.corpo], [400, { erro: 'senha_fraca' }]);
  });
});

describe('POST /contas/reenviar', () => {
  it('sucesso: { ok: true }', async () => {
    assert.deepEqual((await chamar(pedido('/contas/reenviar', { corpo: { email: 'a@example.com' } }))).corpo, { ok: true });
  });

  it('falha de regra: código de erro', async () => {
    const deps = depsFalsas({ auth: authFalso({ reenviarCodigo: async () => falha({ status: 429 }) }) });
    assert.equal((await chamar(pedido('/contas/reenviar', { corpo: { email: 'a@example.com' } }), deps)).status, 429);
  });

  it('corpo inválido: 400', async () => {
    assert.equal((await chamar(pedido('/contas/reenviar', { corpo: 'x' }))).status, 400);
  });
});

describe('POST /contas/verificar e /contas/entrar', () => {
  const s = sessao({ acesso: 'at', renovacao: 'rt', expiraEm: 900 });
  const deps = () => depsFalsas({ auth: authFalso({ verificarCodigo: async () => ok(s), entrarComSenha: async () => ok(s) }) });
  const entradas = {
    '/contas/verificar': { email: 'ana@example.com', codigo: '123456', senha: 'x' },
    '/contas/entrar': { email: 'ana@example.com', senha: 'x' },
  };

  for (const [rota, corpo] of Object.entries(entradas)) {
    it(`${rota} na web: perfil no corpo e tokens só em cookie HttpOnly`, async () => {
      const r = await chamar(pedido(rota, { corpo }), deps());
      assert.deepEqual(r.corpo, { logado: true, email: s.usuario.email, perfil: perfil() });
      assert.equal(r.cookies.length, 2);
      assert.ok(r.cookies.every((c) => c.includes('HttpOnly')));
      assert.equal('sessao' in (r.corpo ?? {}), false);
    });

    it(`${rota} no nativo: tokens no corpo e nenhum cookie`, async () => {
      const r = await chamar(pedido(rota, { corpo, origem: null }), deps());
      assert.deepEqual(r.corpo?.sessao, { acesso: 'at', renovacao: 'rt', expiraEm: 900 });
      assert.deepEqual(r.cookies, []);
    });

    it(`${rota} com corpo inválido: 400`, async () => {
      assert.equal((await chamar(pedido(rota, { corpo: '{' }))).status, 400);
    });
  }

  it('credenciais erradas: 401', async () => {
    const d = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    assert.deepEqual((await chamar(pedido('/contas/entrar', { corpo: entradas['/contas/entrar'] }), d)).corpo, { erro: 'credenciais' });
  });

  it('código errado: 400', async () => {
    const d = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ codigo: 'otp_expired' }) }) });
    assert.equal((await chamar(pedido('/contas/verificar', { corpo: entradas['/contas/verificar'] }), d)).status, 400);
  });
});

describe('POST /contas/renovar (nativo)', () => {
  it('devolve a sessão nova', async () => {
    const s = sessao({ acesso: 'at2', renovacao: 'rt2', expiraEm: 900 });
    const d = depsFalsas({ auth: authFalso({ renovar: async () => ok(s) }) });
    const r = await chamar(pedido('/contas/renovar', { corpo: { renovacao: 'rt' }, origem: null }), d);
    assert.deepEqual(r.corpo, { sessao: { acesso: 'at2', renovacao: 'rt2', expiraEm: 900 } });
  });

  it('token recusado: 401', async () => {
    const d = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status: 400 }) }) });
    assert.equal((await chamar(pedido('/contas/renovar', { corpo: { renovacao: 'rt' }, origem: null }), d)).status, 401);
  });

  it('corpo inválido: 400', async () => {
    assert.equal((await chamar(pedido('/contas/renovar', { corpo: '{', origem: null }))).status, 400);
  });
});

describe('GET /contas/sessao', () => {
  it('web com cookie válido: logado, sem regravar cookies', async () => {
    const r = await chamar(pedido('/contas/sessao', { cookies: { mlv_at: 'at' } }));
    assert.deepEqual(r.corpo, { logado: true, email: usuario().email, perfil: perfil() });
    assert.deepEqual(r.cookies, []);
  });

  it('web com token renovado: regrava os cookies', async () => {
    const d = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }) }) });
    const r = await chamar(pedido('/contas/sessao', { cookies: { mlv_at: 'velho', mlv_rt: 'rt' } }), d);
    assert.equal(r.corpo?.logado, true);
    assert.equal(r.cookies.length, 2);
  });

  it('web com cookies inválidos: deslogado e cookies apagados', async () => {
    const d = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }),
    });
    const r = await chamar(pedido('/contas/sessao', { cookies: { mlv_rt: 'rt' } }), d);
    assert.deepEqual(r.corpo, { logado: false });
    assert.ok(r.cookies.every((c) => c.includes('Max-Age=0')));
  });

  it('web sem cookie: deslogado, sem mexer em cookies', async () => {
    const r = await chamar(pedido('/contas/sessao'));
    assert.deepEqual([r.corpo, r.cookies], [{ logado: false }, []]);
  });

  it('nativo com Bearer válido: logado', async () => {
    const r = await chamar(pedido('/contas/sessao', { origem: null, bearer: 'at' }));
    assert.equal(r.corpo?.logado, true);
  });

  it('nativo com Bearer inválido: 401, para o app renovar', async () => {
    const d = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }) }) });
    const r = await chamar(pedido('/contas/sessao', { origem: null, bearer: 'x' }), d);
    assert.deepEqual([r.status, r.corpo], [401, { erro: 'nao_autenticado' }]);
  });

  it('nativo sem Bearer: deslogado, e cookies são ignorados', async () => {
    const deps = depsFalsas();
    const r = await chamar(pedido('/contas/sessao', { origem: null, cookies: { mlv_at: 'at' } }), deps);
    assert.deepEqual(r.corpo, { logado: false });
    assert.deepEqual(deps.auth.chamadas, []);
  });
});

describe('POST /contas/sair', () => {
  it('web: revoga a sessão dos cookies e apaga os cookies', async () => {
    const deps = depsFalsas();
    const r = await chamar(pedido('/contas/sair', { corpo: {}, cookies: { mlv_at: 'at' } }), deps);
    assert.deepEqual(r.corpo, { ok: true });
    assert.ok(r.cookies.every((c) => c.includes('Max-Age=0')));
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', 'at', 'local']);
  });

  it('web sem sessão válida: só apaga os cookies', async () => {
    const deps = depsFalsas();
    const r = await chamar(pedido('/contas/sair', { corpo: {} }), deps);
    assert.equal(r.cookies.length, 2);
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('nativo: revoga o token do Bearer', async () => {
    const deps = depsFalsas();
    await chamar(pedido('/contas/sair', { corpo: {}, origem: null, bearer: 'at' }), deps);
    assert.deepEqual(deps.auth.chamadas, [['encerrarSessoes', 'at', 'local']]);
  });

  it('nativo sem Bearer: nada a revogar', async () => {
    const deps = depsFalsas();
    const r = await chamar(pedido('/contas/sair', { corpo: {}, origem: null }), deps);
    assert.deepEqual([r.corpo, deps.auth.chamadas], [{ ok: true }, []]);
  });
});

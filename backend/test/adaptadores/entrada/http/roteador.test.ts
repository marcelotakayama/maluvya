// A porta de entrada inteira, com pedidos em memória e dublês nos contextos.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { criarRoteador, ipDoCliente, ROTAS } from '../../../../src/adaptadores/entrada/http/roteador.ts';
import { falha, ok } from '../../../../src/dominio/compartilhado/resultado.ts';
import { CABECALHO_IP, configTeste, lerResposta, ORIGEM, pedido } from '../../../support/conn.ts';
import { dadosCadastro, perfil, sessao, usuario } from '../../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas, limitesFalsos, papeisFalsos, perfisFalsos, type DepsFalsas } from '../../../support/fakes.ts';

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
      assert.match(
        caminho,
        /^\/((saude|sequencias|favoritos|anotacoes|publicacoes|praticas|perfis)$|(contas|admin|sequencias|favoritos|anotacoes|publicacoes|praticas|perfis|suporte)\/)/,
      );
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

  it('a mensagem de cada campo vem no idioma da tela', async () => {
    const req = pedido('/contas/cadastro', { corpo: dadosCadastro({ nome: '', idioma: 'en' }) });
    req.headers.set('accept-language', 'en');
    assert.deepEqual((await chamar(req)).corpo, { erro: 'dados_invalidos', campos: { nome: 'Enter your name.' } });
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
  const s = sessao({ acesso: 'at', renovacao: 'rt', expiraEm: 900, usuario: usuario({ fatorId: null, forte: false }) });
  const deps = () => depsFalsas({ auth: authFalso({ verificarCodigo: async () => ok(s), entrarComSenha: async () => ok(s) }) });
  const entradas = {
    '/contas/verificar': { email: 'ana@example.com', codigo: '12345678', senha: 'x' },
    '/contas/entrar': { email: 'ana@example.com', senha: 'x' },
  };

  for (const [rota, corpo] of Object.entries(entradas)) {
    it(`${rota} na web: perfil no corpo e tokens só em cookie HttpOnly`, async () => {
      const r = await chamar(pedido(rota, { corpo }), deps());
      assert.deepEqual(r.corpo, {
        logado: true,
        email: s.usuario.email,
        perfil: perfil(),
        aceitePendente: false,
        duasEtapas: 'nenhum',
      });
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
    assert.deepEqual(r.corpo, { logado: true, email: usuario().email, perfil: perfil(), aceitePendente: false, duasEtapas: 'confirmado' });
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
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', 'at', 'local']);
  });

  it('nativo com o token de acesso vencido: usa o de renovação que veio no corpo', async () => {
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => ok(sessao({ acesso: 'novo' })) }),
    });
    const r = await chamar(pedido('/contas/sair', { corpo: { renovacao: 'rt' }, origem: null, bearer: 'velho' }), deps);
    assert.deepEqual([r.corpo, r.cookies], [{ ok: true }, []]);
    assert.deepEqual(deps.auth.chamadas.slice(1), [
      ['renovar', 'rt'],
      ['encerrarSessoes', 'novo', 'local'],
    ]);
  });

  it('nativo com corpo ruim ainda sai', async () => {
    for (const corpo of ['x', 'null', { renovacao: 1 }]) {
      const deps = depsFalsas();
      const r = await chamar(pedido('/contas/sair', { corpo, origem: null, bearer: 'at' }), deps);
      assert.deepEqual([r.corpo, deps.auth.chamadas.at(-1)], [{ ok: true }, ['encerrarSessoes', 'at', 'local']]);
    }
  });

  it('nativo sem Bearer: nada a revogar', async () => {
    const deps = depsFalsas();
    const r = await chamar(pedido('/contas/sair', { corpo: {}, origem: null }), deps);
    assert.deepEqual([r.corpo, deps.auth.chamadas], [{ ok: true }, []]);
  });
});

describe('cookies com o prefixo __Host-', () => {
  const app = (deps: DepsFalsas) => criarRoteador(deps, configTeste({ cookieHost: true, caminhoCookie: '/' }));
  it('grava, lê e apaga com o prefixo, e não aceita o cookie sem ele', async () => {
    const entrou = await lerResposta(await app(depsFalsas())(pedido('/contas/entrar', { corpo: { email: 'a@example.com', senha: 'x' } })));
    assert.ok(entrou.cookies.length === 2 && entrou.cookies.every((c) => c.startsWith('__Host-mlv_') && c.includes('; Path=/;')));
    const sessaoCom = async (cookies: Record<string, string>) =>
      (await lerResposta(await app(depsFalsas())(pedido('/contas/sessao', { cookies })))).corpo?.logado;
    assert.deepEqual([await sessaoCom({ '__Host-mlv_at': 'at' }), await sessaoCom({ mlv_at: 'at' })], [true, false]);
  });
});

describe('GET /saude', () => {
  it('200 com o banco no ar, 503 sem ele', async () => {
    const no = await chamar(pedido('/saude', { origem: null }));
    const fora = await chamar(pedido('/saude', { origem: null }), depsFalsas({ bancoNoAr: async () => false }));
    assert.deepEqual([no.status, no.corpo, fora.status, fora.corpo], [200, { ok: true }, 503, { ok: false }]);
  });
});

describe('repasse do IP ao Auth', () => {
  it('com authDoIp, cada pedido usa o Auth do próprio IP', async () => {
    const ips: string[] = [];
    const doIp = authFalso();
    const deps = depsFalsas({ authDoIp: (ip) => (ips.push(ip), doIp) });
    await chamar(pedido('/contas/recuperar', { corpo: { email: 'a@example.com' }, ip: '10.0.0.7' }), deps);
    assert.deepEqual([ips, doIp.chamadas.length, deps.auth.chamadas.length], [['10.0.0.7'], 1, 0]);
  });
});

describe('Auth fora do ar', () => {
  it('/sessao responde 502 e não apaga os cookies', async () => {
    const d = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 500 }) }) });
    const r = await chamar(pedido('/contas/sessao', { cookies: { mlv_at: 'at', mlv_rt: 'rt' } }), d);
    assert.deepEqual([r.status, r.corpo, r.cookies], [502, { erro: 'falha' }, []]);
  });
});

describe('POST /contas/recuperar e /contas/redefinir', () => {
  const corpo = { email: 'a@example.com', codigo: '12345678', senha: 'uma senha nova' };
  it('recuperar: ok; e-mail inválido e JSON quebrado: 400', async () => {
    assert.deepEqual((await chamar(pedido('/contas/recuperar', { corpo }))).corpo, { ok: true });
    for (const c of [{}, '{']) assert.equal((await chamar(pedido('/contas/recuperar', { corpo: c }))).status, 400);
  });
  it('redefinir entra com cookies na web e tokens no nativo', async () => {
    assert.equal((await chamar(pedido('/contas/redefinir', { corpo }))).cookies.length, 2);
    assert.ok((await chamar(pedido('/contas/redefinir', { corpo, origem: null }))).corpo?.sessao);
  });
  it('redefinir com dados inválidos ou JSON quebrado: 400', async () => {
    for (const c of [{}, '{']) assert.equal((await chamar(pedido('/contas/redefinir', { corpo: c }))).status, 400);
  });
});

describe('rotas com sessão', () => {
  const corpos = {
    '/contas/senha': { senhaAtual: 'x', senhaNova: 'uma senha nova' },
    '/contas/email': { novoEmail: 'nova@example.com', senha: 'x' },
    '/contas/email/confirmar': { novoEmail: 'nova@example.com', codigoAtual: '11111111', codigoNovo: '22222222' },
    '/contas/perfil': { nome: 'Bia' },
    '/contas/aceite': { aceite: true },
    '/contas/excluir': { senha: 'x' },
  };
  const semSessao = () =>
    depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }) });
  // O token de acesso venceu, mas o de renovação vale.
  const renovando = () => depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }) }) });
  const cookies = { mlv_at: 'velho', mlv_rt: 'rt' };

  for (const [rota, corpo] of Object.entries(corpos)) {
    it(`${rota}: sem sessão, 401; com sessão, 200; dados inválidos ou JSON quebrado, 400`, async () => {
      assert.equal((await chamar(pedido(rota, { corpo }), semSessao())).status, 401);
      assert.equal((await chamar(pedido(rota, { corpo, cookies }))).status, 200);
      assert.equal((await chamar(pedido(rota, { corpo, origem: null, bearer: 'at' }))).status, 200);
      for (const c of [{}, '{']) assert.equal((await chamar(pedido(rota, { corpo: c, cookies }))).status, 400);
    });
    it(`${rota}: a sessão renovada no caminho não se perde, nem quando a regra recusa`, async () => {
      assert.equal((await chamar(pedido(rota, { corpo, cookies }), renovando())).cookies.length, 2);
      assert.equal((await chamar(pedido(rota, { corpo: {}, cookies }), renovando())).cookies.length, 2);
    });
  }

  it('/contas/preferencias: 401 sem sessão, a conta com sessão, 400 com opção inválida', async () => {
    const corpo = { historico: true };
    assert.equal((await chamar(pedido('/contas/preferencias', { corpo }), semSessao())).status, 401);
    const r = await chamar(pedido('/contas/preferencias', { corpo, cookies }));
    assert.deepEqual([r.status, r.corpo?.logado], [200, true]);
    assert.equal((await chamar(pedido('/contas/preferencias', { corpo: { tempo: 7 }, cookies }))).status, 400);
  });
  it('/contas/senha e /contas/email/confirmar devolvem a sessão nova ao nativo', async () => {
    for (const rota of ['/contas/senha', '/contas/email/confirmar'] as const) {
      assert.ok((await chamar(pedido(rota, { corpo: corpos[rota], origem: null, bearer: 'at' }))).corpo?.sessao, rota);
    }
  });
  it('/contas/excluir apaga os cookies na web e não manda cookie ao nativo', async () => {
    const corpo = corpos['/contas/excluir'];
    assert.ok((await chamar(pedido('/contas/excluir', { corpo, cookies }))).cookies.every((c) => c.includes('Max-Age=0')));
    assert.deepEqual((await chamar(pedido('/contas/excluir', { corpo, origem: null, bearer: 'at' }))).cookies, []);
  });
  it('/contas/dados: 401 sem sessão, cópia com sessão, 404 se a conta sumiu', async () => {
    assert.equal((await chamar(pedido('/contas/dados'), semSessao())).status, 401);
    const r = await chamar(pedido('/contas/dados', { cookies }));
    assert.deepEqual([r.status, r.corpo?.dados], [200, { conta: { email: 'ana@example.com' } }]);
    assert.match(String(r.corpo?.exportadoEm), /^\d{4}-/);
    const sumiu = depsFalsas({ perfis: perfisFalsos({ exportar: async () => null }) });
    assert.equal((await chamar(pedido('/contas/dados', { cookies }), sumiu)).status, 404);
  });
});

describe('limite geral por IP', () => {
  it('vale para rota com sessão, conta o IP de quem pede e poupa /saude', async () => {
    const vistos: string[] = [];
    const deps = depsFalsas({ cabeNoLimiteGeral: (ip) => (vistos.push(ip), false) });
    const r = await lerResposta(
      await criarRoteador(deps, configTeste())(pedido('/sequencias', { cookies: { mlv_at: 'at' }, ip: '10.1.1.1' })),
    );
    assert.deepEqual([r.status, r.corpo, vistos], [429, { erro: 'muitas_tentativas' }, ['10.1.1.1']]);
    assert.deepEqual(deps.auth.chamadas, []);
    assert.equal((await criarRoteador(deps, configTeste())(pedido('/saude'))).status, 200);
  });
  it('em IPv6, conta a rede /64, aqui e no limite das rotas de entrada', async () => {
    const vistos: string[] = [];
    const deps = depsFalsas({ cabeNoLimiteGeral: (ip) => (vistos.push(ip), true) });
    const app = criarRoteador(deps, configTeste({ limiteIp: 1 }));
    const pedir = (ip: string) => app(pedido('/contas/reenviar', { corpo: { email: 'a@example.com' }, ip }));
    assert.deepEqual([(await pedir('2001:db8:1:2::1')).status, (await pedir('2001:db8:1:2:ffff::9')).status], [200, 429]);
    assert.deepEqual([...new Set(vistos)], ['2001:db8:1:2::/64']);
  });
});

describe('verificação em duas etapas', () => {
  const chamar = async (deps: ReturnType<typeof depsFalsas>, rota: string, corpo?: unknown) =>
    lerResposta(await criarRoteador(deps, configTeste())(pedido(rota, { cookies: { mlv_at: 'at' }, corpo })));
  const semFator = usuario({ fatorId: null, forte: false });
  it('inicia, confirma (com sessão nova) e desativa', async () => {
    const deps = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => ok(semFator) }) });
    assert.deepEqual((await chamar(deps, '/contas/duas-etapas/codigo', { senha: 's' })).corpo, { ok: true });
    const inicio = await chamar(deps, '/contas/duas-etapas/iniciar', { senha: 's', codigoEmail: '12345678' });
    assert.deepEqual([inicio.status, Object.keys(inicio.corpo!)], [200, ['fatorId', 'segredo', 'uri', 'qr']]);
    const fim = await chamar(deps, '/contas/duas-etapas/confirmar', { codigo: '123456', fatorId: inicio.corpo!.fatorId });
    assert.deepEqual([fim.status, fim.corpo?.duasEtapas, fim.cookies.length], [200, 'confirmado', 2]);
    assert.deepEqual((await chamar(depsFalsas(), '/contas/duas-etapas/desativar', { senha: 's', codigoFator: '123456' })).corpo, {
      ok: true,
    });
  });
  it('a sessão diz a situação, e o admin só com a senha recebe 403', async () => {
    const pendente = usuario({ forte: false });
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => ok(pendente) }),
      papeis: papeisFalsos({ [pendente.id]: 'admin' }),
    });
    assert.equal((await chamar(deps, '/contas/sessao')).corpo?.duasEtapas, 'pendente');
    const r = await chamar(deps, '/admin/usuarios');
    assert.deepEqual([r.status, r.corpo], [403, { erro: 'segundo_fator' }]);
  });
});

describe('sessão renovada no meio de um pedido ruim', () => {
  it('corpo que não é JSON ainda leva os cookies novos', async () => {
    const auth = authFalso({ usuarioDoToken: async () => falha({ status: 401 }) });
    const req = pedido('/sequencias/salvar', { cookies: { mlv_at: 'velho', mlv_rt: 'rt' }, corpo: {} });
    const ruim = new Request(req, { body: 'isto não é json' });
    const r = await lerResposta(await criarRoteador(depsFalsas({ auth }), configTeste())(ruim));
    assert.deepEqual([r.status, r.cookies.length], [400, 2]);
  });
});

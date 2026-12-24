// Casos de uso das contas, com dublês nas portas (rodam em paralelo, sem banco nem rede).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as contas from '../../../src/aplicacao/contas/index.ts';
import { falha, ok } from '../../../src/dominio/compartilhado/resultado.ts';
import { dadosCadastro, perfil, sessao, usuario } from '../../support/fabrica.ts';
import { authFalso, capturarLog, depsFalsas, perfisFalsos, senhasFalsas } from '../../support/fakes.ts';

const metodos = (chamadas: unknown[][]) => chamadas.map((c) => c[0]);

describe('cadastrar/2', () => {
  it('cadastra no Auth com os metadados que o banco exige', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro({ nome: ' Ana ' })), ok(null));
    const [metodo, email, senha, meta] = deps.auth.chamadas[0]!;
    assert.deepEqual([metodo, email, senha], ['cadastrar', 'ana@example.com', 'uma frase bem longa']);
    assert.equal((meta as { nome: string }).nome, 'Ana');
  });

  it('dados inválidos não chegam ao Auth', async () => {
    const deps = depsFalsas();
    const r = await contas.cadastrar(deps, dadosCadastro({ aceite: false }));
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('senha vazada é recusada antes do Auth, com mensagem no campo', async () => {
    const deps = depsFalsas({ senhas: senhasFalsas(['uma frase bem longa']) });
    const r = await contas.cadastrar(deps, dadosCadastro());
    assert.ok(!r.ok && r.erro.codigo === 'senha_vazada' && r.erro.campos?.senha);
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('e-mail já cadastrado recebe a mesma resposta do sucesso', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ codigo: 'user_already_exists', status: 422 }) }) });
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro()), ok(null));
  });

  it('erro conhecido do Auth vira o código correspondente', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ codigo: 'weak_password', status: 422 }) }) });
    assert.deepEqual(await contas.cadastrar(deps, dadosCadastro()), falha({ codigo: 'senha_fraca' }));
  });

  it('erro desconhecido vira falha genérica e vai para o log', async () => {
    const deps = depsFalsas({ auth: authFalso({ cadastrar: async () => falha({ status: 500 }) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.cadastrar(deps, dadosCadastro())));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.deepEqual(log, [['cadastro: falha', 500]]);
  });
});

describe('reenviar/2', () => {
  it('pede um código novo ao Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.reenviar(deps, { email: 'Ana@Example.com' }), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['reenviarCodigo', 'ana@example.com']]);
  });

  it('e-mail inválido é recusado', async () => {
    const r = await contas.reenviar(depsFalsas(), { email: 'x' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });

  it('limite geral de envio aparece como muitas tentativas', async () => {
    const deps = depsFalsas({ auth: authFalso({ reenviarCodigo: async () => falha({ status: 429 }) }) });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), falha({ codigo: 'muitas_tentativas' }));
  });

  it('limite por endereço não aparece (só existe para e-mail cadastrado)', async () => {
    const deps = depsFalsas({
      auth: authFalso({ reenviarCodigo: async () => falha({ codigo: 'over_email_send_rate_limit', status: 429 }) }),
    });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), ok(null));
  });

  it('outros erros do Auth não aparecem', async () => {
    const deps = depsFalsas({ auth: authFalso({ reenviarCodigo: async () => falha({ status: 500 }) }) });
    assert.deepEqual(await contas.reenviar(deps, { email: 'a@example.com' }), ok(null));
  });
});

describe('verificar/2', () => {
  const entrada = { email: 'ana@example.com', codigo: '123456', senha: 'senha de quem confirma', nome: 'Ana' };

  it('confirma, define a senha de quem confirmou, derruba outras sessões e grava o nome', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => ok(s) }) });
    const r = await contas.verificar(deps, entrada);
    assert.deepEqual(r, ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['verificarCodigo', 'ana@example.com', '123456'],
      ['definirSenha', s.acesso, 'senha de quem confirma'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.deepEqual(deps.perfis.chamadas, [
      ['atualizarNome', s.usuario.id, 'Ana'],
      ['ler', s.usuario.id],
      ['consentimentos', s.usuario.id],
    ]);
  });

  it('sem nome, não mexe no perfil', async () => {
    const deps = depsFalsas();
    await contas.verificar(deps, { ...entrada, nome: undefined });
    assert.deepEqual(metodos(deps.perfis.chamadas), ['ler', 'consentimentos']);
  });

  it('dados inválidos não gastam tentativa', async () => {
    const deps = depsFalsas();
    const r = await contas.verificar(deps, { ...entrada, codigo: '12' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
    assert.deepEqual(deps.limites.chamadas, []);
  });

  it('acima do limite por e-mail, nem chega ao Auth', async () => {
    const deps = depsFalsas({ limiteEmail: 0 });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('código errado conta como tentativa e vira codigo_invalido', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ codigo: 'otp_expired', status: 403 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'codigo_invalido' }));
    assert.equal(deps.limites.contagem.get('email:ana@example.com'), 1);
  });

  it('qualquer outro erro do Auth também vira codigo_invalido', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ status: 500 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'codigo_invalido' }));
  });

  it('limite do próprio Auth aparece como muitas tentativas', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarCodigo: async () => falha({ status: 429 }) }) });
    assert.deepEqual(await contas.verificar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
  });

  it('código certo zera a contagem do e-mail', async () => {
    const deps = depsFalsas();
    deps.limites.contagem.set('email:ana@example.com', 3);
    await contas.verificar(deps, entrada);
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('a mesma senha de antes não é erro (quem veio pelo login)', async () => {
    const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha({ codigo: 'same_password', status: 422 }) }) });
    assert.equal((await contas.verificar(deps, entrada)).ok, true);
  });

  it('se não conseguir definir a senha, derruba todas as sessões e falha', async () => {
    const s = sessao();
    const deps = depsFalsas({
      auth: authFalso({ verificarCodigo: async () => ok(s), definirSenha: async () => falha({ status: 500 }) }),
    });
    let r: unknown;
    await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.deepEqual(deps.auth.chamadas.at(-1), ['encerrarSessoes', s.acesso, 'global']);
  });

  it('falha ao encerrar outras sessões só vai para o log', async () => {
    const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status: 500 }) }) });
    let r: { ok: boolean } | undefined;
    const log = await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.equal(r?.ok, true);
    assert.deepEqual(log, [['verificar: falha ao encerrar outras sessões', 500]]);
  });

  it('falha ao gravar o nome não impede a entrada', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ atualizarNome: async () => Promise.reject(new Error('x')) }) });
    let r: { ok: boolean } | undefined;
    const log = await capturarLog(async () => (r = await contas.verificar(deps, entrada)));
    assert.equal(r?.ok, true);
    assert.deepEqual(log, [['verificar: falha ao gravar o nome', 'Error']]);
  });
});

describe('entrar/2', () => {
  const entrada = { email: 'Ana@Example.com', senha: 'senha' };

  it('entra e traz o perfil', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => ok(s) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [['entrarComSenha', 'ana@example.com', 'senha']]);
  });

  it('dados inválidos são recusados', async () => {
    const r = await contas.entrar(depsFalsas(), { email: '' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });

  it('acima do limite por e-mail, nem a senha certa entra', async () => {
    const deps = depsFalsas({ limiteEmail: 0 });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('senha errada conta como tentativa', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'invalid_credentials' }) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'credenciais' }));
    assert.equal(deps.limites.contagem.get('email:ana@example.com'), 1);
  });

  it('senha certa de conta não confirmada não conta como tentativa', async () => {
    const deps = depsFalsas({ auth: authFalso({ entrarComSenha: async () => falha({ codigo: 'email_not_confirmed' }) }) });
    assert.deepEqual(await contas.entrar(deps, entrada), falha({ codigo: 'email_nao_confirmado' }));
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('login certo zera a contagem', async () => {
    const deps = depsFalsas();
    deps.limites.contagem.set('email:ana@example.com', 4);
    await contas.entrar(deps, entrada);
    assert.equal(deps.limites.contagem.has('email:ana@example.com'), false);
  });

  it('erro ao ler o perfil não impede a entrada', async () => {
    const deps = depsFalsas({ perfis: perfisFalsos({ ler: async () => Promise.reject(Object.assign(new Error(), { code: '57014' })) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.entrar(deps, entrada)));
    assert.equal((r as { ok: boolean; valor: { perfil: unknown } }).valor.perfil, null);
    assert.deepEqual(log, [['perfil: falha ao ler', '57014']]);
  });
});

describe('sessaoAtual/2', () => {
  it('token de acesso válido: devolve o usuário, sem renovar', async () => {
    const deps = depsFalsas();
    assert.deepEqual(
      await contas.sessaoAtual(deps, { acesso: 'a', renovacao: 'r' }),
      ok({ usuario: usuario(), acesso: 'a', renovada: null }),
    );
    assert.deepEqual(metodos(deps.auth.chamadas), ['usuarioDoToken']);
  });

  it('token de acesso vencido: renova com o de renovação', async () => {
    const s = sessao();
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => ok(s) }),
    });
    assert.deepEqual(
      await contas.sessaoAtual(deps, { acesso: 'velho', renovacao: 'r' }),
      ok({ usuario: s.usuario, acesso: s.acesso, renovada: s }),
    );
  });

  it('só com o token de renovação, renova direto', async () => {
    const deps = depsFalsas();
    await contas.sessaoAtual(deps, { renovacao: 'r' });
    assert.deepEqual(metodos(deps.auth.chamadas), ['renovar']);
  });

  it('nenhum token válido: não autenticado', async () => {
    const deps = depsFalsas({
      auth: authFalso({ usuarioDoToken: async () => falha({ status: 401 }), renovar: async () => falha({ status: 400 }) }),
    });
    assert.deepEqual(await contas.sessaoAtual(deps, { acesso: 'a', renovacao: 'r' }), falha({ codigo: 'nao_autenticado' }));
  });

  it('Auth fora do ar é falha, não sessão perdida', async () => {
    for (const status of [undefined, 0, 429, 500]) {
      const semUsuario = depsFalsas({ auth: authFalso({ usuarioDoToken: async () => falha({ status }) }) });
      assert.deepEqual(await contas.sessaoAtual(semUsuario, { acesso: 'a', renovacao: 'r' }), falha({ codigo: 'falha' }));
      assert.deepEqual(metodos(semUsuario.auth.chamadas), ['usuarioDoToken'], 'não gasta o token de renovação');
      const semRenovar = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status }) }) });
      assert.deepEqual(await contas.sessaoAtual(semRenovar, { renovacao: 'r' }), falha({ codigo: 'falha' }));
    }
  });

  it('sem tokens: não autenticado, sem chamar o Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sessaoAtual(deps, {}), falha({ codigo: 'nao_autenticado' }));
    assert.deepEqual(deps.auth.chamadas, []);
  });
});

describe('renovar/2', () => {
  it('troca o token de renovação por uma sessão nova', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => ok(s) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), ok(s));
  });

  it('token recusado: não autenticado', async () => {
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status: 400 }) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), falha({ codigo: 'nao_autenticado' }));
  });

  it('Auth fora do ar: falha, para o app não apagar a sessão', async () => {
    const deps = depsFalsas({ auth: authFalso({ renovar: async () => falha({ status: 503 }) }) });
    assert.deepEqual(await contas.renovar(deps, { renovacao: 'r' }), falha({ codigo: 'falha' }));
  });

  it('sem token: dados inválidos', async () => {
    const r = await contas.renovar(depsFalsas(), {});
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });
});

describe('sair/2', () => {
  it('encerra só esta sessão', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sair(deps, 'a'), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['encerrarSessoes', 'a', 'local']]);
  });

  it('sem token, não há o que encerrar', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.sair(deps, null), ok(null));
    assert.deepEqual(deps.auth.chamadas, []);
  });

  it('sessão que já não valia (401/403) sai sem log', async () => {
    for (const status of [401, 403]) {
      const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status }) }) });
      const log = await capturarLog(() => contas.sair(deps, 'a'));
      assert.deepEqual(log, []);
    }
  });

  it('falha ao revogar vai para o log, mas a saída dá certo', async () => {
    const deps = depsFalsas({ auth: authFalso({ encerrarSessoes: async () => falha({ status: 500 }) }) });
    let r: unknown;
    const log = await capturarLog(async () => (r = await contas.sair(deps, 'a')));
    assert.deepEqual(r, ok(null));
    assert.deepEqual(log, [['sair: falha ao revogar', 500]]);
  });
});

describe('recuperar/2', () => {
  const pedir = (r: { codigo?: string; status?: number }) =>
    contas.recuperar(depsFalsas({ auth: authFalso({ recuperarSenha: async () => falha(r) }) }), { email: 'a@example.com' });

  it('pede o código ao Auth', async () => {
    const deps = depsFalsas();
    assert.deepEqual(await contas.recuperar(deps, { email: ' Ana@Example.com ' }), ok(null));
    assert.deepEqual(deps.auth.chamadas, [['recuperarSenha', 'ana@example.com']]);
  });
  it('e-mail inválido é recusado', async () => {
    const r = await contas.recuperar(depsFalsas(), { email: 'x' });
    assert.equal(r.ok ? '' : r.erro.codigo, 'dados_invalidos');
  });
  it('limite por endereço não aparece (só existe para e-mail cadastrado)', async () => {
    assert.deepEqual(await pedir({ codigo: 'over_email_send_rate_limit', status: 429 }), ok(null));
  });
  it('limite geral aparece', async () => {
    assert.deepEqual(await pedir({ status: 429 }), falha({ codigo: 'muitas_tentativas' }));
  });
  it('outro erro só vai para o log', async () => {
    let r: unknown;
    const log = await capturarLog(async () => (r = await pedir({ status: 500 })));
    assert.deepEqual(r, ok(null));
    assert.deepEqual(log, [['recuperar: falha', 500]]);
  });
});

describe('redefinir/2', () => {
  const entrada = { email: 'ana@example.com', codigo: '123456', senha: 'uma senha nova' };

  it('define a senha, derruba as outras sessões, destrava o login e entra', async () => {
    const s = sessao();
    const deps = depsFalsas({ auth: authFalso({ verificarRecuperacao: async () => ok(s) }) });
    deps.limites.contagem.set('email:ana@example.com', 5);
    assert.deepEqual(await contas.redefinir(deps, entrada), ok({ sessao: s, perfil: perfil(), aceitePendente: false }));
    assert.deepEqual(deps.auth.chamadas, [
      ['verificarRecuperacao', 'ana@example.com', '123456'],
      ['definirSenha', s.acesso, 'uma senha nova'],
      ['encerrarSessoes', s.acesso, 'others'],
    ]);
    assert.equal(deps.limites.contagem.size, 0);
  });
  it('senha curta ou vazada não gasta o código', async () => {
    const deps = depsFalsas({ senhas: senhasFalsas(['uma senha nova']) });
    const curta = await contas.redefinir(deps, { ...entrada, senha: '123' });
    const vazada = await contas.redefinir(deps, entrada);
    assert.deepEqual([curta.ok ? '' : curta.erro.codigo, vazada.ok ? '' : vazada.erro.codigo], ['dados_invalidos', 'senha_vazada']);
    assert.deepEqual(deps.auth.chamadas, []);
  });
  it('código errado conta no limite da recuperação, não no do login', async () => {
    const deps = depsFalsas({
      limiteEmail: 1,
      auth: authFalso({ verificarRecuperacao: async () => falha({ codigo: 'otp_expired', status: 403 }) }),
    });
    assert.deepEqual(await contas.redefinir(deps, entrada), falha({ codigo: 'codigo_invalido' }));
    assert.deepEqual([...deps.limites.contagem.keys()], ['recuperacao:ana@example.com']);
    assert.deepEqual(await contas.redefinir(deps, entrada), falha({ codigo: 'muitas_tentativas' }));
  });
  it('se não conseguir definir a senha, ninguém fica logado', async () => {
    const deps = depsFalsas({ auth: authFalso({ definirSenha: async () => falha({ status: 500 }) }) });
    let r: unknown;
    await capturarLog(async () => (r = await contas.redefinir(deps, entrada)));
    assert.deepEqual(r, falha({ codigo: 'falha' }));
    assert.equal(deps.auth.chamadas.at(-1)?.[2], 'global');
  });
});

describe('redefinir/2 · conta com duas etapas', () => {
  const pendente = usuario({ forte: false });
  const pedido = { email: pendente.email, codigo: '123456', senha: 'uma frase bem longa' };
  it('o código do e-mail sozinho não troca a senha', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarRecuperacao: async () => ok(sessao({ usuario: pendente })) }) });
    const r = await contas.redefinir(deps, pedido);
    assert.ok(!r.ok && r.erro.campos?.codigoFator);
    assert.equal(metodos(deps.auth.chamadas).includes('definirSenha'), false);
  });
  it('com o código do aplicativo, troca', async () => {
    const deps = depsFalsas({ auth: authFalso({ verificarRecuperacao: async () => ok(sessao({ usuario: pendente })) }) });
    assert.equal((await contas.redefinir(deps, { ...pedido, codigoFator: '654321' })).ok, true);
  });
});
